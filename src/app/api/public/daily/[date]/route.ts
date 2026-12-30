import { NextResponse } from "next/server";
import { dailyPuzzle } from "@/backend/lib/puzzles/daily";
import { getPuzzleDateKey } from "@/backend/lib/puzzles/puzzleApi";

export async function GET(_request: Request, { params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (date !== getPuzzleDateKey()) return new NextResponse(null, { status: 404 });
  try {
    const { fen, lastMove, solution } = await dailyPuzzle(date);
    return NextResponse.json({ fen, lastMove, solution }, {
      headers: { "Cache-Control": "public, max-age=86400, immutable" },
    });
  } catch {
    return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
