import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { RoundReceipt } from "@/backend/models/UserSkillProfile";
import type { CalendarRound } from "@/lib/trainingProgress";

const range = z.object({ from: z.coerce.number().int().nonnegative(), to: z.coerce.number().int().positive() })
  .refine(({ from, to }) => to > from && to - from <= 32 * 86_400_000 && to <= 8_640_000_000_000_000);

// The overview already has the latest 20 rounds. Read older receipts only for
// the visible month, without returning the owner or the archived exercise data.
export const GET = withAuth(async (request, { userId }) => {
  const parsed = range.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid calendar range." }, { status: 400 });
  const { from, to } = parsed.data;
  await connectDB();
  const records = await RoundReceipt.find({ userId, finishedAt: { $gte: new Date(from), $lt: new Date(to) } })
    .select("_id finishedAt independent positions").lean();
  const archive: CalendarRound[] = records.map(row => ({
    id: row._id.slice(row._id.indexOf(":") + 1), finishedAt: row.finishedAt!.toISOString(),
    independent: row.independent, positions: row.positions,
  }));
  return NextResponse.json({ archive }, { headers: { "Cache-Control": "private, no-store" } });
});
