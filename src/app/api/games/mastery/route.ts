import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { loadMastery } from "@/backend/lib/games/loadMastery";

export const GET = withAuth(async (_, user) => {
  await connectDB();
  return NextResponse.json(await loadMastery(user.userId), { headers: { "Cache-Control": "private, no-store" } });
});
