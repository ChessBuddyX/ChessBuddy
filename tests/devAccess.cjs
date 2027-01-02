/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { NextResponse } = require("next/server");
const { randomUUID } = require("node:crypto");
const argon2 = require("argon2");
const User = require("../src/backend/models/User.ts").default;
const { devCookie, devFilter, devStatus, grantHash, revokeDevSession, setDevCookie, sessionSeconds } =
  require("../src/backend/lib/auth/devAccess.ts");
const { beginPasskey, finishPasskey, verifyOrigin } = require("../src/backend/lib/auth/devPasskey.ts");
const origin = { expectedOrigin: "https://test.example", expectedRPID: "test.example" };
const identity = { userId: "owner", token: randomUUID() };
const query = data => ({ select() { return this; }, lean: async () => data });
const denied = { statusCode: 403 };

test("developer credentials and access records are excluded from account queries", () => {
  assert.equal(User.schema.path("devAccess").options.select, false);
  const response = setDevCookie(NextResponse.json({}), "test");
  const cookie = response.cookies.get(devCookie);
  assert.equal(cookie.maxAge, 900);
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.sameSite, "strict");
  assert.equal(setDevCookie(response, "").cookies.get(devCookie).maxAge, 0);
});

test("passkeys require the exact configured HTTPS origin in production", t => {
  const old = { ...process.env };
  t.after(() => { process.env = old; });
  process.env.NODE_ENV = "production";
  delete process.env.DEV_CONSOLE_ORIGIN;
  const request = value => new Request("https://test.example/api/dev/session", { headers: { origin: value } });
  assert.throws(() => verifyOrigin(request(origin.expectedOrigin)), denied);
  process.env.DEV_CONSOLE_ORIGIN = origin.expectedOrigin;
  assert.deepEqual(verifyOrigin(request(origin.expectedOrigin)), origin);
  assert.throws(() => verifyOrigin(request("https://other.example")), denied);
  process.env.DEV_CONSOLE_ORIGIN = "http://localhost:3000";
  assert.throws(() => verifyOrigin(request(process.env.DEV_CONSOLE_ORIGIN)), denied);
});

test("an active grant requires the same login, a passkey, a current Dev or Admin role and a future expiry", async t => {
  const { userId, token } = identity;
  const grant = randomUUID();
  const jar = { token, [devCookie]: grant };
  t.mock.method(require("next/headers"), "cookies", async () => ({ get: key => ({ value: jar[key] }) }));
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const session = { hash: grantHash(token, grant), expiresAt: new Date(Date.now() + sessionSeconds * 1000) };
  const user = { role: "dev", devAccess: { session, credential: { id: "device" } } };
  t.mock.method(User, "findOne", filter => {
    assert.deepEqual(filter, { _id: userId, role: { $in: ["dev", "admin"] } });
    return query(filter.role.$in.includes(user.role) ? user : null);
  });
  assert.equal((await devStatus(userId)).expiresAt, session.expiresAt.getTime());
  user.role = "admin";
  assert.equal((await devStatus(userId)).expiresAt, session.expiresAt.getTime());
  const filter = await devFilter(userId);
  assert.equal(filter._id, userId);
  assert.deepEqual(filter.role, { $in: ["dev", "admin"] });
  assert.equal(filter["devAccess.session.hash"], session.hash);
  assert.ok(filter["devAccess.session.expiresAt"].$gt instanceof Date);
  jar.token = "other login";
  assert.equal((await devStatus(userId)).expiresAt, null);
  jar.token = token;
  session.expiresAt = new Date(0);
  assert.equal((await devStatus(userId)).expiresAt, null);
  user.role = "member";
  assert.equal(await devStatus(userId), null);
  delete jar[devCookie];
  await assert.rejects(devFilter(userId), denied);
  const write = t.mock.method(User, "updateOne", async () => ({}));
  await revokeDevSession(userId, token, grant);
  const [owner, update] = write.mock.calls[0].arguments;
  assert.deepEqual(owner, { _id: userId, "devAccess.session.hash": session.hash });
  assert.ok(update.$unset["devAccess.session"]);
});

