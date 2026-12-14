import { NextResponse } from "next/server";
import { Chess } from "chess.js";

export async function GET() {
  try {
    const response = await fetch(
      "https://lichess.org/api/puzzle/daily",
      {
        headers: {
          Accept: "application/json",
        },
        next: { revalidate: 1800 },
      },
    );

    if (!response.ok) {
      throw new Error("Failed to fetch daily puzzle");
    }

    const data = await response.json();

    const game = new Chess();
    game.loadPgn(data.game.pgn);

    const history = game.history({ verbose: true });
    const puzzleGame = new Chess();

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
    }

    return NextResponse.json({
      id: data.puzzle.id,
      fen: puzzleGame.fen(),
      rating: data.puzzle.rating,
      themes: data.puzzle.themes,
      plays: data.puzzle.plays,
      solution: data.puzzle.solution,
      initialPly: data.puzzle.initialPly,
    });
  } catch (error) {
    console.error("Puzzle API error:", error);

    return NextResponse.json(
      { error: "Unable to fetch puzzle" },
      { status: 500 },
    );
  }
}