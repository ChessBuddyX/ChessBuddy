import { validZone } from "@/types/access";
import { getAccess } from "@/backend/lib/access";
import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { restrictInsights } from "@/backend/lib/training/insights";
import { dashboard } from "@/backend/lib/training/dashboard";
import TrainingDay from "@/backend/models/TrainingDay";
import { z } from "zod";
export type { DashboardData } from "@/backend/lib/training/dashboard";

export const GET = withAuth(async (request, user) => {
  await connectDB();
  const zone = validZone(request.headers.get("X-Time-Zone"));
  const [data, access] = await Promise.all([dashboard(user.userId), getAccess(user.userId, zone)]);
  if (access.limited) {
    for (const report of Object.values(data.windows)) restrictInsights(report);
  }
  return NextResponse.json({ ...data, access }, { headers: { "Cache-Control": "private, no-store" } });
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
