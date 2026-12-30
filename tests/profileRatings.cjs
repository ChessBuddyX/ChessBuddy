/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
require("../src/backend/lib/auth/withAuth.ts").withAuth = handler => handler;
const { POST } = require("../src/app/api/profile/ratings/route.ts");

const lookup = (site, username) => POST({ json: async () => ({ site, username }) });

test("only known sites and valid usernames can trigger a profile lookup", async t => {
  const fetch = t.mock.method(global, "fetch", async () => { throw new Error(); });
  assert.equal((await lookup("other", "player")).status, 400);
  assert.equal((await lookup("Lichess", " ")).status, 400);
  assert.equal((await lookup("Chess.com", "a/b")).status, 400);
  assert.equal(fetch.mock.calls.length, 0);
});

test("Chess.com returns current ratings only and excludes unrelated account information", async t => {
  const fetch = t.mock.method(global, "fetch", async () => Response.json({
    chess_rapid: { last: { rating: 1612 }, best: { rating: 1770 } },
    chess_daily: { last: { rating: 1332 } },
    chess_blitz: { last: { rating: "unknown" } },
    privateField: "unrelated",
  }));
  const response = await lookup("Chess.com", "TestPlayer");
  assert.equal(fetch.mock.calls[0].arguments[0], "https://api.chess.com/pub/player/testplayer/stats");
  assert.deepEqual(await response.json(), { ratings: { Rapid: 1612, Daily: 1332 } });
});

test("Lichess excludes unplayed modes and handles missing profiles", async t => {
  const fetch = t.mock.method(global, "fetch", async () => Response.json({
    perfs: { bullet: { games: 0, rating: 1500 }, classical: { games: 3, rating: 1700 } },
  }));
  const response = await lookup("Lichess", "Player_1");
  assert.equal(fetch.mock.calls[0].arguments[0], "https://lichess.org/api/user/Player_1");
  assert.deepEqual(await response.json(), { ratings: { Classical: 1700 } });
  fetch.mock.mockImplementation(async () => new Response(null, { status: 404 }));
  assert.equal((await lookup("Lichess", "unknown")).status, 404);
});

test("rate limits are surfaced and repeated Lichess requests wait a minute", async t => {
  const fetch = t.mock.method(global, "fetch", async () => new Response(null, { status: 429 }));
  const now = Date.now();
  const clock = t.mock.method(Date, "now", () => now);
  assert.equal((await lookup("Lichess", "busy")).status, 429);
  assert.equal((await lookup("Lichess", "player")).status, 429);
  assert.equal(fetch.mock.calls.length, 1);
  clock.mock.mockImplementation(() => now + 60_000);
  fetch.mock.mockImplementation(async () => Response.json({ perfs: {} }));
  assert.equal((await lookup("Lichess", "player")).status, 200);
  fetch.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  assert.equal((await lookup("Chess.com", "busy")).status, 429);
});
