import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { devCookie, devStatus, revokeDevSession, setDevCookie } from "@/backend/lib/auth/devAccess";
import { beginPasskey, finishPasskey, verifyOrigin } from "@/backend/lib/auth/devPasskey";
import { connectDB } from "@/backend/lib/mongodb";

const headers = { "Cache-Control": "private, no-store" };
const action = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("begin"), password: z.string().min(1).max(128), code: z.string().max(64).optional() }),
  z.strictObject({ action: z.literal("finish"), response: z.object({ id: z.string().min(1).max(2048) }).passthrough() }),
  z.strictObject({ action: z.literal("lock") }),
]);

export const GET = withAuth(async (_, { userId }) => {
  const status = await devStatus(userId);
  return NextResponse.json({ developer: !!status, expiresAt: status?.expiresAt ?? null }, { headers });
}, "owner");

export const POST = withAuth(async (request, { userId }) => {
  const origin = verifyOrigin(request);
  const token = request.cookies.get("token")?.value;
  if (!token || request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return NextResponse.json({ message: "Invalid request." }, { status: 400, headers });
  }
  const parsed = action.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Invalid request." }, { status: 400, headers });
  const input = parsed.data;
  if (input.action === "lock") {
    await revokeDevSession(userId, token, request.cookies.get(devCookie)?.value);
    return setDevCookie(NextResponse.json({ locked: true }, { headers }), "");
  }
  await connectDB();
  if (input.action === "begin") {
    const options = await beginPasskey({ userId, token }, origin, input.password, input.code);
    return NextResponse.json(options, { headers });
  }
  const grant = await finishPasskey({ userId, token }, origin, input.response);
  return setDevCookie(NextResponse.json({ registered: !grant }, { headers }), grant ?? "");
}, "owner");
