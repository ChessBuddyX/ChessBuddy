import { getAccess, recordActivity } from "@/backend/lib/access";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { getPuzzleDateKey, isValidUciLine } from "@/backend/lib/puzzles/puzzleApi";
import { afterMiss, afterRecall, repetitionsOf } from "@/backend/lib/training/repetition";
import Puzzle from "@/backend/models/Puzzle";
import Progress from "@/backend/models/UserPuzzleProgress";

const action = z.object({
  puzzleId: z.string().regex(/^[a-f0-9]{24}$/),
  moves: z.array(z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)).min(1).max(100),
  mode: z.enum(["daily", "practice", "recall"]),
});

export const POST = withAuth(async (request, user) => {
  const body = action.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ message: "Invalid attempt" }, { status: 400 });
  const { puzzleId, moves, mode } = body.data;
  const userId = user.userId;
  await connectDB();
  const [puzzle, progress] = await Promise.all([
    Puzzle.findOne({ _id: puzzleId, isActive: true,
      $or: [{ source: "library" }, { source: "mistake", userId, verified: true }] }).lean(),
    Progress.findOne({ userId }).select("practiceQueue repetitions").lean(),
  ]);
  const now = new Date();
  const current = progress && repetitionsOf(progress).get(puzzleId);
  const queue = progress?.practiceQueue;
  const due = current && current.dueAt <= now;
  const eligible = mode === "recall" ? due : mode === "daily"
    ? puzzle?.source === "library" && puzzle.dailyKey === getPuzzleDateKey(now)
    : queue && String(queue.puzzleIds[queue.completedPuzzleIds.length]) === puzzleId;
  if (!puzzle || !eligible) return NextResponse.json({ message: "Puzzle is not due or assigned." }, { status: 409 });

  if (mode === "practice" && (await getAccess(userId)).remaining?.practice === 0) {
    return NextResponse.json({ message: "Practice resets at 8 PM." }, { status: 429 });
  }
  const solution = puzzle.solutionMoves;
  const solved = moves.length === solution.length && moves.every((m, i) => m === solution[i]);
  const missed = moves.length % 2 === 1 && moves.length <= solution.length &&
    moves.slice(0, -1).every((m, i) => m === solution[i]) && moves.at(-1) !== solution[moves.length - 1];
  if (!(missed || (solved && mode === "recall")) || !isValidUciLine(puzzle.fen, moves)) {
    return NextResponse.json({ message: "Invalid move sequence" }, { status: 400 });
  }
  const day = getPuzzleDateKey(now);
  const path = "repetitions." + puzzleId;
  const next = missed ? afterMiss(now) : afterRecall(current!, now);
  // Compare the deadline to prevent a second tab advancing the same review twice.
  const result = await Progress.updateOne(
    { userId, ...(mode === "recall" && { [path + ".dueAt"]: current!.dueAt }),
      ...(mode === "practice" && { "practiceQueue.puzzleIds": puzzle._id }) },
    {
      ...(next ? { $set: { [path]: next } } : { $unset: { [path]: 1 } }),
      ...(mode === "recall" && { $inc: {
        ["recallDays." + day]: 1,
        ...(puzzle.source === "mistake" && { ["personalActivity." + puzzleId + ".recalls." + day]: 1 }),
      } }),
    },
    { upsert: !progress && mode === "daily", runValidators: true },
  );
  if (!result.matchedCount && !result.upsertedCount) {
    return NextResponse.json({ message: "This review was already updated." }, { status: 409 });
  }
  if (mode === "recall") await recordActivity(userId, day);
  return NextResponse.json({ solved, dueAt: next?.dueAt ?? null });
});
