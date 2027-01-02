import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { saveTrainingRound, trainingData } from "@/backend/lib/training/skillProfile";
import { focuses, sessionLengths, type Focus } from "@/lib/learnTraining";
import { ratedExercise } from "@/lib/trainingCatalog";
import { libraryId, matchesSkill } from "@/lib/learnPuzzles";
import { libraryById, savedLibraryEntry } from "@/backend/lib/puzzles/woodpecker";
import { sessionPuzzles } from "@/backend/lib/training/sessionPuzzles";

const headers = { "Cache-Control": "private, no-store" };

export const GET = withAuth(async (_, { userId }) => {
  await connectDB();
  const data = await trainingData(userId);
  return NextResponse.json({ ...data, puzzles: sessionPuzzles(data) }, { headers });
});

const exerciseId = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
function eligiblePuzzle(id: string, focus: Focus, review = false) {
  const puzzle = libraryId(id) && (review ? savedLibraryEntry(id.slice(4)) : libraryById.get(id.slice(4)));
  return puzzle && matchesSkill(puzzle, focus);
}

const round = z.strictObject({
  id: z.uuid(), focus: z.enum(focuses), mixed: z.boolean().optional(),
  answers: z.array(z.strictObject({
    id: exerciseId, independent: z.boolean(), focus: z.enum(focuses).optional(),
    ms: z.int().min(0).max(86_400_000).optional(),
    hint: z.int().min(0).max(2).optional(), mistakes: z.int().min(0).max(99).optional(),
    reviewOf: exerciseId.optional(),
    reviewRound: z.int().nonnegative().optional(),
  }).refine(answer => (answer.reviewOf === undefined) === (answer.reviewRound === undefined))
    .refine(answer => (answer.hint === undefined && answer.mistakes === undefined) ||
    answer.independent === !(answer.hint || answer.mistakes))).max(10),
}).refine(({ answers, focus, mixed }) => {
  const size = answers.length;
  if (!sessionLengths.some(n => n === size)) return false;
  if (mixed ? answers[0].focus !== focus || answers.some(a => !a.focus)
    : answers.some(a => a.focus && a.focus !== focus)) return false;
  let games = 0;
  const positions = answers.map(({ id, reviewOf, focus: skill = focus }, i) => {
    if (!reviewOf && /^game-[a-f0-9]{24}-\d+$/.test(id)) {
      games++;
      const next = answers[i + 1];
      return next && (next.focus ?? focus) === skill && !next.reviewOf ? id : undefined;
    }
    if (eligiblePuzzle(id, skill, !!reviewOf) && (!reviewOf || eligiblePuzzle(reviewOf, skill, true))) return id;
    return ratedExercise(skill, id, reviewOf)?.position;
  });
  return games <= 1 && !positions.includes(undefined) && new Set(positions).size === size &&
    new Set(answers.map(a => a.reviewOf ?? a.id)).size === size;
});

// Personal practice estimates only. No course credit or competitive rating changes.
export const POST = withAuth(async (request, { userId }) => {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Expected a JSON round." }, { status: 400 });
  }
  const result = round.safeParse(await request.json().catch(() => null));
  if (!result.success) return NextResponse.json({ error: "Invalid practice round." }, { status: 400 });
  await connectDB();
  const data = await saveTrainingRound(userId, result.data);
  return NextResponse.json({ ...data, puzzles: sessionPuzzles(data) }, { headers });
});
