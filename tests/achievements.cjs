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
