import type { UserPuzzleProgress } from "@/types/puzzle";
export { afterMiss, afterRecall, DAYS } from "@/lib/repetition";

export function repetitionsOf(progress: Pick<UserPuzzleProgress, "repetitions">) {
  const values = progress.repetitions;
  return values instanceof Map ? values : new Map(Object.entries(values ?? {}));
}
