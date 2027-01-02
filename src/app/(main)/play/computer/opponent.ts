import { Chess } from "chess.js";
import { bots } from "@/lib/bots";
import type { MatchSetup, Ply } from "./liveGame";
import { chooseMove, openingMove, searchPlan, type Candidate } from "./botStrategy";

export function opponent(setup: MatchSetup) {
  const bot = setup.custom ?? bots[setup.bot];
  let worker: Worker | undefined;
  function dispose() {
    worker?.terminate();
    worker = undefined;
  }

  function reply(fen: string, moves: Ply[], play: (lan: string) => void, failed: () => void, remaining?: number) {
    const legal = new Set(new Chess(fen).moves({ verbose: true }).map(m => m.lan));
    const { custom, format } = setup;
    const plan = searchPlan(bot.rating, format, remaining);
    const count = Math.min(legal.size, plan.count);
    const pace = format === "bullet" ? 280 : format === "blitz" ? 550 : 850;
    const delay = Math.min(pace, plan.time + 240, (remaining ?? Infinity) / 12);
    const history = moves.map(m => m.lan);
    const book = legal.size === 1 ? legal.values().next().value : custom && openingMove(custom.opening, history);
    if (book && legal.has(book)) {
      const timer = window.setTimeout(() => play(book), delay);
      return () => window.clearTimeout(timer);
    }
    const start = Date.now();
    let timer: number;
    const lines = new Map<number, Map<number, Candidate>>();
    let ranked: Candidate[] = [];
    let depth = 0;

    function cleanup() {
      window.clearTimeout(timer);
      if (worker) worker.onmessage = worker.onerror = null;
    }
    function finish(best?: string) {
      cleanup();
      if (!best) dispose();
      const move = ranked.length ? chooseMove(fen, ranked, bot, Math.random()) : best;
      timer = window.setTimeout(() => move ? play(move) : failed(), Math.max(0, start + delay - Date.now()));
    }

    try {
      if (!worker) {
        worker = new Worker("/stockfish-19-lite-single.js");
        worker.postMessage("uci");
        // Rank at full strength and apply the player's profile after the search.
        worker.postMessage("setoption name Skill Level value 20");
        worker.postMessage("setoption name MultiPV value " + plan.count);
        worker.postMessage("isready");
      }
      timer = window.setTimeout(() => finish(), Math.min(4000 + plan.time, (remaining ?? Infinity) / 2));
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
        const score = line.match(/\bscore (cp|mate) (-?\d+)/);
        if (!score || /\b(upperbound|lowerbound)\b/.test(line)) return;
        const batch = lines.get(d) ?? new Map<number, Candidate>();
        lines.set(d, batch);
        batch.set(rank, { lan, cp: score[1] === "cp" ? Number(score[2]) : 0,
          mate: score[1] === "mate" ? Number(score[2]) : undefined });
        if (batch.size === count && new Set([...batch.values()].map(m => m.lan)).size === count) {
          depth = d;
          ranked = Array.from({ length: count }, (_, i) => batch.get(i + 1)!);
        }
      };
      worker.postMessage(history.length ? "position startpos moves " + history.join(" ") : "position fen " + fen);
      const nodes = plan.nodes ? " nodes " + plan.nodes : "";
      worker.postMessage("go depth " + plan.depth + " movetime " + plan.time + nodes);
    } catch { finish(); }
    return cleanup;
  }

  return { reply, dispose };
}
