import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";

// Run from a trusted server terminal. This never grants roles or replaces a passkey.
const username = process.argv[2]?.trim().toLowerCase();
const rpID = process.argv[3] || new URL(process.env.DEV_CONSOLE_ORIGIN || "http://localhost").hostname;
if (!username || process.argv.length > 4 || !process.env.MONGODB_URI) {
  throw new Error("Provide MONGODB_URI and run npm run dev:enroll -- <username> [hostname].");
}

const code = randomBytes(18).toString("base64url");
const hash = createHash("sha256").update(code).digest("hex");
const now = new Date();
try {
  await mongoose.connect(process.env.MONGODB_URI);
  const result = await mongoose.connection.collection("users").updateOne(
    { username, role: { $in: ["dev", "admin"] } },
    {
      $set: { "devAccess.enrollment": { rpID, hash, expiresAt: new Date(now.getTime() + 10 * 60_000) } },
      $unset: { "devAccess.challenge": 1 },
      $push: { "devAccess.events": { $each: [{ at: now, action: "enrollment-issued" }], $slice: -100 } },
    },
  );
  if (!result.modifiedCount) throw new Error("No Dev or Admin account matched that username.");
  console.log("One-time passkey setup code for %s on %s (valid 10 minutes)\n%s", username, rpID, code);
} finally {
  await mongoose.disconnect();
}
