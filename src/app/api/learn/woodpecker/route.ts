import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { library, savedLibraryEntry, practice, practiceById, starter } from "@/backend/lib/puzzles/woodpecker";
import { repetitionsOf } from "@/backend/lib/training/repetition";
import Puzzle from "@/backend/models/Puzzle";
import Progress from "@/backend/models/UserPuzzleProgress";
import WoodpeckerSet, { type StoredSet } from "@/backend/models/WoodpeckerSet";
import {
  browse, maxSetSize, scoreAttempt, type Source, type TrainingPuzzle, type TrainingSet,
} from "@/lib/woodpecker";

const headers = { "Cache-Control": "private, no-store" };
const fields = "key name puzzleIds puzzles results -_id";
const key = z.uuid();
const source = z.enum(["library", "mistake", "practice"]);
const filters = z.object({
  source: source.default("library"),
  band: z.enum(["", "beginner", "intermediate", "advanced", "expert"]).default(""),
  theme: z.string().max(100).default(""),
  page: z.coerce.number().int().min(0).max(10000).default(0),
  seed: z.coerce.number().int().min(0).max(4294967295).default(0),
});
const change = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("create"), key, sourceKey: key.optional(), source: source.default("library"),
    name: z.string().trim().min(1).max(60), ids: z.array(z.string().max(48)).min(1).max(maxSetSize),
  }),
  z.strictObject({
    action: z.literal("solve"), key, offset: z.int().nonnegative(),
    turns: z.array(z.string().regex(/^(hint|[a-h][1-8][a-h][1-8][qrbn]?)$/)).min(1).max(512),
    ms: z.int().nonnegative().max(86_400_000),
  }),
  z.strictObject({ action: z.literal("remove"), keys: z.array(key).min(1) }),
]).or(
  // Accept single-set requests from tabs opened before bulk selection.
  z.strictObject({ action: z.literal("remove"), key }).transform(({ action, key }) => ({ action, keys: [key] })),
);

async function mistakes(userId: string, ids?: string[]) {
  const personal = await Puzzle.find({
    userId, source: "mistake", verified: true,
    ...(ids ? { _id: { $in: ids } } : { isActive: true }),
  }).sort({ createdAt: -1 }).limit(maxSetSize).select("initialFen fen lastMove solutionMoves themes rating").lean();
  return personal.map((p): TrainingPuzzle => ({
    id: String(p._id), source: "mistake", rating: p.rating, themes: p.themes,
    initialFen: p.initialFen ?? undefined, fen: p.fen,
    lastMove: p.lastMove?.from && p.lastMove.to ? p.lastMove : null, solution: p.solutionMoves,
  }));
}

async function pool(userId: string, kind: Source) {
  if (kind === "library") return library;
  if (kind === "mistake") {
    return (await mistakes(userId)).map(p => ({ id: p.id, rating: p.rating!, themes: p.themes, resolve: () => p }));
  }
  // Only an explicit Practice selection may re-use Village puzzles. Resolve
  // review queue database IDs to the public puzzle IDs in the local snapshot.
  const progress = await Progress.findOne({ userId }).select("repetitions").lean();
  const ids = progress ? [...repetitionsOf(progress).keys()] : [];
  if (!ids.length) return [];
  const missed = await Puzzle.find({
    _id: { $in: ids }, source: "library", isActive: true,
  }).select("externalId").lean();
  const eligible = new Set(missed.map(p => p.externalId));
  return practice.filter(row => eligible.has(row.id));
}

function idsOf(set: StoredSet) {
  return set.puzzles?.length ? set.puzzles.map(puzzle => puzzle.id) : set.puzzleIds ?? [];
}

