import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { connectDB } from "@/backend/lib/mongodb";
import { dashboard } from "@/backend/lib/training/dashboard";
export type { DashboardData } from "@/backend/lib/training/dashboard";

export const GET = withAuth(async (_request, user) => {
  await connectDB();
  return NextResponse.json(await dashboard(user.userId), { headers: { "Cache-Control": "private, no-store" } });
});
