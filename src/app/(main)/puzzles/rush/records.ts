import { playerKey, playerStorage } from "@/app/playerStorage";
import type { Duration, Run } from "./game";

export function summarize(run: Run, minutes: Duration) {
  const wins = run.history.filter(result => result.earned);
  return {
    minutes, score: run.score, reason: run.reason, bestCombo: run.bestCombo,
    solved: wins.length, attempted: run.history.length,
    bossWins: wins.filter(result => result.kind === "boss").length,
    misses: run.history.flatMap(({ missed }, index) => missed ? [{ ...missed, number: index + 1 }] : []),
  };
}
export type Summary = ReturnType<typeof summarize>;

export function readBest(key: string) {
  try { return playerStorage.getItem(key); }
  catch { return null; }
}

export function parseBest(raw: string | null): { score: number; solved?: number } {
  try {
    const value = JSON.parse(raw ?? "null");
    // Older scores have no associated solve count.
    if (Number.isSafeInteger(value) && value >= 0) return { score: value };
    if (Number.isSafeInteger(value?.score) && value.score >= 0 &&
        Number.isSafeInteger(value.solved) && value.solved >= 0) {
      return { score: value.score, solved: value.solved };
    }
  } catch { /* Ignore damaged records. */ }
  return { score: 0, solved: 0 };
}

export function saveBest(key: string, { score, solved }: Summary) {
  const best = parseBest(readBest(key));
  if (score < best.score || (score === best.score && solved <= (best.solved ?? -1))) return;
  try { playerStorage.setItem(key, JSON.stringify({ score, solved })); }
  catch { /* Storage is optional for local play. */ }
}

// Attach only the review to the originating history entry. Back from Analysis
// can recover it without saving a run to the account or reopening it on a new visit.
export function keepReview(player: string, summary: Summary | null) {
  const state = { ...window.history.state };
  if (summary) state.rushReview = { owner: playerKey(player), summary };
  else delete state.rushReview;
  window.history.replaceState(state, "");
}

export function readReview(player: string): Summary | null {
  const review = window.history.state?.rushReview;
  return review?.owner === playerKey(player) ? review.summary : null;
}
