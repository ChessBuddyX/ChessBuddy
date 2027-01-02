/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { bots } = require("../src/lib/bots.ts");
const Game = require("../src/backend/models/Game.ts").default;
const User = require("../src/backend/models/User.ts").default;
const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
const { loadMastery } = require("../src/backend/lib/games/loadMastery.ts");

const query = value => ({ select() { return this; }, sort() { return this; }, lean: async () => value });

test("the notification counts each new card, chapter badge, Mythic and bot award once", () => {
  const { countAchievements } = require("../src/app/components/AchievementNotices.tsx");
  assert.equal(countAchievements({ levels: [], bots: {} }), 0);
  assert.equal(countAchievements({ levels: [5], bots: {} }), 1);
  assert.equal(countAchievements({ levels: [6], bots: {} }), 2);
  assert.equal(countAchievements({ levels: [26, 26], bots: {} }), 3);
  assert.equal(countAchievements({
    levels: [6, 26], bots: { "inkadori-Bronze": true, "inkadori-Silver": false, "flowjo-Gold": true },
  }), 7);
});

test("the reusable count badge hides zero and keeps the full accessible count", () => {
  require.extensions[".css"] = mod => { mod.exports = {}; };
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { NotificationBadge } = require("../src/app/components/NotificationBadge.tsx");
  const badge = count => renderToStaticMarkup(createElement(NotificationBadge, { count }));
  assert.equal(badge(0), "");
  assert.match(badge(3), />3<\/span>/);
  assert.match(badge(107), /aria-label="107 new notifications">99\+<\/span>/);
});

test("the inbox hides read history but still shows unread rewards and pending popups", t => {
  require.extensions[".css"] = mod => { mod.exports = {}; };
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const RewardInbox = require("../src/app/(main)/dashboard/RewardInbox.tsx").default;
  const state = t.mock.method(React, "useState");
  const render = (notices, selected) => {
    state.mock.mockImplementationOnce(() => [notices]);
    state.mock.mockImplementationOnce(() => [selected], state.mock.callCount() + 1);
    return renderToStaticMarkup(React.createElement(RewardInbox));
  };
  const read = { id: "old", ids: ["house-1"], at: 1, unread: false, seen: true };
  assert.equal(render([read]), "");
  assert.match(render([read, { ...read, id: "new", unread: true }]), /Reward notifications · 1 unread/);
  const popup = { ...read, seen: false, popup: true };
  const html = render([popup], popup);
  assert.doesNotMatch(html, /<details/);
  assert.match(html, /<dialog[^>]+aria-label="Reward notification"/);
});

test("developer awards show only the exact card or badge and merge with natural awards", () => {
  const { freshAchievements, countAchievements } = require("../src/app/components/AchievementNotices.tsx");
  const manual = { levels: [], bots: {}, deliveries: [{ id: "one", ids: ["house-26"] }] };
  assert.deepEqual([...freshAchievements(manual)], ["house-26"]);
  const mixed = {
    levels: [26], bots: { "inkadori-Legendary": true, "flowjo-Gold": true },
    deliveries: [...manual.deliveries, { id: "two", ids: ["house-26", "mythic", "legendary-0", "flowjo-2"] }],
  };
  assert.equal(countAchievements(mixed), 5);
  assert.deepEqual(freshAchievements(mixed), new Set(["house-26", "badge-V", "mythic", "legendary-0", "flowjo-2"]));
});

test("only the earning match notifies, and retrying a save leaves seen medals alone", async t => {
  const games = ["rapid", "bullet", "blitz", "rapid", "rapid"].map((timeClass, i) => ({
    externalGameId: "game" + i, timeClass, playerColor: i === 1 ? "black" : "white",
    metadata: { [i === 1 ? "white" : "black"]: bots[0].name, result: i === 1 ? "0-1" : "1-0" },
  }));
  const awards = {};
  t.mock.method(Game, "find", () => query(games));
  t.mock.method(User, "findById", () => query({}));
  t.mock.method(User, "updateOne", async (filter, update) => {
    const [key, value] = Object.entries(update.$set)[0];
    assert.deepEqual(filter, { _id: "owner", [key]: { $exists: false } });
    if (!(key in awards)) awards[key] = value;
  });
  await loadMastery("owner");
  assert.deepEqual(Object.keys(awards), ["legendaryBots.inkadori"]);
  await loadMastery("owner", "game4");
  assert.deepEqual(awards, {
    "legendaryBots.inkadori": "game4",
    "botAwards.inkadori-Gold": true,
    "botAwards.inkadori-Legendary": true,
  });
  awards["botAwards.inkadori-Gold"] = false;
  await loadMastery("owner", "game4");
  assert.equal(awards["botAwards.inkadori-Gold"], false);
});

