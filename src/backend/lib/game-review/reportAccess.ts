import type { CriticalMoment, GameReview, PlayerReview, ReportPlayer, TacticalPlayEvent } from "@/types/game-review";

// The count, graph navigation and cards must refer to the same playable positions.
export function visibleCriticalMoments(
  review: Pick<GameReview, "breakdownLocked" | "criticalMoments" | "moves">,
  color: CriticalMoment["sideToMove"],
) {
  if (review.breakdownLocked) return [];
  return review.criticalMoments.filter(
    moment => moment.sideToMove === color && review.moves.some(move => move.nodeId === moment.nodeId),
  );
}

export function missedPuzzleNodes(events: TacticalPlayEvent[]) {
  return events.filter(event => event.missedOpportunity).map(event => event.nodeId);
}

// Keep the full analysis in storage for dashboard metrics, training and future access.
// Puzzle verification needs only the IDs of missed moves, even after a side correction.
function withoutAnalysis({ analysis, ...player }: PlayerReview): ReportPlayer {
  return { ...player, puzzleNodeIds: missedPuzzleNodes(analysis.tacticalPlay.events) };
}

export function lockedReport(review: GameReview) {
  return {
    ...review,
    breakdownLocked: true,
    criticalMoments: [],
    white: withoutAnalysis(review.white),
    black: withoutAnalysis(review.black),
  };
}
