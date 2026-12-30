import { cacheLife } from "next/cache";
import { parseLichessPuzzle, type LichessPuzzleResponse } from "./parseLichessPuzzle";
import { isValidUciLine } from "./puzzleApi";

// Both experiences use the same immutable puzzle for a given UTC day.
// No database ids, request cookies or progress enter the shared cache.
export async function dailyPuzzle(dateKey: string) {
  "use cache";
  cacheLife("days");
  const response = await fetch("https://lichess.org/api/puzzle/daily", {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Daily puzzle unavailable");
  const puzzle = parseLichessPuzzle(await response.json() as LichessPuzzleResponse);
  if (!isValidUciLine(puzzle.fen, puzzle.solution)) throw new Error("Invalid daily puzzle");
  return { ...puzzle, dateKey };
}
