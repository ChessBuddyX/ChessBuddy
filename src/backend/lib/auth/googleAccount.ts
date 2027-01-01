import { randomBytes } from "node:crypto";
import { z } from "zod";
import User from "@/backend/models/User";
import { connectDB } from "../mongodb";
import { emailSchema } from "../validations/auth-validation";

export const googleIdentity = emailSchema.extend({
  sub: z.string().min(1).max(255),
  name: z.string().optional(),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
  email_verified: z.literal(true),
  hd: z.string().min(1).optional(),
});
type Identity = z.infer<typeof googleIdentity>;

function usernameFor(identity: Identity, retry: boolean) {
  const clean = (value: string) => value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9_]/g, "");
  const name = clean(identity.name || "") || clean([identity.given_name, identity.family_name].join(""));
  const base = name.length >= 3 ? name : clean(identity.email.split(/[+@]/)[0]) || name || "player";
  if (!retry && base.length >= 3) return base.slice(0, 20);
  return base.slice(0, 13) + "_" + randomBytes(3).toString("hex");
}

export async function googleAccount(identity: Identity, timeZone?: string, confirmed = false) {
  const { sub, email, hd } = identity;
  await connectDB();
  // A Google subject survives address changes. Never reassign a linked profile
  // to a different Google identity just because its email now matches.
  const linked = await User.findOne({ googleSubject: sub }).select("sessionVersion").lean();
  if (linked) return linked;
  if (!confirmed && !hd && !email.endsWith("@gmail.com")) return null;

  const match = { email, $or: [{ googleSubject: null }, { googleSubject: sub }] };
  const link = { $set: { googleSubject: sub } };
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      // Matching an existing verified address must preserve its password, role,
      // session version and progress. Only new accounts get the signup defaults.
      return await User.findOneAndUpdate(
        match,
        {
          ...link,
          $setOnInsert: {
            email, username: usernameFor(identity, attempt > 0),
            role: "user", trialDays: [], emailVerifiedAt: new Date(), timeZone,
          },
        },
        { upsert: true, returnDocument: "after", runValidators: true },
      ).select("sessionVersion").lean();
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== 11000) throw error;
      // A simultaneous callback may already have created this account.
      const account = await User.findOne({ googleSubject: sub }).select("sessionVersion").lean();
      if (account) return account;
      if (!("keyPattern" in error)) throw error;
      const duplicate = error.keyPattern as Record<string, number>;
      if (duplicate.email) {
        // Email signup may have won the insert. Link that player without
        // inserting again or replacing another Google identity.
        const existing = await User.findOneAndUpdate(match, link, { returnDocument: "after" })
          .select("sessionVersion").lean();
        if (existing) return existing;
      }
      if (!duplicate.username) throw error;
    }
  }
  throw new Error("Could not allocate a username");
}
