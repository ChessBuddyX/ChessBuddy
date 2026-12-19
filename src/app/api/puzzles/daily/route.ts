import { NextResponse } from "next/server";

import {
  parseLichessPuzzle,
  type LichessPuzzleResponse,
} from "@/backend/lib/puzzles/parseLichessPuzzle";

export async function GET() {
  try {
    const response = await fetch("https://lichess.org/api/puzzle/daily", {
      headers: {
        Accept: "application/json",
      },
      next: { revalidate: 1800 },
    });

    if (!response.ok) {
      throw new Error("Failed to fetch daily puzzle");
    }

    const data = (await response.json()) as LichessPuzzleResponse;

    return NextResponse.json(parseLichessPuzzle(data));
  } catch (error) {
    console.error("Puzzle API error:", error);

    return NextResponse.json(
      { error: "Unable to fetch puzzle" },
      { status: 500 },
    );
  }
}
