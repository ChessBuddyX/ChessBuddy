import { isAchievement } from "@/lib/rewards";
import { pending, prune } from "@/backend/lib/developer/notices";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { scope } from "@/backend/lib/developer/scope";
import { connectDB } from "@/backend/lib/mongodb";
import User from "@/backend/models/User";

const headers = { "Cache-Control": "private, no-store" };

export const GET = withAuth(async (_, user) => {
  await connectDB();
  const { filter, target } = scope(user);
  const owner = await User.findOne(filter).select("developer." + target + ".notices").lean();
  const workspace = owner?.developer?.[target];
  const now = Date.now();
  if (workspace) prune(workspace, now);
  const notices = (workspace?.notices ?? []).filter(n => n.ids.some(isAchievement))
    .map(n => ({ ...n, ids: n.ids.filter(isAchievement), pending: pending(n).filter(isAchievement),
      unread: pending(n).some(isAchievement) }));
  return NextResponse.json({
    notices: notices.filter(n => n.at <= now).sort((a,b) => b.at - a.at),
    next: notices.filter(n => n.at > now).sort((a,b) => a.at - b.at)[0]?.at,
    enabled: !!owner,
  }, { headers });
});

// A player can only acknowledge a delivered notice. Sending, clearing and
// marking unread go through the separately verified developer endpoint.
export const POST = withAuth(async (request, user) => {
  const data = z.strictObject({ id: z.uuid() }).safeParse(await request.json().catch(() => null));
  if (!data.success || request.headers.get("content-type") !== "application/json" ||
      request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({}, { status: 400 });
  await connectDB();
  const { target, filter } = scope(user);
  const path = "developer." + target + ".notices";
  const result = await User.updateOne({
    ...filter, [path]: { $elemMatch: { id: data.data.id, at: { $lte: Date.now() } } },
  }, { $set: { [path + ".$.seen"]: true },
    $inc: { ["developer." + target + ".revision"]: 1 } });
  return NextResponse.json({ ok: !!result.matchedCount }, { headers });
});
