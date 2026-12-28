import type { Chess } from "chess.js";

// Relative selection weights in Stockfish rank order, starting with the best move.
export const bots = [
  { name: "Pip", rating: 400, depth: 2, weights: [8, 10, 11, 12, 13, 14, 15, 17], color: "#70d6bf", style: "Curious beginner" },
  { name: "Ember", rating: 800, depth: 4, weights: [22, 21, 18, 16, 13, 10], color: "#ff9c6a", style: "Bold explorer" },
  { name: "Bruno", rating: 1200, depth: 6, weights: [48, 28, 16, 8], color: "#edbd85", style: "Steady defender" },
  { name: "Luna", rating: 1600, depth: 9, weights: [78, 17, 5], color: "#c6a3ff", style: "Sharp tactician" },
  { name: "Atlas", rating: 2000, depth: 14, weights: [96, 4], color: "#82bcff", style: "Expert challenger" },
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
