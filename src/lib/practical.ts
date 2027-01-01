import { Chess } from "chess.js";
import { practicalDrills } from "./practicalDrills";

export { practicalDrills };
export const practicalLevels = ["Basic", "Intermediate", "Advanced", "Expert"] as const;
export const practicalSkills = [
  { kind: "trade", name: "Trade or keep?", description: "Compare what each side has left after an exchange. Is it worth trading now?",
    prompt: "Would you trade here?", tip: "Look one move beyond the recapture. Check for loose pieces and exposed kings." },
  { kind: "blunder", name: "Blunder check", description: "Spot the dangerous reply to a natural move before you commit.",
    prompt: "Which move avoids the trap?", tip: "Look at your opponent’s checks first. Which squares around your king need protection?" },
  { kind: "save", name: "Save the game", description: "Find a way to stay in the game when the opponent has the initiative.",
    prompt: "How can you hold on?", tip: "Name the immediate threat. A countercheck or a trade can buy time to defend." },
  { kind: "convert", name: "Convert a win", description: "Choose the move that keeps a winning advantage and limits counterplay.",
    prompt: "Which move keeps the win?", tip: "Count the moves left in any pawn race. Look for a forcing way to cut out counterplay." },
] as const;

type Variation = { line: string; score: string };
export type PracticalDrill = {
  id: string; title: string; level: number; kind: typeof practicalSkills[number]["kind"];
  side: "white" | "black"; start: string; setup?: string;
  best: Variation; other: Variation; explanation: string;
};

export function practicalPosition(drill: PracticalDrill) {
  const game = new Chess(drill.start);
  const lastMove = drill.setup ? game.move(drill.setup) : undefined;
  return { initialFen: drill.start, lastMove, fen: game.fen() };
}

export function practicalStudy(drill: PracticalDrill) {
  const position = practicalPosition(drill);
  function variation({ line, score }: Variation) {
    const game = new Chess(position.fen);
    return { score, moves: line.split(" ").map(uci => game.move(uci)) };
  }
  return { position, best: variation(drill.best), other: variation(drill.other) };
}

// Each skill contributes one decision per side. Prefer new positions on replay.
export function clockRound(level: number, completed: string[]) {
  const cards = practicalSkills.flatMap(skill => ["white", "black"].map(side => {
    const pool = practicalDrills.filter(d => d.level === level && d.kind === skill.kind && d.side === side);
    const fresh = pool.filter(d => !completed.includes(d.id));
    const choices = fresh.length ? fresh : pool;
    return choices[Math.floor(Math.random() * choices.length)];
  }));
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
