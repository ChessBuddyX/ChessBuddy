import { NextResponse } from "next/server";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";
import { createAppError } from "@/backend/lib/errors/createAppError";
import User from "@/backend/models/User";
import { connectDB } from "@/backend/lib/mongodb";
import { emailSchema } from "@/backend/lib/validations/auth-validation";
import { codeHash, newEmailCode, sendEmail } from "@/backend/lib/auth/email";

export const POST = withErrorHandler(async request => {
  const input = emailSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) throw createAppError("Enter a valid email address.", 400);
  const { email } = input.data;
  await connectDB();
  const code = newEmailCode();
  const resetHash = codeHash("reset", email, code);
  const now = Date.now();
  // Only an existing account can reserve a send, including one without a password.
  const saved = await User.updateOne({ email, $or: [
    { resetRequestedAt: null }, { resetRequestedAt: { $lte: new Date(now - 60_000) } },
  ] }, { $set: {
    resetHash, resetAttemptsLeft: 5, resetExpiresAt: new Date(now + 600_000), resetRequestedAt: new Date(now),
  } });
  if (saved.matchedCount) {
    try {
      await sendEmail(email, "Your ChessBuddy password reset code",
        "Your password reset code is " + code + ". It expires in 10 minutes. Never share this code." +
        "\n\nIf you didn't request this, ignore this email.");
    } catch {
      console.error("ChessBuddy reset email delivery failed");
      await User.updateOne({ email, resetHash }, { $unset: { resetHash: 1, resetExpiresAt: 1, resetAttemptsLeft: 1 } });
    }
  }
  return NextResponse.json({ success: true });
});
