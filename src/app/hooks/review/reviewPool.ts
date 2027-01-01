import Engine from "@/app/stockfish/engine";
import { analyzePosition, getTerminalPosition, getBestCandidate } from "@/backend/lib/game-review/engine/engineHelpers";
import { ENGINE_VERSION, REVIEW_MULTIPV, type ReviewDepth } from "@/backend/lib/game-review/config";
import type { EnginePosition } from "@/backend/lib/game-review/types";

export function workerCount(cores = navigator.hardwareConcurrency || 2) {
    return Math.min(4, Math.max(1, Math.floor(cores / 2)));
}

// Each slot owns its engine. Results stay in game order even when searches
// finish out of order. The same scheduler bounds concurrent coach requests.
export async function mapLimited<T, R>(
    items: T[], limit: number, signal: AbortSignal,
    run: (item: T, slot: number) => Promise<R>,
): Promise<R[]> {
    const results = new Array<R>(items.length);
    let cursor = 0;
    let failed = false;
    async function consume(slot: number) {
        while (!failed && cursor < items.length) {
            signal.throwIfAborted();
            const index = cursor++;
            try {
                results[index] = await run(items[index], slot);
                signal.throwIfAborted();
            } catch (error) {
                failed = true;
                signal.throwIfAborted();
                throw error;
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, (_, i) => consume(i)));
    return results;
}

// Fixed-size browser cache. Collisions replace entries but never match a
// different FEN, engine, depth or line count. Storage is optional.
function cacheFor(fen: string, depth: ReviewDepth) {
    const key = [ENGINE_VERSION, depth, REVIEW_MULTIPV, fen].join('|');
    let hash = 0;
    for (const char of key) hash = Math.imul(hash, 31) + char.charCodeAt(0) | 0;
    const slot = 'chessbuddy.review.v1.' + (hash & 511);
    return {
        read(): EnginePosition | undefined {
            try {
                const entry = JSON.parse(localStorage.getItem(slot) || 'null');
                if (entry?.key !== key) return;
                const candidates: EnginePosition['candidates'] = entry.candidates;
                if (!Array.isArray(candidates) || candidates.length !== REVIEW_MULTIPV ||
                    !candidates.every(c => Number.isFinite(c.score) &&
                        (c.mate === null || Number.isInteger(c.mate)) &&
                        Array.isArray(c.pv) && c.pv.length && c.pv[0] === c.uci &&
                        c.pv.every((m: string) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))) return;
                const best = getBestCandidate(candidates);
                if (best) return { candidates, best };
            } catch { /* Missing or corrupt entry is a cache miss. */ }
        },
        write({ candidates }: EnginePosition) {
            if (candidates.length !== REVIEW_MULTIPV) return;
            try { localStorage.setItem(slot, JSON.stringify({ key, candidates })); }
            catch { /* Private browsing or quota limit. */ }
        },
    };
}

export async function reviewPositions(
    positions: { fen: string; uci?: string }[],
    depth: ReviewDepth,
    signal: AbortSignal, progress: (completed: number) => void,
    limit = workerCount(),
) {
    const engines: Engine[] = [];
    const dispose = () => engines.forEach(engine => engine.terminate());
    signal.addEventListener('abort', dispose, { once: true });
    let completed = 0;
    try {
        return await mapLimited(positions, limit, signal, async ({ fen, uci }, slot) => {
            const cache = cacheFor(fen, depth);
            let result = (uci && getTerminalPosition(fen, uci)) || cache.read();
            if (!result) {
                const engine = engines[slot] ??= new Engine();
                result = await analyzePosition(engine, fen, depth, REVIEW_MULTIPV);
                signal.throwIfAborted();
                cache.write(result);
            }
            progress(++completed);
            return result;
        });
    } finally {
        signal.removeEventListener('abort', dispose);
        dispose();
    }
}
