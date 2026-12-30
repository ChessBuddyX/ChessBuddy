import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import User from "@/backend/models/User";
import Progress from "@/backend/models/UserPuzzleProgress";
import { scope } from "@/backend/lib/developer/scope";
import { pending, prune, setPending } from "@/backend/lib/developer/notices";
import { collectionOf, destinations, isAchievement } from "@/lib/rewards";
import { isDeveloper } from "@/types/user";

export const GET = withAuth(async (_, player) => {
  await connectDB();
  const { userId } = player;
  const { filter, target } = scope(player);
  const path = "developer." + target;
  const fields = ["notices", "revision", "readAll", "settings.overrides", "cleared.until"]
    .map(field => path + "." + field).join(" ");
  const [progress, user] = await Promise.all([
    Progress.findOne({ userId }).select("unreadLevels unreadRewards").lean(),
    User.findById(userId).select(player.simulation ? "botAwards" : "botAwards role " + fields).lean(),
  ]);
  const owner = player.simulation ? await User.findOne(filter).select("role " + fields).lean() : user;
  const workspace = owner && isDeveloper(owner.role) ? owner.developer?.[target] : undefined;
  const deliveries = [];
  const settings = [];
  const available = (id: string) => workspace?.settings.overrides?.[id] !== "Lock";
  const natural = progress?.unreadRewards?.filter(available);
  const now = Date.now();
  if (workspace) {
    // Expire read history on the normal navigation refresh, even when /dev is closed.
    const count = workspace.notices.length;
    const hadUndo = !!workspace.cleared;
    prune(workspace, now);
    if (count !== workspace.notices.length || (hadUndo && !workspace.cleared)) {
      await User.updateOne({ ...filter, [path + ".revision"]: workspace.revision }, {
        $set: { [path + ".notices"]: workspace.notices },
        ...(hadUndo && !workspace.cleared && { $unset: { [path + ".cleared"]: 1 } }),
      });
    }
  }
  let next: number | undefined;
  for (const notice of workspace?.notices ?? []) {
    const ids = pending(notice).filter(available);
    if (!ids.length) continue;
    if (notice.at > now) next = Math.min(next ?? notice.at, notice.at);
    else {
      const awards = ids.filter(isAchievement);
      const extras = ids.filter(id => !isAchievement(id));
      if (awards.length) deliveries.push({ id: notice.id, ids: awards });
      if (extras.length) settings.push({ id: notice.id, ids: extras });
    }
  }
  return NextResponse.json({
    levels: progress?.unreadLevels ?? [],
    bots: user?.botAwards ?? {},
    deliveries: deliveries.length ? deliveries : undefined,
    next, readAll: workspace?.readAll,
    settings: settings.length ? settings : undefined,
    natural: natural?.length ? natural : undefined,
  }, { headers: { "Cache-Control": "private, no-store" } });
});

const viewed = z.object({
  levels: z.array(z.number().int().positive()).max(100),
  bots: z.array(z.string().max(60).regex(/^[a-z]+-[a-z]+$/i)).max(50),
  collection: z.enum(Object.values(destinations)).default("Achievements"),
  natural: z.array(z.string().max(80)).max(100).default([]),
  deliveries: z.array(z.uuid()).max(200).default([]),
});

export const POST = withAuth(async (request, player) => {
  const input = viewed.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid achievements" }, { status: 400 });
  await connectDB();
  const { userId } = player;
  const { levels, bots, deliveries, collection, natural } = input.data;
  if ((collection !== "Achievements" && (levels.length || bots.length)) ||
    natural.some(id => collectionOf(id) !== collection)) return NextResponse.json({}, { status: 400 });
  const { filter, target } = scope(player);
  // Merge concurrent visits against the latest revision, including mixed deliveries.
  const path = "developer." + target;
  if (deliveries.length) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const owner = await User.findOne(filter).select(path + ".notices " + path + ".revision").lean();
      const workspace = owner?.developer?.[target];
      if (!workspace) break;
      const now = Date.now();
      let changed = false;
      for (const n of workspace.notices) {
        if (n.at > now || !deliveries.includes(n.id)) continue;
        const ids = pending(n);
        const remaining = ids.filter(id => collectionOf(id) !== collection);
        if (remaining.length === ids.length) continue;
        setPending(n, remaining, now);
        changed = true;
      }
      if (!changed) break;
      const result = await User.updateOne({ ...filter, [path + ".revision"]: workspace.revision }, {
        $set: { [path + ".notices"]: workspace.notices }, $inc: { [path + ".revision"]: 1 },
      });
      if (result.matchedCount) break;
      if (attempt === 3) return NextResponse.json({}, { status: 409 });
    }
  }
  await Promise.all([
    natural.length && Progress.updateOne({ userId }, { $pull: { unreadRewards: { $in: natural } } }),
    levels.length && Progress.updateOne({ userId }, { $pull: { unreadLevels: { $in: levels } } }),
    ...Array.from(new Set(bots), id => {
      const key = "botAwards." + id;
      return User.updateOne({ _id: userId, [key]: true }, { $set: { [key]: false } });
    }),
  ]);
  return new NextResponse(null, { status: 204 });
});