async function resolveSet(row: StoredSet, userId: string): Promise<TrainingSet | undefined> {
  const { key, name, results } = row;
  const ids = idsOf(row);
  const privateIds = ids.filter(id => /^[a-f0-9]{24}$/.test(id));
  const personal = privateIds.length ? await mistakes(userId, privateIds) : [];
  const records = new Map(personal.map(p => [p.id, p]));
  const puzzles: TrainingPuzzle[] = [];
  for (const [index, id] of ids.entries()) {
    const puzzle = savedLibraryEntry(id)?.resolve() ?? practiceById.get(id)?.resolve() ?? records.get(id);
    // Old sets stored a snapshot without the board before the opening move.
    const snapshot = row.puzzles?.[index];
    if (snapshot) {
      puzzles.push(!snapshot.initialFen && puzzle?.fen === snapshot.fen && puzzle.initialFen
        ? { ...snapshot, initialFen: puzzle.initialFen } : snapshot);
    } else if (puzzle) puzzles.push(puzzle);
    else return;
  }
  if (puzzles.length) return { key, name, results, puzzles };
}

const error = (message: string, status = 400) => NextResponse.json({ message }, { status, headers });

export const GET = withAuth(async (request, { userId }) => {
  const params = request.nextUrl.searchParams;
  await connectDB();
  if (params.get("view") === "browse") {
    const input = filters.safeParse(Object.fromEntries(params));
    if (!input.success) return error("Invalid filters.");
    const entries = await pool(userId, input.data.source);
    return NextResponse.json(browse(entries, input.data, item => item.resolve().fen), { headers });
  }

  const rows = await WoodpeckerSet.find({ userId }).sort({ updatedAt: -1 })
    .select("key name puzzleIds puzzles.id results.ms -_id").lean();
  const sets = rows.map(row => ({
    key: row.key, name: row.name, size: idsOf(row).length, solved: row.results.length,
  }));
  const selected = sets.find(item => item.key === params.get("set")) ?? sets[0];
  const row = selected && await WoodpeckerSet.findOne({ userId, key: selected.key }).select(fields).lean();
  const active = row ? await resolveSet(row, userId) : undefined;
  return NextResponse.json({
    sets, active, unavailable: !active ? selected?.key : undefined, starter, librarySize: library.length,
  }, { headers });
});

export const POST = withAuth(async (request, { userId }) => {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return error("Expected a JSON request.");
  }
  const input = change.safeParse(await request.json().catch(() => null));
  if (!input.success) return error("Invalid training request.");
  await connectDB();
  const action = input.data;
  if (action.action === "remove") {
    await WoodpeckerSet.deleteMany({ userId, key: { $in: action.keys } });
    return NextResponse.json({ removed: true }, { headers });
  }
  const owner = { userId, key: action.key };
  if (action.action === "create") {
    const { ids, name } = action;
    const original = action.sourceKey && await WoodpeckerSet.findOne({ userId, key: action.sourceKey })
      .select("puzzleIds puzzles.id").lean();
    const allowed = new Set(action.sourceKey
      ? original ? idsOf(original) : []
      : (await pool(userId, action.source)).map(item => item.id));
    if (new Set(ids).size !== ids.length || ids.some(id => !allowed.has(id))) {
      return error("Some of those puzzles are unavailable. Refresh the collection and try again.", 422);
    }
    const saved = await WoodpeckerSet.findOneAndUpdate(owner, { $setOnInsert: { name, puzzleIds: ids } },
      { upsert: true, returnDocument: "after" }).select(fields).lean();
    const set = saved && await resolveSet(saved, userId);
    if (!set) return error("Some puzzles are no longer available.", 409);
    return NextResponse.json({ set }, { headers });
  }

  const row = await WoodpeckerSet.findOne(owner).select(fields).lean();
  if (!row) return error("This set is no longer available.", 404);
  // Reconcile a retry without transmitting all the positions again.
  if (action.offset < row.results.length) return NextResponse.json({ results: row.results }, { headers });
  const set = await resolveSet(row, userId);
  const score = set && scoreAttempt(set, action);
  if (!score) return error("The submitted line does not complete this puzzle.", 422);
  const updated = await WoodpeckerSet.findOneAndUpdate(
    { ...owner, results: { $size: action.offset } },
    { $push: { results: score } }, { returnDocument: "after" },
  ).select("_id").lean();
  if (!updated) return error("This set changed in another tab. Retry to load your progress.", 409);
  return NextResponse.json({ score }, { headers });
});
