import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { audit, devFilter } from "@/backend/lib/auth/devAccess";
import { verifyOrigin } from "@/backend/lib/auth/devPasskey";
import { activeRole } from "@/backend/lib/developer/scope";
import User from "@/backend/models/User";
import { guestCookie } from "@/lib/guest";
import { simulationCookie } from "@/lib/developer";

export const GET = withAuth(async (request, { userId }) => {
  const filter = await devFilter(userId);
  const user = await User.findOne(filter).select("developer.session devAccess.session.expiresAt").lean();
  const role = activeRole(user?.developer, request.cookies.get(simulationCookie)?.value, filter["devAccess.session.hash"]);
  return NextResponse.json({ role, expires: user?.devAccess?.session?.expiresAt }, { headers: { "Cache-Control": "no-store" } });
}, "owner");

export const POST = withAuth(async (request, { userId }) => {
  verifyOrigin(request);
  const key = request.cookies.get(simulationCookie)?.value;
  if (key && request.cookies.has("token")) {
    const filter = await devFilter(userId).catch(() => null);
    if (filter) await User.updateOne({ ...filter, "developer.session.key": key }, {
      $unset: { "developer.session": 1 }, $push: audit("Exit simulation"),
    });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(guestCookie);
  response.cookies.delete(simulationCookie);
  return response;
}, "owner");
