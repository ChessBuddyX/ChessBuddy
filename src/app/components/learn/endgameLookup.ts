import { parseTable, type EndgameTable } from "@/lib/endgameTablebase";

// One shared request per FEN, including across the handoff from "current
// position" to "last move". Only public Endgames Try boards reach this client.
const cache = new Map<string, EndgameTable>();
const pending = new Map<string, Promise<EndgameTable | null>>();
let cooldown = 0;
let queue: Promise<unknown> = Promise.resolve();

async function fetchTable(fen: string) {
  if (Date.now() < cooldown) return null;
  try {
    const query = encodeURIComponent(fen.replaceAll(" ", "_"));
    const response = await fetch("https://tablebase.lichess.ovh/standard?fen=" + query, {
      credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(5000),
    });
    if (response.status === 429) cooldown = Date.now() + 60_000;
    if (!response.ok) return null;
    const table = parseTable(fen, await response.json());
    if (table) {
      if (cache.size >= 64) cache.delete(cache.keys().next().value!);
      cache.set(fen, table);
    }
    return table;
  } catch {
    return null;
  }
}

export function lookupTable(fen: string) {
  const saved = cache.get(fen);
  if (saved) return Promise.resolve(saved);
  const existing = pending.get(fen);
  if (existing) return existing;
  const request = queue.then(() => fetchTable(fen)).finally(() => pending.delete(fen));
  pending.set(fen, request);
  queue = request;
  return request;
}
