import { NextResponse } from "next/server";

import {
  parseLichessPuzzle,
  type LichessPuzzleResponse,
} from "@/backend/lib/puzzles/parseLichessPuzzle";

const VERIFIED_PUZZLE_IDS = [
  "00008",
  "0000D",
  "0009B",
  "000Vc",
  "000hf",
  "00sHx",
  "00sJ9",
  "0dqQ6",
  "HzJcs",
  "WKgLD",
  "YeFwV",
];

async function fetchBatchMix(
  excludedIds: Set<string>,
): Promise<LichessPuzzleResponse | null> {
  const token = process.env.LICHESS_API_TOKEN;
  if (!token) return null;

  try {
    const response = await fetch(
      "https://lichess.org/api/puzzle/batch/mix?nb=10",
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          "User-Agent": "ChessBuddy",
        },
        cache: "no-store",
      },
    );

    if (!response.ok) return null;

    const payload = (await response.json()) as {
      puzzles?: LichessPuzzleResponse[];
    };

    const puzzles = payload.puzzles;
    if (!Array.isArray(puzzles) || puzzles.length === 0) return null;

    const fresh = puzzles.filter((item) => !excludedIds.has(item.puzzle.id));
    const pool = fresh.length > 0 ? fresh : puzzles;

    return pool[Math.floor(Math.random() * pool.length)] ?? null;
  } catch {
    return null;
  }
}

async function fetchById(
  excludedIds: Set<string>,
): Promise<LichessPuzzleResponse> {
  const unseen = VERIFIED_PUZZLE_IDS.filter((id) => !excludedIds.has(id));
  const pool = unseen.length > 0 ? [...unseen] : [...VERIFIED_PUZZLE_IDS];

  // Shuffle candidate IDs so consecutive "Next" clicks vary order.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  for (const id of pool.slice(0, 3)) {
    const response = await fetch(`https://lichess.org/api/puzzle/${id}`, {
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (response.ok) {
      return (await response.json()) as LichessPuzzleResponse;
    }
  }

  throw new Error("Failed to fetch next puzzle");
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const excludeParam = searchParams.get("exclude") ?? "";
    const excludedIds = new Set(
      excludeParam
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    );

    const rawPuzzle =
      (await fetchBatchMix(excludedIds)) ?? (await fetchById(excludedIds));

    return NextResponse.json(parseLichessPuzzle(rawPuzzle));
  } catch (error) {
    console.error("Next puzzle API error:", error);

    return NextResponse.json(
      { error: "Unable to fetch next puzzle" },
      { status: 500 },
    );
  }
}
