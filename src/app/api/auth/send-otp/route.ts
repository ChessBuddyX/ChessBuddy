import { NextResponse } from "next/server";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";
import { createAppError } from "@/backend/lib/errors/createAppError";
import { emailSchema } from "@/backend/lib/validations/auth-validation";
import { sendCode } from "@/backend/lib/auth/email";

export const POST = withErrorHandler(async request => {
  const input = emailSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) throw createAppError("Enter a valid email address.", 400);
  await sendCode(input.data.email);
  return NextResponse.json({ success: true });
});
