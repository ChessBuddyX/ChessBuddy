/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { NextRequest } = require("next/server");
const { change, effective, emptyWorkspace, requestSchema } = require("../src/backend/lib/developer/actions.ts");
const { masteryView } = require("../src/backend/lib/developer/account.ts");
const { practiceBatch } = require("../src/backend/lib/developer/practice.ts");
const { playerFor } = require("../src/backend/lib/developer/scope.ts");
const { presets, rewards, unlocked } = require("../src/lib/rewards.ts");
const { allowed } = require("../src/lib/developer.ts");
const User = require("../src/backend/models/User.ts").default;
const { bots } = require("../src/lib/bots.ts");
const base = presets["Fresh Account"];
const send = { sound: true, animation: true, popup: true, unread: true };
const open = { action: "rewards", mode: "Unlock", ids: ["buddy-1", "theme-II"], delivery: send };
const packet = command => ({ target: "real", revision: 0, command });

test("only supported commands and exact item IDs are accepted", () => {
  assert.equal(User.schema.path("developer").options.select, false);
  assert.ok(requestSchema.safeParse(packet(open)).success);
  for (const invalid of [
    { ...packet(open), userId: "another" }, { ...packet(open), target: "admin" },
    packet({ ...open, ids: ["__proto__"] }), packet({ ...open, ids: ["house-1", "house-1"] }),
    packet({ action: "edit", patch: { role: "dev" } }), packet({ action: "edit", patch: { overrides: {} } }),
    packet({ action: "edit", patch: { completed: 27 } }), packet({ action: "edit", patch: { color: "url(foo)" } }),
    packet({ action: "start", role: "admin" }), packet({ action: "preset", name: "toString" }),
  ]) assert.equal(requestSchema.safeParse(invalid).success, false);
});

test("a batch sends once, manual resends keep earned dates, silent grants and Auto preserve natural progress", () => {
  const before = structuredClone(base);
  const first = change(emptyWorkspace(), base, open, 100);
  assert.equal(first.notices.length, 1);
  assert.deepEqual(first.notices[0].ids, open.ids);
  const duplicate = change(first, base, open, 200);
  assert.equal(duplicate.notices.length, 1);
  const resent = change(duplicate, base, { ...open, action: "send" }, 300);
  assert.equal(resent.notices.length, 2);
  assert.deepEqual(resent.settings, first.settings);
  assert.equal(resent.settings.dates["buddy-1"], 100);
  const silent = change(resent, base, { ...open, ids: ["piece-II"], delivery: undefined });
  assert.equal(silent.notices.length, 2);
  assert.equal(allowed(silent.settings, "board-II", false), false);
  assert.equal(allowed(silent.settings, "piece-II", false), true);
  const locked = change(silent, base, { ...open, mode: "Lock" });
  assert.throws(() => change(locked, base, { ...open, action: "send" }), { statusCode: 400 });
  const auto = change(locked, base, { ...open, mode: "Auto" });
  assert.equal(allowed(auto.settings, "theme-II", true), true);
  assert.equal(allowed(auto.settings, "theme-II", false), false);
  assert.deepEqual(base, before);
});

test("scheduled notices are cancellable and re-locking removes pending rewards", () => {
  const first = change(emptyWorkspace(), base, { ...open, delivery: { ...send, at: 1000 } }, 100);
  assert.equal(first.notices[0].at, 1000);
  const reduced = change(first, base, { ...open, mode: "Lock", ids: ["theme-II"] }, 150);
  assert.deepEqual(reduced.notices[0].ids, ["buddy-1"]);
  const read = change(reduced, base, { action: "notice", operation: "read" });
  assert.equal(read.notices[0].unread, false);
  const clear = change(read, base, { action: "notice", operation: "clear" });
  assert.equal(clear.notices.length, 0);
  assert.deepEqual(change(clear, base, { action: "rollback" }).notices, read.notices);
  assert.throws(() => change(first, base, { ...open, action: "send", delivery: { ...send, at: 31 * 86400000 } }, 100));
});

