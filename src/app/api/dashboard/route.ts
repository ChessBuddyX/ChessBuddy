import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { dashboard } from "@/backend/lib/training/dashboard";
import TrainingDay from "@/backend/models/TrainingDay";
import { z } from "zod";
export type { DashboardData } from "@/backend/lib/training/dashboard";

export const GET = withAuth(async (_request, user) => {
  await connectDB();
  return NextResponse.json(await dashboard(user.userId), { headers: { "Cache-Control": "private, no-store" } });
});

const attempt = z.object({
  day: z.string(), slot: z.union([z.literal(0), z.literal(1)]),
  move: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/),
});

export const POST = withAuth(async (request, user) => {
  const input = attempt.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid move" }, { status: 400 });
  const { day, slot, move } = input.data;
  const now = new Date();
  if (day !== now.toISOString().slice(0, 10)) {
    return NextResponse.json({ error: "Training day changed" }, { status: 409 });
  }
  await connectDB();
  const path = `exercises.${slot}`;
  const key = { userId: user.userId, day, [path + ".answer"]: move };
  const result = await TrainingDay.updateOne({ ...key, [path + ".completedAt"]: null },
    { $set: { [path + ".completedAt"]: now } });
  const solved = result.modifiedCount > 0 || !!await TrainingDay.exists(key);
  return NextResponse.json({ solved });
});
