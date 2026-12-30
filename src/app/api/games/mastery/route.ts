import { masteryView } from "@/backend/lib/developer/account";
import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { loadMastery } from "@/backend/lib/games/loadMastery";

export const GET = withAuth(async (_, user) => {
  await connectDB();
  return NextResponse.json(masteryView(await loadMastery(user.userId), user.settings), { headers: { "Cache-Control": "private, no-store" } });
}, "preferences");
