import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import User from "@/backend/models/User";
import { createAppError } from "../errors/createAppError";
import { audit, developerIdentity, digest, grantHash, sessionSeconds } from "./devAccess";

const verificationFailed = () => createAppError("Verification failed. Please start again.", 403);
const challengeMs = 120_000;

export function verifyOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const configured = process.env.DEV_CONSOLE_ORIGIN;
  const local = process.env.NODE_ENV !== "production" && origin === "http://localhost:" + (process.env.PORT || "3000");
  if (!origin || (configured ? origin !== configured : !local) ||
      (!local && !origin.startsWith("https://")) || request.headers.get("sec-fetch-site") === "cross-site") {
    throw createAppError("Use the configured developer console origin.", 403);
  }
  return { expectedOrigin: origin, expectedRPID: new URL(origin).hostname };
}

type Origin = ReturnType<typeof verifyOrigin>;
type Identity = { userId: string; token: string };

// Count before expensive password verification, across all app instances and logins.
async function reserveAttempt(userId: string, now: Date) {
  const owner = developerIdentity(userId);
  const reset = await User.updateOne({
    ...owner, $or: [{ "devAccess.attempts.until": { $exists: false } }, { "devAccess.attempts.until": { $lte: now } }],
  }, { $set: { "devAccess.attempts": { count: 1, until: new Date(now.getTime() + 5 * 60_000) } } });
  if (reset.matchedCount) return;
  const result = await User.updateOne({
    ...owner, "devAccess.attempts.until": { $gt: now }, "devAccess.attempts.count": { $lt: 5 },
  }, { $inc: { "devAccess.attempts.count": 1 } });
  if (!result.matchedCount) throw createAppError("Too many attempts. Try again in five minutes.", 429);
}

export async function beginPasskey(
  { userId, token }: Identity, origin: Origin, password: string, code?: string,
) {
  const owner = developerIdentity(userId);
  const user = await User.findOne(owner).select("username passwordHash devAccess.credential.id").lean();
  if (!user) throw verificationFailed();
  const now = new Date();
  await reserveAttempt(userId, now);
  if (!user.passwordHash || !await argon2.verify(user.passwordHash, password)) {
    await User.updateOne(owner, { $push: audit("password-denied") });
    throw verificationFailed();
  }

  const id = user.devAccess?.credential?.id;
  const scope = { rpID: origin.expectedRPID, timeout: challengeMs };
  const options = id
    ? await generateAuthenticationOptions({ ...scope, allowCredentials: [{ id }], userVerification: "required" })
    : await generateRegistrationOptions({
        ...scope, rpName: "ChessBuddy Developer Console", userName: user.username,
        authenticatorSelection: { userVerification: "required", residentKey: "preferred" },
      });
  const filter = id ? { "devAccess.credential.id": id } : {
    "devAccess.credential.id": { $exists: false }, "devAccess.enrollment.hash": digest(code ?? ""),
    "devAccess.enrollment.expiresAt": { $gt: now },
  };
  const result = await User.updateOne({ ...owner, ...filter, passwordHash: user.passwordHash }, {
    $set: { "devAccess.challenge": {
      binding: digest(token), value: options.challenge, register: !id, expiresAt: new Date(now.getTime() + challengeMs),
    } },
    $push: audit(id ? "challenge-issued" : "registration-started"),
  });
  if (!result.matchedCount) {
    await User.updateOne(owner, { $push: audit("setup-denied") });
    throw verificationFailed();
  }
  return { register: !id, options };
}

export async function finishPasskey({ userId, token }: Identity, origin: Origin, response: unknown) {
  const owner = developerIdentity(userId);
  // Consume first, even on a failed assertion. Two concurrent submissions cannot both succeed.
  const user = await User.findOneAndUpdate({
    ...owner, "devAccess.challenge.binding": digest(token), "devAccess.challenge.expiresAt": { $gt: new Date() },
  }, { $unset: { "devAccess.challenge": 1 } }, { returnDocument: "before" })
    .select("devAccess.challenge devAccess.credential devAccess.enrollment").lean();
  const challenge = user?.devAccess?.challenge;
  if (!challenge) throw verificationFailed();
  const expected = { ...origin, expectedChallenge: challenge.value, requireUserVerification: true };
  const credential = user.devAccess?.credential;
  const enrollment = user.devAccess?.enrollment;
  async function denied(): Promise<never> {
    await User.updateOne(owner, { $push: audit("passkey-denied") });
    throw verificationFailed();
  }

  if (challenge.register) {
    if (credential?.id || !enrollment?.hash) return denied();
    const registration = await verifyRegistrationResponse({
      ...expected, response: response as RegistrationResponseJSON,
    }).catch(denied);
    if (!registration.verified) return denied();
    const { id, publicKey, counter } = registration.registrationInfo.credential;
    const saved = await User.updateOne({
      ...owner, "devAccess.credential.id": { $exists: false }, "devAccess.enrollment.hash": enrollment.hash,
      "devAccess.enrollment.expiresAt": { $gt: new Date() },
    }, {
      $set: { "devAccess.credential": { id, publicKey: Buffer.from(publicKey).toString("base64url"), counter } },
      $unset: { "devAccess.enrollment": 1, "devAccess.attempts": 1 },
      $push: audit("passkey-registered"),
    });
    if (!saved.matchedCount) return denied();
    // Registration is not an assertion. Require proof of possession before issuing a grant.
    return null;
  }

  const assertion = response as AuthenticationResponseJSON;
  if (!credential?.id || assertion?.id !== credential.id) return denied();
  const result = await verifyAuthenticationResponse({
    ...expected, response: assertion,
    credential: { ...credential, publicKey: Buffer.from(credential.publicKey, "base64url") },
  }).catch(denied);
  if (!result.verified) return denied();
  const grant = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionSeconds * 1000);
  const saved = await User.updateOne({
    ...owner, "devAccess.credential.id": credential.id, "devAccess.credential.counter": credential.counter,
  }, {
    $set: {
      "devAccess.credential.counter": result.authenticationInfo.newCounter,
      "devAccess.session": { hash: grantHash(token, grant), expiresAt },
    },
    $unset: { "devAccess.attempts": 1 },
    $push: audit("console-unlocked"),
  });
  if (!saved.matchedCount) return denied();
  return grant;
}
