/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { mongo } = require("mongoose");
const { NextRequest } = require("next/server");
const User = require("../src/backend/models/User.ts").default;
const { devCookie, grantHash } = require("../src/backend/lib/auth/devAccess.ts");
const { defaults, areaForPath, csvRow } = require("../src/lib/userDirectory.ts");
const { POST: directory } = require("../src/app/api/dev/users/route.ts");
const { POST: presence } = require("../src/app/api/presence/route.ts");
const owner = "120000000000000000000001";
const target = "120000000000000000000002";
const change = { action: "role", id: target, expected: "dev", role: "member" };
const origin = process.env.DEV_CONSOLE_ORIGIN || "http://localhost:" + (process.env.PORT || 3000);

function setup(t) {
  const jar = { token: "login", [devCookie]: "grant" };
  t.mock.method(require("next/server"), "connection", async () => {});
  t.mock.method(require("next/headers"), "cookies", async () => ({ get: key => ({ value: jar[key] }) }));
  t.mock.method(require("../src/backend/lib/auth/getAuthUser.ts"), "getAuthUser", async () => ({ userId: owner }));
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  return jar;
}

function post(body, headers = {}, handler = directory) {
  return handler(new NextRequest(origin + (handler === presence ? "/api/presence" : "/api/dev/users"), {
    method: "POST", headers: { "content-type": "application/json", origin, ...headers }, body: JSON.stringify(body),
  }));
}

test("presence records only the authenticated user's current feature and server time", async t => {
  setup(t);
  assert.equal(areaForPath("/games/abc/review"), "Game review");
  assert.equal(areaForPath("/openings/sicilian"), "Openings");
  assert.equal(areaForPath("/test/dev/users"), undefined);
  assert.equal(areaForPath("/login"), undefined);
  assert.equal(User.schema.path("presence").options.select, false);
  const write = t.mock.method(User, "updateOne", async () => ({}));
  const ping = (data, headers) => post(data, headers, presence);
  for (const body of [{ area: "Chat" }, { area: "Puzzles", userId: target }, { area: "Analysis", seen: 1 }]) {
    assert.equal((await ping(body)).status, 400);
  }
  assert.equal((await ping({ area: "Puzzles" }, { cookie: "cb-simulation=active" })).status, 403);
  assert.equal((await ping({ area: "Puzzles" })).status, 204);
  assert.equal(write.mock.callCount(), 1);
  const [filter, update, options] = write.mock.calls[0].arguments;
  assert.equal(filter._id, owner);
  assert.equal(update.$set.presence.area, "Puzzles");
  assert.ok(update.$set.presence.seen instanceof Date);
  assert.equal(options.timestamps, false);
});

test("the directory rejects simulation, foreign origins, forged scope and invalid grants", async t => {
  const jar = setup(t);
  const list = { action: "list", filters: defaults };
  assert.equal((await post(list, { cookie: "cb-simulation=active" })).status, 403);
  assert.equal((await post(list, { origin: "https://other.example" })).status, 403);
  assert.equal((await post({ ...list, viewer: "admin" })).status, 400);
  assert.equal((await post({ ...change, role: "owner" })).status, 400);
  assert.equal((await post({ ...change, id: owner })).status, 400);
  assert.equal((await post({ ...list, filters: { ...defaults, role: { $ne: "user" } } })).status, 400);
  jar[devCookie] = "";
  assert.equal((await post(list)).status, 403);
});

test("Dev visibility is applied to the source of all counts and results and excludes email search", async t => {
  setup(t);
  t.mock.method(User, "findOne", () => ({ select: () => ({ lean: async () => ({ role: "dev" }) }) }));
  const recheck = t.mock.method(User, "exists", async () => true);
  const aggregate = t.mock.method(User, "aggregate", async () => [{ rows: [], activity: [], totals: [], count: [] }]);
  const input = { action: "list", filters: { ...defaults, live: true, query: "someone" } };
  const response = await post(input);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const [stages] = aggregate.mock.calls[0].arguments;
  assert.deepEqual(stages[0].$match.role.$in, ["user", "member", "dev", null]);
  assert.ok(stages.at(-1).$facet.activity);
  assert.doesNotMatch(JSON.stringify(stages), /email|passwordHash|devAccess/);
  recheck.mock.mockImplementation(async () => false);
  assert.equal((await post(input)).status, 403);
});

