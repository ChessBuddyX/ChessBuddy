import type { Chess } from "chess.js";
import { cast } from "./reef/cast";

function character(id: string) {
  const hero = cast.find(item => item.id === id)!;
  return { id, name: hero.name, style: hero.species, color: hero.color };
}

// The same 0–100 style controls as custom opponents. Rating sets the search
// and error budget, personality only steers choices within that budget.
export const bots = [
  { ...character("inkadori"), rating: 400, aggression: 80, defense: 25, risk: 85, trades: 35 },
  { ...character("clawgisaki"), rating: 800, aggression: 75, defense: 40, risk: 60, trades: 80 },
  { ...character("fushigill"), rating: 1200, aggression: 40, defense: 85, risk: 25, trades: 65 },
  { ...character("flowjo"), rating: 1600, aggression: 55, defense: 70, risk: 40, trades: 50 },
  { ...character("spikuna"), rating: 2000, aggression: 85, defense: 60, risk: 55, trades: 35 },
] as const;
export const minutes = { rapid: 10, blitz: 5, bullet: 1 } as const;
export type Format = keyof typeof minutes | "untimed";
export type Side = "white" | "black";
export type Setup = { bot: number; format: Format; side: Side };
export type Ending = "resign" | "timeout" | "board";
export type BotRecord = Setup & {
  customId?: string;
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
