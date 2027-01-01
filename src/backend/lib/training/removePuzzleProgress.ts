import type { ClientSession, Types } from "mongoose";
import Puzzle from "@/backend/models/Puzzle";
import Progress from "@/backend/models/UserPuzzleProgress";
import { practiceCatalog as catalog } from "@/backend/lib/puzzles/practiceCatalog";
import { LEVEL_SIZE } from "./personal";

// Personal puzzles occupy slots in an existing library batch. Restore those
// slots without shifting the next house or invalidating earned milestones.
export async function removePuzzleProgress(userId: string, ids: Types.ObjectId[], session: ClientSession | null) {
  if (!ids.length) return;
  const removed = new Set(ids.map(String));
  const keep = (id: Types.ObjectId) => !removed.has(String(id));
  for (let retry = 0; retry < 3; retry++) {
    const progress = await Progress.findOne({ userId }).session(session);
    if (!progress) return;

    const queue = progress.practiceQueue;
    const set: Record<string, unknown> = {};
    const unset: Record<string, 1> = {};
    if (queue && [...queue.puzzleIds, ...queue.completedPuzzleIds].some(id => !keep(id))) {
      const replacements = new Map<string, Types.ObjectId>();
      if (queue.rated) {
        const offset = (queue.batchNumber - 1) * LEVEL_SIZE;
        const slots = queue.puzzleIds.flatMap((id, index) => {
          const entry = catalog[offset + index];
          return !keep(id) && entry ? [{ id: String(id), externalId: entry.id }] : [];
        });
        const library = await Puzzle.find({ source: "library", externalId: { $in: slots.map(s => s.externalId) } })
          .select("externalId").session(session).lean();
        for (const slot of slots) {
          const original = library.find(puzzle => puzzle.externalId === slot.externalId);
          if (original) replacements.set(slot.id, original._id);
        }
      }
      const restore = (id: Types.ObjectId) => replacements.get(String(id)) ?? id;
      set["practiceQueue.puzzleIds"] = queue.puzzleIds.map(restore).filter(keep);
      set["practiceQueue.completedPuzzleIds"] = queue.completedPuzzleIds.map(restore).filter(keep);
    }

    const solved = progress.personalSolves?.filter(solve => !keep(solve.puzzleId)).length ?? 0;
    let attempted = solved;
    const recalls = new Map<string, number>();
    for (const id of removed) {
      unset["repetitions." + id] = 1;
      unset["personalActivity." + id] = 1;
      const activity = progress.personalActivity?.get(id);
      attempted += activity?.failed ?? 0;
      for (const [day, count] of activity?.recalls ?? []) {
        recalls.set(day, (recalls.get(day) ?? 0) + count);
      }
    }
    for (const [day, count] of recalls) {
      const days = progress.recallDays;
      const total = (days instanceof Map ? days.get(day) : days?.[day]) ?? 0;
      if (total > count) set["recallDays." + day] = total - count;
      else unset["recallDays." + day] = 1;
    }
    if (solved) set.totalSolved = Math.max(0, progress.totalSolved - solved);
    if (attempted) set.totalAttempted = Math.max(0, progress.totalAttempted - attempted);

    // Retry if another tab completed a puzzle while the queue was being rebuilt.
    const result = await Progress.updateOne({ _id: progress._id, userId, updatedAt: progress.updatedAt ?? null }, {
      $set: set,
      $unset: unset,
      $pull: {
        personalSolves: { puzzleId: { $in: ids } },
        dailyCompletions: { puzzleId: { $in: ids } },
        ...(progress.journey.length && { "journey.$[].completedPuzzleIds": { $in: ids } }),
      },
    }, { session: session ?? undefined });
    if (result.matchedCount) return;
  }
  throw new Error("Practice progress changed during deletion. Please retry.");
}
