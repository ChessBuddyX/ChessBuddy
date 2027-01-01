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
  const user = await User.findOne(owner).select("username passwordHash devAccess.credential devAccess.credentials").lean();
  if (!user) throw verificationFailed();
  const now = new Date();
  await reserveAttempt(userId, now);
  if (!user.passwordHash || !await argon2.verify(user.passwordHash, password)) {
    await User.updateOne(owner, { $push: audit("password-denied") });
    throw verificationFailed();
  }

  const rpID = origin.expectedRPID;
  const legacy = user.devAccess?.credential;
  const keys = (user.devAccess?.credentials ?? []).filter(key => key.rpID === rpID);
  // Older keys have no RP metadata. Bind them only after a verified assertion.
  const descriptors = keys.map(({ id }) => ({ id }));
  if (legacy?.id && (!legacy.rpID || legacy.rpID === rpID)) descriptors.push({ id: legacy.id });
  const register = code !== undefined;
  if (!register && !descriptors.length) throw verificationFailed();
  const scope = { rpID: origin.expectedRPID, timeout: challengeMs };
  const options = !register
    ? await generateAuthenticationOptions({ ...scope, allowCredentials: descriptors, userVerification: "required" })
    : await generateRegistrationOptions({
        ...scope, excludeCredentials: descriptors, rpName: "ChessBuddy Developer Console", userName: user.username,
        authenticatorSelection: { userVerification: "required", residentKey: "preferred" },
      });
  const filter = !register ? {} : {
    "devAccess.enrollment.rpID": rpID, "devAccess.enrollment.hash": digest(code ?? ""),
    "devAccess.enrollment.expiresAt": { $gt: now },
  };
  const result = await User.updateOne({ ...owner, ...filter, passwordHash: user.passwordHash }, {
    $set: { "devAccess.challenge": {
      binding: digest(token + ":" + origin.expectedOrigin), value: options.challenge, register, expiresAt: new Date(now.getTime() + challengeMs),
    } },
    $push: audit(!register ? "challenge-issued" : "registration-started"),
  });
  if (!result.matchedCount) {
    await User.updateOne(owner, { $push: audit("setup-denied") });
    throw verificationFailed();
  }
  return { register, options };
}

export async function finishPasskey({ userId, token }: Identity, origin: Origin, response: unknown) {
  const owner = developerIdentity(userId);
  // Consume first, even on a failed assertion. Two concurrent submissions cannot both succeed.
  const user = await User.findOneAndUpdate({
    ...owner, "devAccess.challenge.binding": digest(token + ":" + origin.expectedOrigin), "devAccess.challenge.expiresAt": { $gt: new Date() },
  }, { $unset: { "devAccess.challenge": 1 } }, { returnDocument: "before" })
    .select("devAccess.challenge devAccess.credential devAccess.credentials devAccess.enrollment").lean();
  const challenge = user?.devAccess?.challenge;
  if (!challenge) throw verificationFailed();
  const expected = { ...origin, expectedChallenge: challenge.value, requireUserVerification: true };
  const rpID = origin.expectedRPID;
  const enrollment = user.devAccess?.enrollment;
  async function denied(): Promise<never> {
    await User.updateOne(owner, { $push: audit("passkey-denied") });
    throw verificationFailed();
  }

  if (challenge.register) {
    if (!enrollment?.hash || enrollment.rpID !== rpID) return denied();
    const registration = await verifyRegistrationResponse({
      ...expected, response: response as RegistrationResponseJSON,
    }).catch(denied);
    if (!registration.verified) return denied();
    const { id, publicKey, counter } = registration.registrationInfo.credential;
    const saved = await User.updateOne({
      ...owner, "devAccess.credentials.id": { $ne: id }, "devAccess.credential.id": { $ne: id },
      "devAccess.enrollment.rpID": rpID, "devAccess.enrollment.hash": enrollment.hash,
      "devAccess.enrollment.expiresAt": { $gt: new Date() },
    }, {
      $unset: { "devAccess.enrollment": 1, "devAccess.attempts": 1 },
      $push: {
        ...audit("passkey-registered"),
        "devAccess.credentials": { rpID, id, publicKey: Buffer.from(publicKey).toString("base64url"), counter },
      },
    });
    if (!saved.matchedCount) return denied();
    // Registration is not an assertion. Require proof of possession before issuing a grant.
    return null;
  }

  const assertion = response as AuthenticationResponseJSON;
  const legacy = user.devAccess?.credential;
  const key = user.devAccess?.credentials?.find(item => item.rpID === rpID && item.id === assertion?.id);
  const credential = key ?? legacy;
  if (!key && legacy?.rpID && legacy.rpID !== rpID) return denied();
  if (!credential?.id || assertion?.id !== credential.id) return denied();
  const result = await verifyAuthenticationResponse({
    ...expected, response: assertion,
    credential: { ...credential, publicKey: Buffer.from(credential.publicKey, "base64url") },
  }).catch(denied);
  if (!result.verified) return denied();
  const grant = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionSeconds * 1000);
  const saved = await User.updateOne({
    ...owner,
    ...(key ? { "devAccess.credentials": { $elemMatch: { rpID, id: key.id, counter: key.counter } } } : {
      "devAccess.credential.id": credential.id, "devAccess.credential.counter": credential.counter,
      "devAccess.credential.rpID": legacy?.rpID ?? { $exists: false },
    }),
  }, {
    $set: {
      ...(key ? { "devAccess.credentials.$.counter": result.authenticationInfo.newCounter } : {
        "devAccess.credential.counter": result.authenticationInfo.newCounter, "devAccess.credential.rpID": rpID,
      }),
      "devAccess.session": { hash: grantHash(token, grant), expiresAt },
    },
    $unset: { "devAccess.attempts": 1 },
    $push: audit("console-unlocked"),
  });
  if (!saved.matchedCount) return denied();
  return grant;
}
