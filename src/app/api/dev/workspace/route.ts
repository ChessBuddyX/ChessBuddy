import Progress from "@/backend/models/UserPuzzleProgress";
import { prune } from "@/backend/lib/developer/notices";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { audit, devFilter } from "@/backend/lib/auth/devAccess";
import { verifyOrigin } from "@/backend/lib/auth/devPasskey";
import { change, describe, effective, emptyWorkspace, requestSchema } from "@/backend/lib/developer/actions";
import { naturalAccount } from "@/backend/lib/developer/account";
import { activeRole } from "@/backend/lib/developer/scope";
import { createAppError } from "@/backend/lib/errors/createAppError";
import User from "@/backend/models/User";
import { guestCookie } from "@/lib/guest";
import { simulationCookie, type Target, type View } from "@/lib/developer";

const headers = { "Cache-Control": "private, no-store" };
async function load(request: NextRequest, userId: string, target: Target) {
  const filter = await devFilter(userId);
  const owner = await User.findOne(filter).select("username developer").lean();
  if (!owner) throw createAppError("Verify developer access again.", 403);
  const key = request.cookies.get(simulationCookie)?.value;
  const grant = filter["devAccess.session.hash"];
  const simulating = activeRole(owner.developer, key, grant);
  if (key && (!simulating || target !== "simulation")) throw createAppError("Exit simulation first.", 403);
  const current = owner.developer?.[target] ?? emptyWorkspace();
  const previousLength = current.notices.length;
  const hadUndo = !!current.cleared;
  prune(current, Date.now());
  if (previousLength !== current.notices.length || (hadUndo && !current.cleared)) {
    const path = "developer." + target;
    await User.updateOne({ ...filter, [path + ".revision"]: current.revision }, { $set: { [path]: current } });
  }
  const id = target === "real" ? userId : owner.developer?.simulationId;
  const { natural, earnedAt } = await naturalAccount(id);
  if (target === "simulation") natural.role = simulating ?? "User";
  const view: View = {
    ...current, username: target === "real" ? owner.username : "Practice player",
    earnedAt, natural, account: effective(natural, current.settings), target, simulating,
  };
  return { current, view, id, grant };
}

export const GET = withAuth(async (request, { userId }) => {
  const target = request.nextUrl.searchParams.get("target") === "simulation" ? "simulation" : "real";
  const { view } = await load(request, userId, target);
  return NextResponse.json(view, { headers });
}, "owner");

export const POST = withAuth(async (request, { userId }) => {
  verifyOrigin(request);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") throw createAppError("JSON required.", 400);
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw createAppError("Invalid developer action.", 400);
  const { target, revision, command } = parsed.data;
  if (command.action === "start" && target !== "simulation") throw createAppError("Select the simulation workspace.", 400);
  const { current, view, id, grant } = await load(request, userId, target);
  const stale = () => createAppError("Account changed. Refresh to review the latest state.", 409);
  if (current.revision !== revision) throw stale();
  // Snapshot only the natural awards present at the start of a bulk read.
  const natural = id && command.action === "notice" && command.operation === "read" && !command.id
    ? await Promise.all([
      User.findById(id).select("botAwards").lean(),
      Progress.findOne({ userId: id }).select("unreadLevels unreadRewards").lean(),
    ]) : undefined;
  const next = change(current, view.natural, command);
  const path = "developer." + target;
  const session = command.action === "start" ? { role: command.role, key: randomUUID(), grant } : null;
  const result = await User.updateOne({
    ...await devFilter(userId), [path + ".revision"]: revision || { $exists: false },
  }, {
    $set: { [path]: next, ...(session && { "developer.session": session, "developer.simulationId": id ?? new Types.ObjectId().toHexString() }) },
    $push: audit(target + " · " + describe(command)),
  });
  if (!result.matchedCount) throw stale();
  if (natural) {
    // Keep bot award keys so retrying a saved game cannot reissue an award.
    const [player, progress] = natural;
    const keys = Object.keys(player?.botAwards ?? {}).filter(key => player?.botAwards?.[key]);
    await Promise.all([
      progress && Progress.updateOne({ userId: id }, { $pull: {
        unreadLevels: { $in: progress.unreadLevels ?? [] }, unreadRewards: { $in: progress.unreadRewards ?? [] },
      } }),
      keys.length && User.updateOne({ _id: id }, { $set: Object.fromEntries(keys.map(key => ["botAwards." + key, false])) }),
    ]);
  }
  const response = NextResponse.json({ ...view, ...next, account: effective(view.natural, next.settings) }, { headers });
  // This marker also namespaces browser preferences. It grants no authority.
  if (session?.role === "Guest") response.cookies.set(guestCookie, "1", { path: "/", sameSite: "lax" });
  else if (session) response.cookies.delete(guestCookie);
  if (session) response.cookies.set(simulationCookie, session.key, {
    path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production",
  });
  return response;
}, "owner");
