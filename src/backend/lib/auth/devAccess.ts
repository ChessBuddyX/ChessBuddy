import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import User from "@/backend/models/User";
import { developerRoles } from "@/types/user";
import { connectDB } from "../mongodb";
import { createAppError } from "../errors/createAppError";

export const devCookie = process.env.NODE_ENV === "production" ? "__Host-chessbuddy-dev" : "chessbuddy-dev";
export const sessionSeconds = 15 * 60;

export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function audit(action: string) {
  return { "devAccess.events": { $each: [{ at: new Date(), action }], $slice: -100 } };
}

export function setDevCookie(response: NextResponse, value: string) {
  response.cookies.set(devCookie, value, {
    path: "/", sameSite: "strict", httpOnly: true, secure: process.env.NODE_ENV === "production",
    maxAge: value ? sessionSeconds : 0,
  });
  if (!value) response.cookies.delete("cb-simulation");
  return response;
}

// Tie each grant to one specific login, even if a second browser signs in as the same developer.
export function grantHash(token: string, grant: string) {
  return digest(token + ":" + grant);
}

export function developerIdentity(userId: string) {
  return { _id: userId, role: { $in: [...developerRoles] } };
}

export async function devStatus(userId: string) {
  const jar = await cookies();
  const token = jar.get("token")?.value;
  const grant = jar.get(devCookie)?.value;
  await connectDB();
  const user = await User.findOne(developerIdentity(userId))
    .select("username devAccess.credential.id devAccess.session").lean();
  if (!user) return null;
  const session = user.devAccess?.session;
  const registered = !!user.devAccess?.credential?.id;
  const active = registered && token && grant && session && session.expiresAt > new Date()
    && grantHash(token, grant) === session.hash;
  return { username: user.username, registered, expiresAt: active ? session.expiresAt.getTime() : null };
}

// Use this filter on the actual protected database operation, including writes.
export async function devFilter(userId: string) {
  const jar = await cookies();
  const token = jar.get("token")?.value;
  const grant = jar.get(devCookie)?.value;
  if (!token || !grant) throw createAppError("Verify developer access again.", 403);
  await connectDB();
  return {
    ...developerIdentity(userId), "devAccess.credential.id": { $exists: true },
    "devAccess.session.hash": grantHash(token, grant),
    "devAccess.session.expiresAt": { $gt: new Date() },
  };
}

export async function revokeDevSession(userId: string, token?: string, grant?: string) {
  if (!token || !grant) return;
  await connectDB();
  await User.updateOne({ _id: userId, "devAccess.session.hash": grantHash(token, grant) }, {
    $unset: { "devAccess.session": 1, "devAccess.challenge": 1 },
    $push: audit("locked"),
  });
}
