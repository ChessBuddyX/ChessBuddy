import type { Repetition, UserPuzzleProgress } from "@/types/puzzle";

export const DAYS = [1, 3, 7, 30] as const;
const day = 86400000;

export function repetitionsOf(progress: Pick<UserPuzzleProgress, "repetitions">) {
  const values = progress.repetitions;
  return values instanceof Map ? values : new Map(Object.entries(values ?? {}));
}

export function afterMiss(now: Date): Repetition {
  return { missedAt: now, step: 0, dueAt: new Date(now.getTime() + day) };
}

// Deadlines are relative to the most recent mistake. Late sessions still
// require at least a day between successful recalls.
export function afterRecall(current: Repetition, now: Date): Repetition | null {
  if (current.dueAt > now) return current;
  const step = current.step + 1;
  if (step >= DAYS.length) return null;
  const dueAt = new Date(Math.max(now.getTime() + day, current.missedAt.getTime() + DAYS[step] * day));
  return { missedAt: current.missedAt, step, dueAt };
}
