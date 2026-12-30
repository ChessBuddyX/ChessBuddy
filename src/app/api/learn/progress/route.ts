import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import LearnProgress from "@/backend/models/LearnProgress";
import { exercises } from "@/lib/learn";
import { techniques } from "@/lib/techniques";
import { passedAttempt, tryId } from "@/lib/techniqueGame";

const headers = { "Cache-Control": "private, no-store" };
const move = z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
const answer = z.union([
  z.strictObject({ id: z.string().max(64), move }),
  z.strictObject({
    id: z.string().max(64),
    setup: z.union([z.int().nonnegative(), z.enum(["lesson", "challenge"])]),
    moves: z.array(move).min(1).max(400),
  }),
]);

function prerequisites(input: z.infer<typeof answer>) {
  if ("moves" in input) {
    const drill = techniques.find(item => tryId(item) === input.id);
    return drill && passedAttempt(drill, input) ? [] : null;
  }
  // Foundations is sequential. Each technique has its own independent line.
  const line = techniques.find(item => item.exercises.some(step => step.id === input.id))?.exercises ?? exercises;
  const index = line.findIndex(step => step.id === input.id && step.move === input.move);
  return index < 0 ? null : line.slice(0, index).map(step => step.id);
}

export const GET = withAuth(async (_, player) => {
  await connectDB();
  const saved = await LearnProgress.findById(player.userId).lean();
  return NextResponse.json({ completed: saved?.completed ?? [] }, { headers });
});

export const POST = withAuth(async (request, player) => {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    !request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Expected a JSON answer." }, { status: 400 });
  }
  const input = answer.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid answer." }, { status: 400 });
  const { id } = input.data;
  const previous = prerequisites(input.data);
  if (!previous) return NextResponse.json({ error: "Incorrect answer." }, { status: 422 });

  await connectDB();
  // Check prerequisites and record the answer together. Retrying a request or
  // replaying a lesson cannot add credit twice or roll back a newer answer.
  const saved = await LearnProgress.findOneAndUpdate(
    { _id: player.userId, ...(previous.length && { completed: { $all: previous } }) },
    { $addToSet: { completed: id } },
    { upsert: !previous.length, returnDocument: "after" },
  ).lean();
  if (!saved) return NextResponse.json({ error: "Finish the previous exercise first." }, { status: 409 });
  return NextResponse.json({ completed: saved.completed }, { headers });
});
