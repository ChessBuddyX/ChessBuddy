import { Chess } from "chess.js";

export interface LichessPuzzleResponse {
  game: {
    pgn: string;
  };
  puzzle: {
    id: string;
    rating: number;
    themes: string[];
    plays: number;
    solution: string[];
    initialPly: number;
  };
}

export interface ParsedPuzzle {
  id: string;
  fen: string;
  rating: number;
  themes: string[];
  plays: number;
  solution: string[];
  initialPly: number;
  lastMove: { from: string; to: string } | null;
}

export function parseLichessPuzzle(data: LichessPuzzleResponse): ParsedPuzzle {
  const game = new Chess();
  game.loadPgn(data.game.pgn);

  const history = game.history({ verbose: true });
  const puzzleGame = new Chess();
  let lastMove: { from: string; to: string } | null = null;

  for (let i = 0; i <= data.puzzle.initialPly; i++) {
    const move = history[i];

    if (!move) {
      throw new Error("Invalid puzzle position");
    }

    puzzleGame.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    });

    lastMove = { from: move.from, to: move.to };
  }

  return {
    id: data.puzzle.id,
    fen: puzzleGame.fen(),
    rating: data.puzzle.rating,
    themes: data.puzzle.themes,
    plays: data.puzzle.plays,
    solution: data.puzzle.solution,
    initialPly: data.puzzle.initialPly,
    lastMove,
  };
}
