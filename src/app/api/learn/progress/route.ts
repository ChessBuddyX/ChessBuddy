import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import LearnProgress from "@/backend/models/LearnProgress";
import { exercises } from "@/lib/learn";
import { strategyCourses } from "@/lib/strategy";
import { techniques } from "@/lib/techniques";
import { namedAnswer } from "@/lib/namedMates";
import { passedAttempt, tryId } from "@/lib/techniqueGame";
import { passedCalculation } from "@/lib/calculation";
import { passedVisualization } from "@/lib/visualization";
import { practicalDrills } from "@/lib/practical";

const headers = { "Cache-Control": "private, no-store" };
const move = z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
const answer = z.union([
  z.strictObject({
    id: z.string().max(64).startsWith("vis-"),
    answers: z.array(z.string().regex(/^(?:[wb][KQRBNP][a-h][1-8]|[a-h][1-8](?:[a-h][1-8][qrbn]?)?)$/)).min(1).max(16),
  }),
  z.strictObject({
    id: z.string().max(64),
    candidates: z.array(z.strictObject({ move, reply: move })).min(2).max(3),
    line: z.array(move).min(3).max(9),
  }),
  z.strictObject({ id: z.string().max(64), move, plan: z.int().min(0).max(2).optional() }),
  z.strictObject({
    id: z.string().max(64),
    setup: z.int().nonnegative(),
    moves: z.array(move).min(1).max(400),
  }),
]);

// Foundations is sequential. Each technique and strategy lesson stands alone.
const lines = [exercises, ...techniques.map(drill => drill.exercises)];
const studies = Object.values(strategyCourses).flatMap(course => course.lessons);
const assessments = Object.values(strategyCourses).flatMap(course => course.tiers);

function prerequisites(input: z.infer<typeof answer>) {
  if ("answers" in input) return passedVisualization(input) ? [] : null;
  if ("candidates" in input) return passedCalculation(input) ? [] : null;
  if ("moves" in input) {
    const drill = techniques.find(item => tryId(item) === input.id);
    return drill && passedAttempt(drill, input) ? [] : null;
  }
  if (input.plan !== undefined) {
    const tier = assessments.find(item => item.assessment.id === input.id);
    const step = tier?.assessment.exercises[0];
    return tier && step?.move === input.move && step.assessment?.correct === input.plan
      ? tier.prerequisites : null;
  }
  // An existing strategy lesson also uses the practical- prefix.
  if (input.id.startsWith("named-")) return namedAnswer(input.id)?.move === input.move ? [] : null;
  const decision = practicalDrills.find(item => item.id === input.id);
  if (decision) return decision.best.line.split(" ")[0] === input.move ? [] : null;
  const study = studies.find(item => item.ids.includes(input.id));
  for (const line of study ? [study.exercises] : lines) {
    const index = line.findIndex(step => step.id === input.id && step.move === input.move);
    if (index >= 0) return line.slice(0, index).map(step => step.id);
  }
  return null;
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
