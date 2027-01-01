/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { botMastery } = require("../src/lib/botMastery.ts");
const { bots } = require("../src/lib/bots.ts");

function game(id, format = "rapid", side = "white", bot = 0, result) {
  return {
    externalGameId: id, playerColor: side, timeClass: format,
    metadata: {
      [side === "white" ? "black" : "white"]: bots[bot].name,
      result: result ?? (side === "white" ? "1-0" : "0-1"),
    },
  };
}

test("badges unlock independently on the exact game, with separate opponents", () => {
  const [first, second] = botMastery([
    game("a", "untimed"), game("b", "rapid", "black"),
    game("other", "bullet", "white", 1), game("c", "blitz"),
    game("d", "bullet"), game("e"), game("f", "rapid", "white", 0, "0-1"),
  ]);
  assert.deepEqual(first.unlocked, ["a", "b", "e", "d", "c"]);
  assert.equal(first.legendaryGame, "e");
  assert.equal(second.legendaryGame, "");
  assert.deepEqual(first.progress, [5, 2, 5, 3, 5]);
  assert.deepEqual(second.unlocked, ["other"]);
});

test("a missing middle badge prevents an early unlock and later wins never re-award it", () => {
  const games = [game("1"), game("2", "bullet"), game("3", "blitz"), game("4"), game("5")];
  assert.equal(botMastery(games)[0].legendaryGame, "");
  games.push(game("both", "rapid", "black"), game("later"));
  assert.equal(botMastery(games)[0].legendaryGame, "both");
});

test("an earned card and crown survive deleting the games", async t => {
  const Game = require("../src/backend/models/Game.ts").default;
  const User = require("../src/backend/models/User.ts").default;
  const { loadMastery } = require("../src/backend/lib/games/loadMastery.ts");
  const games = [game("1"), game("2", "bullet", "black"), game("3", "blitz"), game("4"), game("5")];
  const legendaryBots = {};
  t.mock.method(Game, "find", () => ({
    select() { return this; }, sort() { return this; }, lean: async () => games,
  }));
  t.mock.method(User, "findById", () => ({
    select() { return this; }, lean: async () => ({ legendaryBots }),
  }));
  const writes = t.mock.method(User, "updateOne", async (filter, update) => {
    assert.equal(filter._id, "owner");
    legendaryBots[bots[0].id] = update.$set["legendaryBots." + bots[0].id];
  });
  await loadMastery("owner");
  games.length = 0;
  const [row] = await loadMastery("owner");
  assert.equal(row.legendaryGame, "5");
  assert.equal(row.unlocked.filter(Boolean).length, 5);
  assert.equal(writes.mock.callCount(), 1);
});

test("draws and losses reset streaks and repeated formats only count once", () => {
  for (const result of ["1/2-1/2", "0-1"]) {
    const [row] = botMastery([game("1"), game("2"), game("3", "rapid", "white", 0, result), game("4")]);
    assert.deepEqual(row.progress, [3, 1, 3, 1, 2]);
    assert.deepEqual(row.unlocked, ["1"]);
  }
});
