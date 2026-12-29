/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../src/backend/models/User.ts").default;
const { signupSchema } = require("../src/backend/lib/validations/auth-validation.ts");

const player = { username: "sample", email: "sample@example.com", passwordHash: "sample" };

test("new and existing players default to user and only the three roles are valid", async () => {
  assert.equal(new User(player).role, "user");
  assert.equal(User.hydrate(player).role, "user");
  for (const role of ["user", "member", "dev"]) {
    await new User({ ...player, role }).validate();
  }
  await assert.rejects(new User({ ...player, role: "admin" }).validate(), /role/);
});

test("public signup does not accept a self-assigned role", () => {
  const input = signupSchema.parse({ ...player, password: "preview123", confirmPassword: "preview123", role: "dev" });
  assert.equal(Object.hasOwn(input, "role"), false);
});
