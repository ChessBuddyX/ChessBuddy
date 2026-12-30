import { Chess } from "chess.js";

export const opponentDelay = { opening: 400, reply: 600 } as const;

export type Tactic = {
  initialFen?: string;
  fen: string;
  lastMove: { from: string; to: string } | null;
  solution: string[];
};

export function practicePuzzle(row: { initialFen: string; moves: string }): Tactic {
  const board = new Chess(row.initialFen);
  const [setup, ...solution] = row.moves.split(" ");
  const { from, to } = board.move(setup);
  return { initialFen: row.initialFen, fen: board.fen(), lastMove: { from, to }, solution };
}

// Keep the player's move visible independently of the next solving position.
export function evaluateStep(puzzle: Tactic, fen: string, step: number, move: string) {
  const board = new Chess(fen);
  const played = board.move(move);
  const mate = board.isCheckmate();
  if (played.lan !== puzzle.solution[step] && !mate) return { played, next: null };
  const reply = !mate && puzzle.solution[step + 1];
  const { from, to } = reply ? board.move(reply) : played;
  return {
    played,
    next: {
      fen: board.fen(), lastMove: { from, to },
      step: board.isCheckmate() ? puzzle.solution.length : step + (reply ? 2 : 1),
    },
  };
}

export function playStep(puzzle: Tactic, fen: string, step: number, move: string) {
  return evaluateStep(puzzle, fen, step, move).next;
}
