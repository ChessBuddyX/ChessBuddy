import { Chess } from "chess.js";
import { bots } from "@/lib/bots";
import type { MatchSetup, Ply } from "./liveGame";

export function chooseCandidate(ranked: string[], weights: readonly number[], roll: number) {
  const available = weights.slice(0, ranked.length);
  let ticket = roll * available.reduce((sum, w) => sum + w, 0);
  for (const [index, weight] of available.entries()) {
    ticket -= weight;
    if (ticket < 0) return ranked[index];
  }
  return ranked[0];
}

export function opponent(setup: MatchSetup) {
  const bot = bots[setup.bot];
  let worker: Worker | undefined;
  function dispose() {
    worker?.terminate();
    worker = undefined;
  }

  function reply(fen: string, moves: Ply[], play: (lan: string) => void, failed: () => void) {
    const legal = new Set(new Chess(fen).moves({ verbose: true }).map(m => m.lan));
    const count = Math.min(legal.size, bot.weights.length);
    const delay = setup.format === "bullet" ? 280 : setup.format === "blitz" ? 550 : 850;
    const start = Date.now();
    let timer: number;
    const lines = new Map<number, Map<number, string>>();
    let ranked: string[] = [];
    let depth = 0;

    function cleanup() {
      window.clearTimeout(timer);
      if (worker) worker.onmessage = worker.onerror = null;
    }
    function finish(best?: string) {
      cleanup();
      if (!best) dispose();
      const move = ranked.length ? chooseCandidate(ranked, bot.weights, Math.random()) : best;
      timer = window.setTimeout(() => move ? play(move) : failed(), Math.max(0, start + delay - Date.now()));
    }

    try {
      if (!worker) {
        worker = new Worker("/stockfish-19-lite-single.js");
        worker.postMessage("uci");
        // Use full-strength ranking. Only the weights above introduce mistakes.
        worker.postMessage("setoption name Skill Level value 20");
        worker.postMessage("setoption name MultiPV value " + bot.weights.length);
        worker.postMessage("isready");
      }
      timer = window.setTimeout(() => finish(), 4000);
      worker.onerror = () => finish();
      worker.onmessage = ({ data }) => {
        const line = String(data);
        if (line.startsWith("bestmove ")) {
          const best = line.split(/\s+/)[1];
          finish(legal.has(best) ? best : undefined);
          return;
        }
        // An interrupted search may report only part of its final depth.
        // Keep the deepest complete set, never mixing different iterations.
        const match = line.match(/^info depth (\d+).*?\bmultipv (\d+).*?\bpv (\S+)/);
        if (!match) return;
        const d = Number(match[1]), rank = Number(match[2]), lan = match[3];
        if (d < depth || rank < 1 || rank > count || !legal.has(lan)) return;
        const batch = lines.get(d) ?? new Map<number, string>();
        lines.set(d, batch);
        batch.set(rank, lan);
        if (batch.size === count && new Set(batch.values()).size === count) {
          depth = d;
          ranked = Array.from({ length: count }, (_, i) => batch.get(i + 1)!);
        }
      };
      worker.postMessage("position startpos" + (moves.length ? " moves " + moves.map(m => m.lan).join(" ") : ""));
      worker.postMessage("go depth " + bot.depth + " movetime " + delay);
    } catch { finish(); }
    return cleanup;
  }

  return { reply, dispose };
}
