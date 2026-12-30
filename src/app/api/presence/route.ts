import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import User from "@/backend/models/User";
import { guestCookie } from "@/lib/guest";
import { simulationCookie } from "@/lib/developer";
import { areas, heartbeat } from "@/lib/userDirectory";

const input = z.strictObject({ area: z.enum(areas) });

export const POST = withAuth(async (request, { userId }) => {
  const site = request.headers.get("sec-fetch-site");
  if (request.cookies.has(guestCookie) || request.cookies.has(simulationCookie) || (site && site !== "same-origin")) {
    return new NextResponse(null, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return new NextResponse(null, { status: 415 });
  }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const { area } = parsed.data;
  const seen = new Date();
  await connectDB();
  // Only retain the most recent section. Ignore delayed pings and redundant updates from other tabs.
  await User.updateOne({
    _id: userId,
    $or: [
      { "presence.seen": { $exists: false } },
      { "presence.seen": { $lt: new Date(seen.getTime() - heartbeat / 2) } },
      { "presence.seen": { $lt: seen }, "presence.area": { $ne: area } },
    ],
  }, { $set: { presence: { area, seen } } }, { timestamps: false });
  return new NextResponse(null, { status: 204 });
}, "owner");
