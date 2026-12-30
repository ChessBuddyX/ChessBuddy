import { NextResponse } from "next/server";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";
import { createAppError } from "@/backend/lib/errors/createAppError";
import User from "@/backend/models/User";
import { connectDB } from "@/backend/lib/mongodb";
import argon2 from "argon2";
import { setDevCookie } from "@/backend/lib/auth/devAccess";
import { clearAuthCookie } from "@/backend/lib/auth/authCookie";
import { resetSchema } from "@/backend/lib/validations/auth-validation";
import { digest } from "@/backend/lib/auth/email";

export const POST = withErrorHandler(async request => {
  const input = resetSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) throw createAppError(input.error.issues[0].message, 400);
  const invalid = () => createAppError("This link is invalid or expired. Request a new link.", 400);
  const resetHash = digest(input.data.token);
  await connectDB();
  const valid = () => ({ resetHash, resetExpiresAt: { $gt: new Date() } });
  if (!await User.exists(valid())) throw invalid();
  const passwordHash = await argon2.hash(input.data.password);
  const saved = await User.updateOne(valid(), {
    $set: { passwordHash, emailVerifiedAt: new Date() },
    $unset: { resetHash: 1, resetExpiresAt: 1, "devAccess.session": 1, "devAccess.challenge": 1, "developer.session": 1 },
    $inc: { sessionVersion: 1 },
  });
  if (!saved.modifiedCount) throw invalid();
  return clearAuthCookie(setDevCookie(NextResponse.json({ success: true }), ""));
});
