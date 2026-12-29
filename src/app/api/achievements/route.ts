import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import User from "@/backend/models/User";
import Progress from "@/backend/models/UserPuzzleProgress";

export const GET = withAuth(async (_, { userId }) => {
  await connectDB();
  const [progress, user] = await Promise.all([
    Progress.findOne({ userId }).select("unreadLevels").lean(),
    User.findById(userId).select("botAwards").lean(),
  ]);
  return NextResponse.json({
    levels: progress?.unreadLevels ?? [],
    bots: user?.botAwards ?? {},
  }, { headers: { "Cache-Control": "private, no-store" } });
});

const viewed = z.object({
  levels: z.array(z.number().int().positive()).max(100),
  bots: z.array(z.string().max(60).regex(/^[a-z]+-[a-z]+$/i)).max(50),
});

export const POST = withAuth(async (request, { userId }) => {
  const input = viewed.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid achievements" }, { status: 400 });
  await connectDB();
  const { levels, bots } = input.data;
  // A reward earned during this visit may not have been rendered yet.
  // Acknowledge only the specific entries that were shown.
  await Promise.all([
    levels.length && Progress.updateOne({ userId }, { $pull: { unreadLevels: { $in: levels } } }),
    ...Array.from(new Set(bots), id => {
      const key = "botAwards." + id;
      return User.updateOne({ _id: userId, [key]: true }, { $set: { [key]: false } });
    }),
  ]);
  return new NextResponse(null, { status: 204 });
});
