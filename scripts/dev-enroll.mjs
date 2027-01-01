import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";

// Run from a trusted server terminal. This never grants roles or replaces a passkey.
const username = process.argv[2]?.trim().toLowerCase();
if (!username || process.argv.length !== 3 || !process.env.MONGODB_URI) {
  throw new Error("Provide MONGODB_URI and run npm run dev:enroll -- <username>.");
}

const code = randomBytes(18).toString("base64url");
const hash = createHash("sha256").update(code).digest("hex");
const now = new Date();
try {
  await mongoose.connect(process.env.MONGODB_URI);
  const result = await mongoose.connection.collection("users").updateOne(
    { username, role: { $in: ["dev", "admin"] }, "devAccess.credential.id": { $exists: false } },
    {
      $set: { "devAccess.enrollment": { hash, expiresAt: new Date(now.getTime() + 10 * 60_000) } },
      $unset: { "devAccess.challenge": 1 },
      $push: { "devAccess.events": { $each: [{ at: now, action: "enrollment-issued" }], $slice: -100 } },
    },
  );
  if (!result.modifiedCount) throw new Error("No unenrolled Dev or Admin account matched that username.");
  console.log("One-time passkey setup code for %s (valid 10 minutes)\n%s", username, code);
} finally {
  await mongoose.disconnect();
}
