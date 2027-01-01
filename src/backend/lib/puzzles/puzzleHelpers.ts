
import type {
  PracticeBatchPuzzle,
  PuzzleData,
} from "@/types/puzzle";

export function normalizePuzzle(
  data: PuzzleData,
): PuzzleData {
  return {
    ...data,
    _id: data._id ?? data.databaseId,
  };
}

export function normalizeBatchPuzzle(
  data: PracticeBatchPuzzle,
): PuzzleData {
  return {
    id: data.id,
    _id: data.databaseId,
    databaseId: data.databaseId,
    initialFen: data.initialFen,
    fen: data.fen,
    rating: data.rating,
    themes: data.themes,
    plays: data.plays,
    lichessRating: data.lichessRating,
    personal: data.personal,
    reviewDay: data.reviewDay,
    solution: data.solution,
    initialPly: data.initialPly,
    lastMove: data.lastMove,
    progress: {
      completed: data.completed,
      attempts: 0,
      hintsUsed: 0,
      completedAt: data.completedAt,
    },
  };
}
