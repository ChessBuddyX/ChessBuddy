import { NextResponse } from "next/server";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";
import { createAppError } from "@/backend/lib/errors/createAppError";
import User from "@/backend/models/User";
import { connectDB } from "@/backend/lib/mongodb";
import argon2 from "argon2";
import { setDevCookie } from "@/backend/lib/auth/devAccess";
import { clearAuthCookie } from "@/backend/lib/auth/authCookie";
import { resetSchema } from "@/backend/lib/validations/auth-validation";
import { codeHash } from "@/backend/lib/auth/email";

export const POST = withErrorHandler(async request => {
  const input = resetSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) throw createAppError(input.error.issues[0].message, 400);
  const invalid = () => createAppError("Incorrect or expired code. Try again or request a new code.", 400);
  const { email, otp, password } = input.data;
  const resetHash = codeHash("reset", email, otp);
  await connectDB();
  // Reserve a try before checking the code so concurrent guesses share the limit.
  const attempt = await User.findOneAndUpdate(
    { email, resetExpiresAt: { $gt: new Date() }, resetAttemptsLeft: { $gt: 0 } },
    { $inc: { resetAttemptsLeft: -1 } },
  ).select("resetHash resetRequestedAt").lean();
  if (attempt?.resetHash !== resetHash) throw invalid();
  const passwordHash = await argon2.hash(password);
  // A resend or another successful submission invalidates this attempt.
  const saved = await User.updateOne({
    _id: attempt._id, email, resetHash, resetRequestedAt: attempt.resetRequestedAt, resetExpiresAt: { $gt: new Date() },
  }, {
    $set: { passwordHash, emailVerifiedAt: new Date() },
    $unset: { resetHash: 1, resetExpiresAt: 1, resetAttemptsLeft: 1,
      "devAccess.session": 1, "devAccess.challenge": 1, "developer.session": 1 },
    $inc: { sessionVersion: 1 },
  });
  if (!saved.modifiedCount) throw invalid();
  return clearAuthCookie(setDevCookie(NextResponse.json({ success: true }), ""));
});