test("export and role changes require an active Admin grant on the write", async t => {
  setup(t);
  const session = {};
  t.mock.method(User.db, "transaction", async handler => handler(session));
  const write = t.mock.method(User, "updateOne", async () => ({ matchedCount: 0 }));
  assert.equal((await post(change)).status, 403);
  assert.equal((await post({ action: "export", filters: defaults })).status, 403);
  assert.equal(write.mock.callCount(), 2);
  for (const call of write.mock.calls) {
    const [filter, update] = call.arguments;
    assert.equal(filter._id, owner);
    assert.equal(filter.role, "admin");
    assert.equal(filter["devAccess.session.hash"], grantHash("login", "grant"));
    assert.ok(filter["devAccess.session.expiresAt"].$gt instanceof Date);
    assert.ok(update.$push["devAccess.events"]);
  }
  write.mock.mockImplementation(async filter => ({ matchedCount: Number(filter._id === owner) }));
  assert.equal((await post(change)).status, 409);
  const [filter, update, options] = write.mock.calls.at(-1).arguments;
  assert.deepEqual(filter, { _id: target, role: "dev" });
  assert.equal(update.$set.role, "member");
  for (const key of ["devAccess.credential", "devAccess.credentials", "devAccess.session", "devAccess.challenge", "developer.session"]) {
    assert.equal(update.$unset[key], 1);
  }
  assert.equal(options.session, session);
  assert.equal(write.mock.calls.at(-2).arguments[2].session, session);
});

test("a connection reset before commit retries both writes with a fresh Admin check", async t => {
  setup(t);
  const transaction = t.mock.method(User.db, "transaction", async handler => handler({}));
  const write = t.mock.method(User, "updateOne", async () => ({ matchedCount: 1 }));
  write.mock.mockImplementationOnce(async () => { throw new mongo.MongoNetworkError("read ECONNRESET"); }, 1);
  const response = await post({ ...change, expected: "user" });
  assert.equal(response.status, 204);
  assert.equal(transaction.mock.callCount(), 2);
  const [firstAdmin, firstTarget, admin, account] = write.mock.calls.map(call => call.arguments);
  assert.equal(admin[0]._id, owner);
  assert.equal(admin[0].role, "admin");
  assert.equal(admin[0]["devAccess.session.hash"], grantHash("login", "grant"));
  assert.deepEqual(account[0], { _id: target, role: { $in: ["user", null] } });
  assert.equal(account[1].$set.role, "member");
  assert.equal(firstAdmin[2].session, firstTarget[2].session);
  assert.equal(admin[2].session, account[2].session);
  assert.notEqual(firstAdmin[2].session, admin[2].session);
});

test("a lost commit response never replays the role change", async t => {
  setup(t);
  const transaction = t.mock.method(User.db, "transaction", async handler => {
    await handler({});
    throw new mongo.MongoNetworkError("read ECONNRESET");
  });
  t.mock.method(User, "updateOne", async () => ({ matchedCount: 1 }));
  const response = await post(change);
  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /check the current role/i);
  assert.equal(transaction.mock.callCount(), 1);
});

test("a revoked grant stops the retry before the target write", async t => {
  setup(t);
  t.mock.method(User.db, "transaction", async handler => handler({}));
  const write = t.mock.method(User, "updateOne", async () => ({ matchedCount: 0 }));
  write.mock.mockImplementationOnce(async () => { throw new mongo.MongoNetworkError("read ECONNRESET"); });
  assert.equal((await post(change)).status, 403);
  assert.deepEqual(write.mock.calls.map(call => call.arguments[0]._id), [owner, owner]);
});

test("persistent connection failures stop after one retry and keep database details private", async t => {
  setup(t);
  const transaction = t.mock.method(User.db, "transaction", async () => {
    throw new mongo.MongoNetworkError("read ECONNRESET");
  });
  const response = await post(change);
  assert.equal(transaction.mock.callCount(), 2);
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /Mongo|ECONNRESET/);
});

test("the directory leaves labelled transaction retries to the driver", async t => {
  setup(t);
  const transaction = t.mock.method(User.db, "transaction", async () => {});
  for (const label of ["UnknownTransactionCommitResult", "TransientTransactionError"]) {
    transaction.mock.mockImplementationOnce(async () => {
      const error = new mongo.MongoNetworkError("read ECONNRESET");
      error.addErrorLabel(label);
      throw error;
    });
    assert.equal((await post(change)).status, 503);
  }
  assert.equal(transaction.mock.callCount(), 2);
});

test("CSV protects spreadsheet cells and handles accounts without presence", () => {
  const row = csvRow({ id: target, username: 'a,"b', email: "=test@example.com", role: "user",
    area: "Offline", rating: 300, solved: 0, levels: 0, games: 0, joined: 0, seen: null });
  assert.ok(row.includes('"a,""b",\'=test@example.com,User,Offline,'));
  assert.ok(row.endsWith("1970-01-01T00:00:00.000Z,"));
});
