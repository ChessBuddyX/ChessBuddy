import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { getAccess } from "@/backend/lib/access";
import { validZone } from "@/types/access";

export const POST = withAuth(async (request, user) => {
  const zone = validZone(request.headers.get("X-Time-Zone"));
  return NextResponse.json(await getAccess(user, zone), { headers: { "Cache-Control": "private, no-store" } });
});
