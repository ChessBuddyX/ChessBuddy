import { Error as MongooseError, mongo, type ClientSession, type PipelineStage } from "mongoose";
import { z } from "zod";
import User from "@/backend/models/User";
import Game from "@/backend/models/Game";
import Progress from "@/backend/models/UserPuzzleProgress";
import {
  areas, csvHeader, csvRow, day, onlineWindow, pageSize, sorts, statuses,
  type Area, type Directory, type DirectoryAccount, type Filters,
} from "@/lib/userDirectory";
import { isDeveloper, userRoles, type DeveloperRole, type UserRole } from "@/types/user";
import type { PracticeQueueProgress } from "@/types/puzzle";
import { audit, devFilter } from "../auth/devAccess";
import { createAppError } from "../errors/createAppError";
import { housesSolved, LEVEL_SIZE } from "../training/personal";

const filters = z.strictObject({
  live: z.boolean(), query: z.string().trim().max(254), page: z.number().int().min(0).max(1_000_000),
  role: z.enum(["", ...userRoles]), status: z.enum(["", ...statuses, ...areas]), sort: z.enum(sorts),
});
export const directoryRequest = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("list"), filters }),
  z.strictObject({ action: z.literal("export"), filters }),
  z.strictObject({
    action: z.literal("role"), id: z.string().regex(/^[a-f0-9]{24}$/),
    expected: z.enum(userRoles), role: z.enum(userRoles),
  }),
]);

type Grant = Awaited<ReturnType<typeof devFilter>>;
type Row = Omit<DirectoryAccount, "levels"> & { queue?: PracticeQueueProgress };
type Stage = PipelineStage.FacetPipelineStage;
const denied = () => createAppError("Verify developer access again.", 403);
const current = (grant: Grant, role: DeveloperRole) => ({
  ...grant, role, "devAccess.session.expiresAt": { $gt: new Date() },
});

// Restrict the source before any count, search, pagination or join. Aggregations
// bypass schema select defaults, so explicitly project only directory fields.
function source(viewer: DeveloperRole, now: number): Stage[] {
  const roles = userRoles.filter(role => viewer === "admin" || role !== "admin");
  return [
    { $match: { role: { $in: [...roles, null] } } },
    { $project: {
      id: { $toString: "$_id" }, username: 1, role: { $ifNull: ["$role", "user"] },
      ...(viewer === "admin" && { email: 1 }),
      joined: { $toLong: { $ifNull: ["$createdAt", { $toDate: "$_id" }] } },
      seen: { $toLong: "$presence.seen" },
      area: { $cond: [
        { $gte: ["$presence.seen", new Date(now - onlineWindow)] }, "$presence.area", "Offline",
      ] },
    } },
  ];
}

function match(input: Filters, viewer: DeveloperRole, now: number): Stage {
  const { status, live, role, query } = input;
  const fields = viewer === "admin" ? ["username", "id", "email"] : ["username", "id"];
  const term = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const match: Record<string, unknown> = {};
  if (query) match.$or = fields.map(field => ({ [field]: term }));
  if (role) match.role = role;
  if (live || status === "Online") match.area = { $ne: "Offline" };
  if (status === "Active in 24h") match.seen = { $gte: now - day };
  else if (status === "New in 7 days") match.joined = { $gte: now - 7 * day };
  else if (status && status !== "Online") match.area = status;
  return { $match: match };
}

const progress: Stage[] = [
  { $lookup: {
    from: Progress.collection.name, localField: "_id", foreignField: "userId", as: "progress",
    pipeline: [{ $project: {
      puzzleRating: 1, totalSolved: 1, "practiceQueue.rated": 1,
      "practiceQueue.batchNumber": 1, "practiceQueue.completedPuzzleIds": 1,
    } }],
  } },
  { $set: {
    rating: { $ifNull: [{ $first: "$progress.puzzleRating" }, 300] },
    solved: { $ifNull: [{ $first: "$progress.totalSolved" }, 0] },
    queue: { $first: "$progress.practiceQueue" },
  } },
  { $unset: "progress" },
];

function rows(input: Filters, exporting = false): Stage[] {
  const rating = input.sort === "Highest rating";
  const order: Record<string, 1 | -1> = rating ? { rating: -1 }
    : input.sort === "Username A–Z" ? { username: 1 } : input.sort === "Newest first" ? { joined: -1 } : {};
  const pagination: Stage[] = exporting ? [] : [{ $skip: input.page * pageSize }, { $limit: pageSize }];
  return [
    ...(rating ? progress : []),
    { $sort: { ...order, _id: -1 } },
    ...pagination,
    ...(!rating ? progress : []),
    { $lookup: {
      from: Game.collection.name, localField: "_id", foreignField: "userId", as: "games",
      pipeline: [{ $count: "count" }],
    } },
    { $set: { games: { $ifNull: [{ $first: "$games.count" }, 0] } } },
    { $unset: "_id" },
  ];
}

