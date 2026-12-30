
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { connectDB } from "../mongodb";
import User from "@/backend/models/User";

function createAuthError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

export async function getAuthUser() {
  const token = (await cookies()).get("token")?.value;
  if (!token) {
    throw createAuthError("Authentication required", 401);
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  const { payload } = await jwtVerify(token, new TextEncoder().encode(secret)).catch(() => {
    throw createAuthError("Invalid or expired token", 401);
  });
  if (typeof payload.userId !== "string") {
    throw createAuthError("Invalid or expired token", 401);
  }
  await connectDB();
  const account = await User.findById(payload.userId).select("sessionVersion").lean();
  if (!account || (account.sessionVersion ?? 0) !== (payload.sessionVersion ?? 0)) {
    throw createAuthError("Session expired. Please log in again.", 401);
  }
  return { userId: payload.userId };
}
