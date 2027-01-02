import Puzzle from "@/backend/models/Puzzle";
import type { GameReview } from "@/types/game-review";
import type { PersonalSolve } from "@/types/puzzle";

// A side change or a switch to Study only can leave old personal puzzles behind.
export function excludedPersonalPuzzles(reviews: Pick<GameReview, "gameId" | "playerColor">[]) {
  const opponentColor = { white: "b", black: "w" } as const;
  return (["white", "black", "study"] as const).flatMap(side => {
    const ids = reviews.filter(review => review.playerColor === side).map(review => review.gameId);
    return ids.length ? [{
      sourceGameId: { $in: ids },
      ...(side !== "study" && { sideToMove: opponentColor[side] }),
    }] : [];
  });
}

export async function activitySolves(
  userId: string, solves: PersonalSolve[], exclusions: ReturnType<typeof excludedPersonalPuzzles>,
) {
  if (!exclusions.length || !solves.length) return solves;
  const puzzles = await Puzzle.find({
    userId, source: "mistake", $or: exclusions, _id: { $in: solves.map(solve => solve.puzzleId) },
  }).select("_id").lean();
  const excluded = new Set(puzzles.map(puzzle => String(puzzle._id)));
  return solves.filter(solve => !excluded.has(String(solve.puzzleId)));
}