test("presets and snapshots restore scoped state without overwriting the player's original account", () => {
  const complete = change(emptyWorkspace(), base, { action: "preset", name: "Fully Unlocked" });
  assert.ok(rewards.every(item => unlocked(item, effective(base, complete.settings))));
  const saved = change(complete, base, { action: "save", name: "Full" });
  const reset = change(saved, base, { action: "reset" });
  assert.deepEqual(effective(base, reset.settings), base);
  const id = saved.snapshots[0].id;
  const restored = change(reset, base, { action: "restore", id });
  assert.equal(effective(base, restored.settings).completed, 26);
  assert.equal(change(restored, base, { action: "delete", id }).snapshots.length, 0);
  assert.deepEqual(change(reset, base, { action: "rollback" }).settings, saved.settings);
});

test("nonsequential bot medals and chapter rewards remain independent", () => {
  const rows = [{ wins: 3, progress: [], unlocked: ["g1", "", "", "", "g3"], legendaryGame: "" }];
  const actual = masteryView(rows, { overrides: { [bots[0].id + "-0"]: "Lock", "legendary-0": "Unlock" } });
  assert.equal(actual[0].unlocked[0], "");
  assert.equal(actual[0].unlocked[4], "g3");
  assert.ok(actual[0].legendaryGame);
  assert.equal(rows[0].unlocked[0], "g1");
  const earned = { ...base, mastery: [2, 0, 0, 0, 0], medals: [[true, false, false, false, true]] };
  const saved = change(emptyWorkspace(), earned, { action: "save", name: "Unordered" });
  const snapshot = change(saved, base, { action: "restore", id: saved.snapshots[0].id });
  assert.deepEqual(effective(base, snapshot.settings).medals, earned.medals);
  assert.equal(masteryView(rows, snapshot.settings)[0].unlocked[4], "g3");
  const step = change(emptyWorkspace(), base, { action: "edit", patch: { completed: 6 }, delivery: send });
  assert.equal(step.notices.length, 1);
  for (const id of ["badge-I","house-6","theme-I","board-I","piece-I"]) assert.ok(step.notices[0].ids.includes(id));
  const batch = practiceBatch(step.settings, 0);
  assert.equal(batch.currentLevel, 7);
  assert.equal(batch.puzzles[0].databaseId, "preview-60");
  assert.equal(practiceBatch(step.settings, 6).completedCount, 10);
  assert.equal(practiceBatch(step.settings, 8).puzzles.length, 0);
  assert.equal(practiceBatch({ completed: 26 }, 0).completedCount, 10);
});

function session(t) {
  const { devCookie, grantHash } = require("../src/backend/lib/auth/devAccess.ts");
  const jar = { token: "test", [devCookie]: "approved" };
  const hash = grantHash(jar.token, jar[devCookie]);
  t.mock.method(require("next/headers"), "cookies", async () => ({ get: key => ({ value: jar[key] }) }));
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  t.mock.method(require("../src/backend/lib/auth/getAuthUser.ts"), "getAuthUser", async () => ({ userId: "owner" }));
  const record = { username: "owner", developer: { simulationId: "sim-player", session: { role: "User", grant: hash, key: "scope" } } };
  t.mock.method(User, "findOne", filter => {
    assert.deepEqual(filter.role, { $in: ["dev", "admin"] });
    assert.equal(filter._id, "owner");
    assert.equal(filter["devAccess.session.hash"], hash);
    assert.ok(filter["devAccess.session.expiresAt"].$gt instanceof Date);
    return { select() { return this; }, lean: async () => record };
  });
  return { record, jar };
}
test("simulation remaps the owner server-side and rejects expired markers and Guest reads and writes", async t => {
  const { record, jar } = session(t);
  t.mock.method(require("next/server"), "connection", async () => {});
  const identity = { userId: "owner" };
  const request = new NextRequest("http://localhost/api/games", { method: "POST", headers: { cookie: "cb-simulation=scope" } });
  assert.equal((await playerFor(request,identity)).userId, "sim-player");
  record.developer.session.role = "Guest";
  for (const pathname of ["games", "achievements", "reward-inbox"]) {
    for (const method of ["GET", "POST"]) {
      const guest = new NextRequest("http://localhost/api/" + pathname, { method, headers: { cookie: "cb-simulation=scope" } });
      await assert.rejects(playerFor(guest, identity), { statusCode: 403 });
    }
  }
  await assert.rejects(playerFor(request,identity), { statusCode: 403 });
  record.developer.session.key = "stale";
  await assert.rejects(playerFor(request,identity), { statusCode: 403 });
  jar.token = "";
  await assert.rejects(playerFor(request,identity), { statusCode: 403 });
  assert.deepEqual(await playerFor(new NextRequest("http://localhost/api/games"), identity), identity);
});
test("simulation access and quotas use the verified practice role without an account lookup", async t => {
  const { record } = session(t);
  const { getAccess, withQuota } = require("../src/backend/lib/access.ts");
  const request = new NextRequest("https://local.test/api/access", { headers: { cookie: "cb-simulation=scope" } });
  t.mock.method(User, "findById", () => assert.fail("Practice IDs have no account"));
  t.mock.method(User, "updateOne", () => assert.fail("Practice cannot consume account quotas"));
  for (const role of ["User", "Member", "Dev"]) {
    record.developer.session.role = role;
    const player = await playerFor(request, { userId: "owner" });
    const access = await getAccess(player, "UTC");
    assert.equal(access.username, "Practice player");
    assert.equal(access.hasFullAccess, role === "User" || role === "Member");
    assert.equal(access.inTrial, false);
    assert.equal(access.limited, false);
    assert.equal(await withQuota(player, "practice", 1, async () => "saved"), "saved");
  }
});

