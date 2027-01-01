import { Chess } from "chess.js";

export type GuestPuzzle = {
  fen: string;
  lastMove: { from: string; to: string } | null;
  solution: string[];
};

export function practicePuzzle(row: { initialFen: string; moves: string }): GuestPuzzle {
  const board = new Chess(row.initialFen);
  const [setup, ...solution] = row.moves.split(" ");
  const { from, to } = board.move(setup);
  return { fen: board.fen(), lastMove: { from, to }, solution };
}

export function playStep(puzzle: GuestPuzzle, fen: string, step: number, move: string) {
  const board = new Chess(fen);
  const played = board.move(move);
  if (played.lan !== puzzle.solution[step] && !board.isCheckmate()) return null;
  const reply = !board.isCheckmate() && puzzle.solution[step + 1];
  const { from, to } = reply ? board.move(reply) : played;
  return {
    fen: board.fen(), lastMove: { from, to },
    step: board.isCheckmate() ? puzzle.solution.length : step + (reply ? 2 : 1),
  };
}
