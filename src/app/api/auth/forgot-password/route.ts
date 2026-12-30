import { NextResponse } from "next/server";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";
import { createAppError } from "@/backend/lib/errors/createAppError";
import User from "@/backend/models/User";
import { connectDB } from "@/backend/lib/mongodb";
import { randomBytes } from "node:crypto";
import { emailSchema } from "@/backend/lib/validations/auth-validation";
import { digest, sendEmail } from "@/backend/lib/auth/email";

function resetOrigin() {
  const configured = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined);
  if (configured?.startsWith("https://")) return new URL(configured).origin;
  if (process.env.NODE_ENV !== "production") return "http://localhost:" + (process.env.PORT || "3000");
  throw createAppError("Password recovery is unavailable. Please try again later.", 503);
}

export const POST = withErrorHandler(async request => {
  const input = emailSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) throw createAppError("Enter a valid email address.", 400);
  const { email } = input.data;
  const origin = resetOrigin();
  const result = NextResponse.json({ success: true });
  await connectDB();
  const token = randomBytes(32).toString("hex");
  const resetHash = digest(token);
  const now = Date.now();
  const saved = await User.updateOne({ email, $or: [
    { resetRequestedAt: null }, { resetRequestedAt: { $lte: new Date(now - 60_000) } },
  ] }, { $set: {
    resetHash, resetExpiresAt: new Date(now + 600_000), resetRequestedAt: new Date(now),
  } });
  if (saved.matchedCount) {
    try {
      await sendEmail(email, "Reset your ChessBuddy password",
        "Open this link within 10 minutes to choose a new password:\n" + origin +
        "/reset-password#token=" + token + "\n\nIf you didn't request this, ignore this email.");
    } catch {
      console.error("ChessBuddy reset email delivery failed");
      await User.updateOne({ email, resetHash }, { $unset: { resetHash: 1, resetExpiresAt: 1 } });
    }
  }
  return result;
});
