import { Chess, type Move } from "chess.js";
import { firstMoveResults } from "./endgameFirstMoves";

export type Outcome = "win" | "draw" | "loss";

// A table always describes the player about to move, including each candidate.
export type EndgameTable = {
  outcome: Outcome;
  moves: ReadonlyMap<string, Outcome>;
};

const order: Outcome[] = ["win", "draw", "loss"];

function fromMoves(moves: Map<string, Outcome>): EndgameTable {
  const results = new Set(moves.values());
  return { outcome: order.find(value => results.has(value))!, moves };
}

export function openingTable(fen: string) {
  const groups = firstMoveResults[fen];
  if (!groups) return;
  const moves = new Map<string, Outcome>();
  groups.forEach((group, index) => {
    if (group) for (const uci of group.split(" ")) moves.set(uci, order[index]);
  });
  return fromMoves(moves);
}

function outcome(category: unknown): Outcome | undefined {
  switch (category) {
    case "win": case "loss": return category;
    // With the 50-move rule these two theoretical results are draws.
    case "cursed-win": case "blessed-loss": case "draw": return "draw";
    // Ambiguous categories near the 50-move boundary cannot prove a mistake.
    default: return;
  }
}

// https://github.com/lichess-org/lila-tablebase#http-api
// Each move's category describes the opponent AFTER that move.
export function parseTable(fen: string, data: unknown): EndgameTable | null {
  if (!data || typeof data !== "object" || !("category" in data) ||
      !("moves" in data) || !Array.isArray(data.moves)) return null;
  const root = outcome(data.category);
  if (!root) return null;
  const legal = new Set(new Chess(fen).moves({ verbose: true }).map(move => move.lan));
  if (!legal.size || data.moves.length !== legal.size) return null;
  const moves = new Map<string, Outcome>();
  for (const item of data.moves) {
    if (!item || !legal.delete(item.uci)) return null;
    const child = outcome(item.category);
    if (!child) return null;
    moves.set(item.uci, child === "win" ? "loss" : child === "loss" ? "win" : "draw");
  }
  const table = fromMoves(moves);
  return root === table.outcome ? table : null;
}

const positionKey = (fen: string) => fen.split(" ", 4).join(" ");

// FEN includes the halfmove clock but cannot tell us about earlier repetitions.
// Apply the game-specific draw to the relevant candidates without changing the cache.
export function withRepetitions(table: EndgameTable, fen: string, history: readonly Move[]): EndgameTable {
  if (history.length < 7 || Number(fen.split(" ")[4]) < 7) return table;
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const move of history) {
    const key = positionKey(move.before);
    if (seen.has(key)) repeated.add(key);
    seen.add(key);
  }
  if (!repeated.size) return table;

  const moves = new Map(table.moves);
  for (const move of new Chess(fen).moves({ verbose: true })) {
    if (repeated.has(positionKey(move.after))) moves.set(move.lan, "draw");
  }
  return fromMoves(moves);
}

export function preservingMove(fen: string, table: EndgameTable) {
  if (table.outcome === "loss") return;
  for (const [uci, value] of table.moves) {
    if (value === table.outcome) return new Chess(fen).move(uci);
  }
}