test("reading achievements only acknowledges the signed-in player's displayed awards", async t => {
  t.mock.method(require("../src/backend/lib/auth/withAuth.ts"), "withAuth", handler => handler);
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const { GET, POST } = require("../src/app/api/achievements/route.ts");
  const owner = { userId: "owner" };
  const bots = { "inkadori-Bronze": true, "flowjo-Silver": false };
  t.mock.method(Progress, "findOne", filter => {
    assert.deepEqual(filter, owner);
    return query({ unreadLevels: [6, 7] });
  });
  t.mock.method(User, "findById", id => {
    assert.equal(id, owner.userId);
    return query({ botAwards: bots });
  });
  const response = await GET({}, owner);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { levels: [6, 7], bots });
  const levelWrite = t.mock.method(Progress, "updateOne", async () => {});
  const botWrite = t.mock.method(User, "updateOne", async () => {});
  const read = bots => POST({ json: async () => ({ levels: [6], bots }) }, owner);
  assert.equal((await read(["bogus.key"])).status, 400);
  assert.equal((await read(["inkadori-Bronze"])).status, 204);
  assert.deepEqual(levelWrite.mock.calls.map(call => call.arguments), [
    [owner, { $pull: { unreadLevels: { $in: [6] } } }],
  ]);
  assert.deepEqual(botWrite.mock.calls.map(call => call.arguments), [
    [{ _id: "owner", "botAwards.inkadori-Bronze": true }, { $set: { "botAwards.inkadori-Bronze": false } }],
  ]);
});

test("a console unlock survives popup dismissal and only the visited workspace acknowledges it", async t => {
  t.mock.method(require("../src/backend/lib/auth/withAuth.ts"), "withAuth", handler => handler);
  const { change, emptyWorkspace } = require("../src/backend/lib/developer/actions.ts");
  const { presets } = require("../src/lib/rewards.ts");
  const { GET, POST } = require("../src/app/api/achievements/route.ts");
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const base = presets["Fresh Account"];
  const delivery = { unread: true, animation: true, popup: true, sound: false };
  const unlock = { action: "rewards", ids: ["house-6", "theme-I"], mode: "Unlock", delivery };
  let real = change(emptyWorkspace(), base, unlock);
  const card = real.notices[0];
  Object.assign(card, { unread: false, seen: true });
  const at = Date.now() + 60000;
  real = change(real, base, { ...unlock, ids: ["mythic"], delivery: { ...delivery, at } });
  real = change(real, base, { ...unlock, ids: ["house-7"], delivery: undefined });
  real = change(real, base, { ...unlock, ids: ["house-8"], delivery: { ...delivery, unread: false } });
  const simulation = change(emptyWorkspace(), base, { ...unlock, ids: ["legendary-0"] });
  const owner = { role: "dev", developer: { real, simulation } };
  const player = { userId: "owner" };
  const preview = { userId: "sandbox", simulation: { owner: "owner", key: "current" } };
  t.mock.method(Progress, "findOne", () => query({}));
  t.mock.method(User, "findById", id => query(id === "owner" ? owner : null));
  t.mock.method(User, "findOne", filter => {
    assert.deepEqual(filter, { _id: "owner", role: { $in: ["dev", "admin"] }, "developer.session.key": "current" });
    return query(owner);
  });
  const data = await (await GET({}, player)).json();
  assert.deepEqual(data.deliveries, [{ id: card.id, ids: ["house-6"] }]);
  assert.equal(data.next, at);
  owner.role = "admin";
  assert.deepEqual(await (await GET({}, player)).json(), data);
  const simulated = await (await GET({}, preview)).json();
  assert.deepEqual(simulated.deliveries, [{ id: simulation.notices[0].id, ids: ["legendary-0"] }]);
  const write = t.mock.method(User, "updateOne", async () => ({ matchedCount: 1 }));
  const visit = deliveries => POST({ json: async () => ({ levels: [], bots: [], deliveries }) }, preview);
  assert.equal((await visit(["invalid"])).status, 400);
  const ids = simulated.deliveries.map(n => n.id);
  assert.equal((await visit(ids)).status, 204);
  assert.equal(write.mock.callCount(), 1);
  const [filter, update] = write.mock.calls[0].arguments;
  assert.equal(filter._id, "owner");
  assert.equal(filter["developer.session.key"], "current");
  assert.equal(filter["developer.simulation.revision"], simulation.revision);
  const [seen] = update.$set["developer.simulation.notices"];
  assert.equal(seen.id, ids[0]);
  assert.equal(seen.unread, false);
  assert.equal(seen.achievementUnread, false);
  assert.deepEqual(seen.pending, []);
  assert.ok(seen.readAt <= Date.now());
  assert.deepEqual(data.settings, [{ id: card.id, ids: ["theme-I"] }]);
  owner.developer.real = change(real, base, { action: "notice", operation: "read", id: card.id });
  assert.equal((await (await GET({}, player)).json()).deliveries, undefined);
});