function account({ queue, ...row }: Row): DirectoryAccount {
  return { ...row, levels: Math.floor(housesSolved(queue) / LEVEL_SIZE) };
}

type Summary = {
  totals: { total: number; recent: number; joined: number }[];
  activity: { _id: Area; count: number }[];
  count: { value: number }[];
  rows: Row[];
};

export async function listUsers(grant: Grant, input: Filters): Promise<Directory> {
  const viewer = (await User.findOne(grant).select("role").lean())?.role;
  if (!isDeveloper(viewer)) throw denied();
  const now = Date.now();
  const search = match(input, viewer, now);
  const [page] = await User.aggregate<Summary>([
    ...source(viewer, now),
    { $facet: {
      totals: [{ $group: {
        _id: null, total: { $sum: 1 },
        recent: { $sum: { $cond: [{ $gte: ["$seen", now - day] }, 1, 0] } },
        joined: { $sum: { $cond: [{ $gte: ["$joined", now - 7 * day] }, 1, 0] } },
      } }],
      activity: [{ $match: { area: { $ne: "Offline" } } }, { $group: { _id: "$area", count: { $sum: 1 } } }],
      count: [search, { $count: "value" }],
      rows: [search, ...rows(input)],
    } },
  ]);
  if (!await User.exists(current(grant, viewer))) throw denied();
  const totals = page.totals[0];
  return {
    viewer, owner: grant._id, now,
    total: totals?.total ?? 0, recent: totals?.recent ?? 0, joined: totals?.joined ?? 0,
    online: page.activity.reduce((sum, a) => sum + a.count, 0),
    byArea: Object.fromEntries(page.activity.map(a => [a._id, a.count])),
    count: page.count[0]?.value ?? 0, rows: page.rows.map(account),
  };
}

export async function exportUsers(grant: Grant, input: Filters) {
  const authorized = await User.updateOne(current(grant, "admin"), { $push: audit("Export user directory") });
  if (!authorized.matchedCount) throw createAppError("Admin access required.", 403);
  const now = Date.now();
  const cursor = User.aggregate<Row>([
    ...source("admin", now), match(input, "admin", now), ...rows(input, true),
  ]).allowDiskUse(true).cursor({ batchSize: 100 });
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(encoder.encode(csvHeader + "\r\n")); },
    async pull(controller) {
      try {
        const batch = [];
        for (let i = 0; i < 100; i++) {
          const row = await cursor.next();
          if (!row) break;
          batch.push(csvRow(account(row)));
        }
        if (!await User.exists(current(grant, "admin"))) throw denied();
        if (batch.length) controller.enqueue(encoder.encode(batch.join("\r\n") + "\r\n"));
        if (batch.length < 100) {
          await cursor.close();
          controller.close();
        }
      } catch (error) {
        await cursor.close();
        controller.error(error);
      }
    },
    async cancel() { await cursor.close(); },
  });
}

function hasTransactionLabel(error: unknown) {
  return error instanceof mongo.MongoError && (error.hasErrorLabel("UnknownTransactionCommitResult") ||
    error.hasErrorLabel("TransientTransactionError"));
}

export function isDirectoryUnavailable(error: unknown): error is Error {
  return error instanceof mongo.MongoNetworkError || error instanceof mongo.MongoServerSelectionError ||
    error instanceof MongooseError.MongooseServerSelectionError || hasTransactionLabel(error);
}

export async function changeUserRole(grant: Grant, id: string, expected: UserRole, role: UserRole) {
  if (id === grant._id.toLowerCase() || expected === role) throw createAppError("Invalid role change.", 400);
  // Writing both documents in one transaction also serializes concurrent attempts
  // by two admins to demote each other. A stale role or grant aborts the audit too.
  let readyToCommit = false;
  const write = async (session: ClientSession) => {
    readyToCommit = false;
    const authorized = await User.updateOne(current(grant, "admin"), {
      $push: audit("Change role · " + id + " · " + expected + " → " + role),
    }, { session });
    if (!authorized.matchedCount) throw createAppError("Admin access required.", 403);
    const changed = await User.updateOne({
      _id: id, role: expected === "user" ? { $in: ["user", null] } : expected,
    }, {
      $set: { role },
      $unset: {
        "devAccess.session": 1, "devAccess.challenge": 1, "devAccess.enrollment": 1, "developer.session": 1,
        ...((!isDeveloper(role) || !isDeveloper(expected)) && { "devAccess.credential": 1, "devAccess.credentials": 1 }),
      },
    }, { session, runValidators: true });
    if (!changed.matchedCount) throw createAppError("The account changed. Refresh and try again.", 409);
    readyToCommit = true;
  };

  // The driver retries labelled transaction errors. A dropped connection can
  // also surface without a label. Never replay a possibly committed change.
  try {
    await User.db.transaction(write);
  } catch (error) {
    if (readyToCommit || !(error instanceof mongo.MongoNetworkError) || hasTransactionLabel(error)) throw error;
    await User.db.transaction(write);
  }
}
