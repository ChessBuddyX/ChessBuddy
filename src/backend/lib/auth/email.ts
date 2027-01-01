import { createHmac, randomInt, createHash, randomUUID } from "node:crypto";
import { createAppError } from "../errors/createAppError";
import SignupChallenge from "@/backend/models/SignupChallenge";
import { connectDB } from "../mongodb";

const unavailable = () => createAppError("Email service unavailable. Please try again later.", 503);
export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function redis(...command: (string | number)[]) {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env;
  if (!url?.startsWith("https://") || !token) throw unavailable();
  try {
    const response = await fetch(url, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(5000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(command),
    });
    const data = await response.json();
    if (!response.ok || data.error || !("result" in data)) throw unavailable();
    return data.result as string | number | null;
  } catch {
    throw unavailable();
  }
}

export async function sendEmail(to: string, subject: string, text: string) {
  const { RESEND_API_KEY: key, RESEND_FROM: from } = process.env;
  if (!key || !from) throw unavailable();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text }),
  }).catch(() => { throw unavailable(); });
  if (!response.ok) throw unavailable();
}

export function newEmailCode() {
  return String(randomInt(100000, 1000000));
}

export function codeHash(purpose: "signup" | "reset", email: string, code: string) {
  if (!process.env.JWT_SECRET) throw unavailable();
  return createHmac("sha256", process.env.JWT_SECRET).update(purpose + ":" + email + ":" + code).digest("hex");
}

const codeKey = (nonce: string) => "chessbuddy:signup:" + nonce;

export async function sendCode(email: string) {
  await connectDB();
  const _id = digest(email);
  const nonce = randomUUID();
  const now = Date.now();
  try {
    await SignupChallenge.updateOne({ _id, resendAt: { $lte: new Date(now) } }, {
      $set: { nonce, resendAt: new Date(now + 60_000), expiresAt: new Date(now + 120_000), tries: 5 },
      $unset: { fallbackHash: 1 },
    }, { upsert: true });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw createAppError("Wait a minute before requesting another code.", 429);
    }
    throw error;
  }
  const code = newEmailCode();
  const hash = codeHash("signup", email, code);
  try {
    const stored = await redis("EVAL", `
      redis.call('HSET', KEYS[1], 'code', ARGV[1], 'tries', 5)
      return redis.call('EXPIRE', KEYS[1], 120)
    `, 1, codeKey(nonce), hash);
    if (stored !== 1) throw unavailable();
  } catch {
    console.warn("Signup Redis unavailable. Using short-lived MongoDB verification.");
    await SignupChallenge.updateOne({ _id, nonce }, { $set: { fallbackHash: hash } });
  }
  await sendEmail(email, "Verify your ChessBuddy email",
    "Your ChessBuddy verification code is " + code + ". It expires in 2 minutes. Never share this code.");
}

export async function consumeCode(email: string, code: string) {
  const invalid = () => createAppError("Incorrect or expired code. Try again or request a new code.", 400);
  const _id = digest(email);
  const challenge = await SignupChallenge.findOne({ _id, expiresAt: { $gt: new Date() } }).lean();
  if (!challenge) throw invalid();
  const { nonce } = challenge;
  const hash = codeHash("signup", email, code);
  if (challenge.fallbackHash) {
    const filter = { _id, nonce, expiresAt: { $gt: new Date() }, tries: { $gt: 0 } };
    // Reserve an attempt before comparing so simultaneous guesses share the same limit.
    const attempt = await SignupChallenge.findOneAndUpdate(filter, { $inc: { tries: -1 } }).lean();
    if (!attempt || attempt.fallbackHash !== hash) throw invalid();
    const consumed = await SignupChallenge.deleteOne({ _id, nonce, fallbackHash: hash });
    if (!consumed.deletedCount) throw invalid();
    return;
  }
  // Compare, decrement the guess budget and consume a match in one atomic operation.
  const match = await redis("EVAL", `
    local stored = redis.call('HGET', KEYS[1], 'code')
    if not stored then return 0 end
    if stored == ARGV[1] then return redis.call('DEL', KEYS[1]) end
    if redis.call('HINCRBY', KEYS[1], 'tries', -1) <= 0 then redis.call('DEL', KEYS[1]) end
    return 0
  `, 1, codeKey(nonce), hash);
  if (match !== 1) throw invalid();
  const consumed = await SignupChallenge.deleteOne({ _id, nonce, expiresAt: { $gt: new Date() } });
  if (!consumed.deletedCount) throw invalid();
}
