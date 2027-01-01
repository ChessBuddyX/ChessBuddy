import { TRIAL_DAYS } from "../../../types/access";

export const ENGINE_VERSION = "stockfish-19-lite";

export const ANALYSIS_VERSION = 4;

export const REVIEW_DEPTHS = [20, 24] as const;
export const [BASIC_REVIEW_DEPTH, ADVANCED_REVIEW_DEPTH] = REVIEW_DEPTHS;
export type ReviewDepth = (typeof REVIEW_DEPTHS)[number];

export function reviewName(depth: number) {
  if (depth === BASIC_REVIEW_DEPTH) return "Basic";
  if (depth === ADVANCED_REVIEW_DEPTH) return "Advanced";
  return "Stockfish";
}

export const ADVANCED_LOCK_MESSAGE = `Advanced Review is locked after ${TRIAL_DAYS} active days.`;

export const REVIEW_MULTIPV = 2;

export const MAX_CRITICAL_MOMENTS = 8;

export const PAWN_SNAPSHOT_INTERVAL = 8;
