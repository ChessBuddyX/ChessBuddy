import { LearnRevision, type SkillProfile } from "@/backend/models/UserSkillProfile";
import type { Revision } from "@/lib/learnTraining";
import { activeReviews, reconcileReviews } from "@/lib/learnRevisions";
import { library } from "@/backend/lib/puzzles/woodpecker";

// Round history is committed first. Reconcile before an eviction as well as on
// reads, so a write interrupted between the two collections is recoverable.
export async function playerReviews(profile: Pick<SkillProfile, "_id" | "practice" | "rounds">) {
  const { _id: userId, rounds, practice } = profile;
  if (!practice.rounds) return [];
  const ids = rounds.flatMap(round => round.answers.map(answer => answer.reviewOf ?? answer.id));
  const rows = await LearnRevision.find({
    userId, $or: [{ dueAt: { $exists: true } }, { exerciseId: { $in: ids } }],
  }).sort({ dueAt: 1 }).lean();
  const stored: Revision[] = rows.map(row => ({
    exerciseId: row.exerciseId, focus: row.focus, lastRound: row.lastRound,
    step: row.step, variation: row.variation ?? undefined,
    missedAt: (row.missedAt ?? row.dueAt)!.toISOString(), dueAt: row.dueAt?.toISOString() ?? "",
  }));
  const result = reconcileReviews(stored, rounds, practice.rounds, 0, library);
  const unchanged = new Set(stored);
  const changes = result.filter(entry => !unchanged.has(entry));
  if (changes.length) {
    // Conditional replacement protects a newer deadline (or completed row)
    // from a delayed save. Pipeline updates need explicit BSON dates.
    await LearnRevision.bulkWrite(changes.map(({ exerciseId, focus, step, variation, missedAt, dueAt, lastRound }) => ({
      updateOne: {
        filter: { userId, exerciseId }, upsert: true,
        update: [{ $replaceWith: { $cond: [
          { $lt: [{ $ifNull: ["$lastRound", 0] }, lastRound] },
          { $literal: { userId, exerciseId, focus, step, lastRound, missedAt: new Date(missedAt),
            ...(variation && { variation }), ...(dueAt && { dueAt: new Date(dueAt) }) } },
          "$$ROOT",
        ] } }],
      },
    })));
  }
  return activeReviews(result);
}