test("only developers can request challenges and rate limiting precedes password verification", async t => {
  const lookup = t.mock.method(User, "findOne", filter => {
    assert.deepEqual(filter.role, { $in: ["dev", "admin"] });
    return query(null);
  });
  const write = t.mock.method(User, "updateOne", async () => ({ matchedCount: 0 }));
  await assert.rejects(beginPasskey(identity, origin, "sample"), denied);
  assert.equal(write.mock.callCount(), 0);
  lookup.mock.mockImplementation(() => query({ passwordHash: "invalid" }));
  await assert.rejects(beginPasskey(identity, origin, "sample"), { statusCode: 429 });
  assert.equal(write.mock.calls[1].arguments[0]["devAccess.attempts.count"].$lt, 5);
});

test("registration needs a matching unexpired setup code and cannot replace an existing key", async t => {
  const password = randomUUID();
  const passwordHash = await argon2.hash(password);
  t.mock.method(User, "findOne", () => query({ username: "sample", passwordHash }));
  const write = t.mock.method(User, "updateOne", async filter => ({
    matchedCount: filter["devAccess.enrollment.hash"] ? 0 : 1,
  }));
  await assert.rejects(beginPasskey(identity, origin, password, "incorrect"), denied);
  const [filter, update] = write.mock.calls[1].arguments;
  assert.equal(filter["devAccess.enrollment.rpID"], origin.expectedRPID);
  assert.ok(filter["devAccess.enrollment.expiresAt"].$gt instanceof Date);
  assert.notEqual(filter["devAccess.enrollment.hash"], "incorrect");
  assert.equal(update.$set["devAccess.challenge"].register, true);
  assert.equal(update.$set["devAccess.session"], undefined);
});

test("local and deployed keys stay separate and registration excludes existing keys", async t => {
  const password = randomUUID();
  const passwordHash = await argon2.hash(password);
  const devAccess = {
    credential: { id: "legacy", rpID: "localhost" },
    credentials: ["first", "second"].map(id => ({ id, rpID: origin.expectedRPID })),
  };
  t.mock.method(User, "findOne", () => query({ username: "sample", passwordHash, devAccess }));
  t.mock.method(User, "updateOne", async () => ({ matchedCount: 1 }));
  const local = { expectedOrigin: "http://localhost:3000", expectedRPID: "localhost" };
  const ids = keys => keys.map(key => key.id);
  const deployed = await beginPasskey(identity, origin, password);
  assert.deepEqual(ids(deployed.options.allowCredentials), ["first", "second"]);
  delete devAccess.credential.rpID;
  const original = await beginPasskey(identity, local, password);
  assert.deepEqual(ids(original.options.allowCredentials), ["legacy"]);
  const extra = await beginPasskey(identity, origin, password, "setup");
  assert.equal(extra.register, true);
  assert.equal(extra.options.rp.id, origin.expectedRPID);
  assert.deepEqual(ids(extra.options.excludeCredentials), ["first", "second", "legacy"]);
});

test("a setup code for another hostname cannot complete registration", async t => {
  t.mock.method(User, "findOneAndUpdate", () => query({ devAccess: {
    challenge: { register: true }, enrollment: { hash: "sample", rpID: "localhost" },
  } }));
  const write = t.mock.method(User, "updateOne", async () => ({}));
  await assert.rejects(finishPasskey(identity, origin, {}), denied);
  assert.equal(write.mock.calls[0].arguments[1].$set, undefined);
});

test("the server consumes the session-bound challenge once, including on failed verification", async t => {
  const consume = t.mock.method(User, "findOneAndUpdate", () => query(null));
  await assert.rejects(finishPasskey(identity, origin, {}), denied);
  const [filter, update, options] = consume.mock.calls[0].arguments;
  assert.deepEqual(filter.role, { $in: ["dev", "admin"] });
  assert.equal(filter._id, identity.userId);
  assert.ok(filter["devAccess.challenge.expiresAt"].$gt instanceof Date);
  assert.ok(filter["devAccess.challenge.binding"]);
  assert.equal(options.returnDocument, "before");
  assert.ok(update.$unset["devAccess.challenge"]);
});
