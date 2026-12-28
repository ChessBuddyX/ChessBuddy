import type { Chess } from "chess.js";
import { cast } from "./reef/cast";

function character(id: string) {
  const hero = cast.find(item => item.id === id)!;
  return { id, name: hero.name, style: hero.species, color: hero.color };
}

// Relative selection weights in Stockfish rank order, starting with the best move.
export const bots = [
  { ...character("inkadori"), rating: 400, depth: 2, weights: [8, 10, 11, 12, 13, 14, 15, 17] },
  { ...character("clawgisaki"), rating: 800, depth: 4, weights: [22, 21, 18, 16, 13, 10] },
  { ...character("fushigill"), rating: 1200, depth: 6, weights: [48, 28, 16, 8] },
  { ...character("flowjo"), rating: 1600, depth: 9, weights: [78, 17, 5] },
  { ...character("spikuna"), rating: 2000, depth: 14, weights: [96, 4] },
] as const;
export const minutes = { rapid: 10, blitz: 5, bullet: 1 } as const;
export type Format = keyof typeof minutes | "untimed";
export type Side = "white" | "black";
export type Setup = { bot: number; format: Format; side: Side };
export type Ending = "resign" | "timeout" | "board";
export type BotRecord = Setup & {
  id: string;
  moves: { lan: string; ms: number }[];
  ending: Ending;
};

export function outcome(board: Chess, side: Side, ending: Ending) {
  const turn = board.turn() === "w" ? "white" : "black";
  const loser = ending === "resign" ? side : turn;
  const reason = ending === "resign" ? "Resignation" : ending === "timeout" ? "Time expired"
    : board.isCheckmate() ? "Checkmate" : board.isStalemate() ? "Stalemate"
    : board.isThreefoldRepetition() ? "Threefold repetition"
    : board.isInsufficientMaterial() ? "Insufficient material" : "Fifty-move rule";
  const draw = ending === "board" && !board.isCheckmate();
  return { reason, result: draw ? "1/2-1/2" : loser === "white" ? "0-1" : "1-0",
    label: draw ? "Draw" : loser === side ? "You lost" : "You won" };
}