test("workspace commits verify the owner and revision on the write itself", async t => {
  const { record, jar } = session(t);
  t.mock.method(require("next/server"), "connection", async () => {});
  t.mock.method(require("../src/backend/lib/developer/account.ts"), "naturalAccount", async () => ({ natural: base, earnedAt: {} }));
  const { POST } = require("../src/app/api/dev/workspace/route.ts");
  const origin = process.env.DEV_CONSOLE_ORIGIN || "http://localhost:" + (process.env.PORT || 3000);
  const submit = (body, source = origin) => POST(new NextRequest(origin + "/api/dev/workspace", {
    method: "POST", headers: { origin: source, "content-type": "application/json" }, body: JSON.stringify(body),
  }));
  const write = t.mock.method(User, "updateOne", async (filter, update) => {
    assert.equal(filter._id, "owner");
    assert.deepEqual(filter.role, { $in: ["dev", "admin"] });
    assert.equal(filter["devAccess.session.hash"], record.developer.session.grant);
    assert.deepEqual(filter["developer.real.revision"], { $exists: false });
    assert.ok(update.$push["devAccess.events"]);
    record.developer.real = update.$set["developer.real"];
    return { matchedCount: 1 };
  });
  assert.equal((await submit(packet(open), "https://other.example")).status, 403);
  const res = await submit(packet(open));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).account.overrides["buddy-1"], "Unlock");
  assert.equal((await submit(packet(open))).status, 409);
  jar.token = "";
  assert.equal((await submit(packet(open))).status, 403);
  assert.equal(write.mock.callCount(), 1);
});

test("read cleanup protects scheduled and unread deliveries, undo only restores history", () => {
  const first = change(emptyWorkspace(), base, open, 100);
  const later = change(first, base, { ...open, action: "send", delivery: { ...send, at: 20000 } }, 200);
  const read = change(later, base, { action: "notice", operation: "read" }, 300);
  assert.equal(read.notices[0].unread, true);
  assert.equal(read.notices[1].readAt, 300);
  assert.ok(read.readAll);
  const fresh = change(read, base, { ...open, action: "send" }, 400);
  const clear = change(fresh, base, { action: "notice", operation: "clear" }, 500);
  assert.deepEqual(clear.notices, fresh.notices.slice(0, 2));
  assert.deepEqual(clear.settings, first.settings);
  const undo = { action: "notice", operation: "undo", id: clear.cleared.token };
  assert.deepEqual(change(clear, base, undo, 5499).notices, fresh.notices);
  assert.throws(() => change(clear, base, undo, 5500), { statusCode: 409 });
  const resent = change(clear, base, { ...open, action: "send" }, 5600);
  assert.deepEqual(resent.notices[0].pending, open.ids);
  assert.deepEqual(resent.settings, first.settings);
});

test("expiry counts seven days from read and never expires an unread notification", () => {
  const notice = operation => ({ action: "notice", operation });
  const first = change(emptyWorkspace(), base, open, 100);
  const read = change(first, base, notice("read"), 200);
  const week = 7 * 86400000;
  const unread = change(read, base, notice("unread"), 199 + week);
  assert.equal(unread.notices.length, 1);
  assert.equal(change(unread, base, notice("clear"), 200 + week).notices.length, 1);
  assert.equal(change(read, base, notice("clear"), 200 + week).cleared, undefined);
});
