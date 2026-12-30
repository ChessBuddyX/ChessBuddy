import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { devFilter } from "@/backend/lib/auth/devAccess";
import User from "@/backend/models/User";

export const GET = withAuth(async (_, { userId }) => {
  const owner = await User.findOne(await devFilter(userId)).select("devAccess.events").lean();
  const headers = { "Cache-Control": "private, no-store" };
  if (!owner) return NextResponse.json({ message: "Developer access required." }, { status: 403, headers });
  return NextResponse.json({ events: (owner.devAccess?.events ?? []).slice(-20).reverse() }, { headers });
}, "owner");