test("natural chapter rewards follow the catalog and each visit keeps other collections unread", () => {
  const { splitVisit } = require("../src/app/components/AchievementNotices.tsx");
  const { levelUnlocks, isAchievement, rewards, collectionOf } = require("../src/lib/rewards.ts");
  assert.ok(rewards.every(item => collectionOf(item.id)));
  assert.deepEqual(levelUnlocks(1), ["house-1"]);
  const natural = levelUnlocks(26).filter(id => !isAchievement(id));
  assert.deepEqual(natural, ["buddy-1", "theme-V", "board-V", "piece-V"]);
  const notices = { levels: [26], bots: {}, natural, settings: [{ id: "one", ids: ["theme-I", "piece-I"] }] };
  const { viewed, remaining } = splitVisit(notices, "Themes");
  assert.deepEqual(viewed.natural, ["theme-V"]);
  assert.deepEqual(viewed.settings[0].ids, ["theme-I"]);
  assert.deepEqual(remaining.settings[0].ids, ["piece-I"]);
  assert.deepEqual(remaining.levels, [26]);
  assert.deepEqual(splitVisit(remaining, "Achievements").remaining.natural, ["buddy-1", "board-V", "piece-V"]);
});

test("mixed deliveries remain unread until the last collection is visited", async t => {
  t.mock.method(require("../src/backend/lib/auth/withAuth.ts"), "withAuth", handler => handler);
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const { GET, POST } = require("../src/app/api/achievements/route.ts");
  const { change, emptyWorkspace } = require("../src/backend/lib/developer/actions.ts");
  const base = require("../src/lib/rewards.ts").presets["Fresh Account"];
  const real = change(emptyWorkspace(), base, { action: "rewards", ids: ["house-6", "theme-I", "piece-I"],
    mode: "Unlock", delivery: { unread: true, animation: false, sound: false, popup: true } });
  const owner = { role: "dev", developer: { real } };
  const player = { userId: "owner" };
  t.mock.method(Progress, "findOne", () => query({}));
  t.mock.method(User, "findById", () => query(owner));
  t.mock.method(User, "findOne", () => query(structuredClone(owner)));
  t.mock.method(User, "updateOne", async (filter, update) => {
    assert.equal(filter["developer.real.revision"], real.revision++);
    real.notices = update.$set["developer.real.notices"];
    return { matchedCount: 1 };
  });
  const visit = collection => POST({ json: async () => ({ collection, levels: [], bots: [], deliveries: [real.notices[0].id] }) }, player);
  await visit("Themes");
  assert.equal(real.notices[0].unread, true);
  assert.deepEqual(new Set(real.notices[0].pending), new Set(["house-6", "piece-I"]));
  await visit("Achievements");
  const data = await (await GET({}, player)).json();
  assert.equal(data.deliveries, undefined);
  assert.deepEqual(data.settings[0].ids, ["piece-I"]);
  await visit("Chess pieces");
  assert.equal(real.notices[0].unread, false);
  assert.ok(real.notices[0].readAt);
});

test("achievement inbox hides cosmetics and popup dismissal preserves collection markers", async t => {
  t.mock.method(require("../src/backend/lib/auth/withAuth.ts"), "withAuth", handler => handler);
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const { GET, POST } = require("../src/app/api/reward-inbox/route.ts");
  const { change, emptyWorkspace } = require("../src/backend/lib/developer/actions.ts");
  const base = require("../src/lib/rewards.ts").presets["Fresh Account"];
  const grant = { action: "rewards", mode: "Unlock", delivery: { unread: true, sound: false, popup: true, animation: true } };
  const mixed = change(emptyWorkspace(), base, { ...grant, ids: ["theme-I", "house-1"] });
  const real = change(mixed, base, { ...grant, ids: ["board-I"] });
  const player = { userId: "owner" };
  t.mock.method(User, "findOne", () => query({ developer: { real } }));
  const write = t.mock.method(User, "updateOne", async () => ({ matchedCount: 1 }));
  const { notices } = await (await GET({}, player)).json();
  assert.equal(notices.length, 1);
  assert.deepEqual(notices[0].ids, ["house-1"]);
  assert.deepEqual(notices[0].pending, ["house-1"]);
  const request = new Request("https://local.test/api/reward-inbox", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: notices[0].id }),
  });
  assert.equal((await POST(request, player)).status, 200);
  assert.deepEqual(write.mock.calls[0].arguments[1].$set, { "developer.real.notices.$.seen": true });
});
