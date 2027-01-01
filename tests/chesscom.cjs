/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");
const Game = require("../src/backend/models/Game.ts").default;
const { getMainline } = require("../src/backend/lib/games/getMainline.ts");
const { parseGame, latestGames } = require("../src/backend/lib/games/chesscom/api.ts");
const { archivedBoard } = require("../src/backend/lib/games/chesscom/game.ts");
require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
require("../src/backend/lib/auth/withAuth.ts").withAuth = handler => handler;
require("../src/backend/models/User.ts").default.findById = () => ({
  select() { return this; }, lean: async () => ({ trialDays: [] }),
});
const { POST } = require("../src/app/api/games/chesscom/route.ts");

function fixture(i, color = "white") {
  const white = color === "white" ? "Sample" : "Rival";
  const black = color === "white" ? "Rival" : "Sample";
  return {
    url: "https://www.chess.com/game/live/" + i, rules: "chess", time_control: "180+2",
    time_class: "blitz", end_time: 1700000000 + i,
    white: { username: white, rating: 1234, result: "resigned" },
    black: { username: black, rating: 1300, result: "win" },
    pgn: '[Event "Live Chess"]\n[White "' + white + '"]\n[Black "' + black +
      '"]\n[Result "0-1"]\n\n1. e4 {[%clk 0:02:59]} 1... c5 2. Nf3 d6 0-1',
  };
}

function mockPublicApi(t) {
  const records = Array.from({length: 106}, (_, i) => fixture(i, i % 2 ? "black" : "white"));
  const months = ["2026/11", "2026/12"];
  t.mock.method(global, "fetch", async (url) => {
    const base = url.startsWith("https://api.chess.com/pub/player/rival/") ? "https://api.chess.com/pub/player/rival" : "https://api.chess.com/pub/player/sample";
    assert.ok(url.startsWith(base));
    const path = url.slice(base.length);
    if (path === "/games/archives") return Response.json({archives: months.map((m) => base + "/games/" + m)});
    if (path === "/games/2026/12") return Response.json({games: records.slice(99)});
    if (path === "/games/2026/11") return Response.json({games: records.slice(0, 99)});
    throw new Error("Unexpected archive");
  });
  return records;
}

test("newest games across months, all four picker sizes and side detection", async (t) => {
  mockPublicApi(t);
  for (const count of [10, 20, 50, 100]) {
    const rows = (await latestGames("Sample", count)).map(({summary}) => summary);
    assert.equal(rows.length, count);
    assert.equal(rows[0].id, "live/105");
    assert.equal(rows[0].side, "black");
    assert.equal(rows[0].result, "Win");
    assert.equal(rows[1].side, "white");
    assert.equal(rows[1].result, "Loss");
    assert.equal(rows.at(-1).id, "live/" + (106-count));
    assert.ok(!JSON.stringify(rows).includes("pgn"));
  }
});

test("only matching completed standard games replay into saved boards with clock comments", async () => {
  const sample = fixture(12);
  for (const invalid of [{rules:"chess960"}, {pgn:""}, {pgn:'[Result "*"]'}, {url:"https://example.org/game/live/12"}]) {
    assert.equal(parseGame({...sample,...invalid}, "sample"), null);
  }
  assert.equal(parseGame(sample, "other"), null);
  const source = parseGame(sample, "sAmPlE");
  const board = archivedBoard(source);
  const doc = new Game(board);
  await doc.validate();
  const mainline = getMainline(doc.nodes);
  assert.deepEqual(mainline.moves.map(m => m.uci), ["e2e4","c7c5","g1f3","d7d6"]);
  assert.equal(doc.playerColor, undefined);
  assert.equal(doc.currentNodeId, "root");
  assert.equal(doc.metadata.result, "0-1");
  assert.equal(doc.metadata.whiteRating, 1234);
  assert.equal(doc.metadata.blackRating, 1300);
  delete sample.white.rating;
  delete sample.black.rating;
  sample.pgn = '[WhiteElo "1543"]\n[BlackElo "?"]\n' + sample.pgn;
  const fallback = archivedBoard(parseGame(sample, "sample"));
  assert.equal(fallback.metadata.whiteRating, 1543);
  assert.equal(fallback.metadata.blackRating, undefined);
  assert.deepEqual(doc.metadata.clocks, { "node-1": 179 });
  assert.throws(() => archivedBoard({...source,pgn:sample.pgn.replace("e4","e5")}));
  assert.ok(Game.schema.indexes().some(([keys, options]) => keys.userId && keys.externalGameId && options.unique));
});

test("review side comes from the linked Chess.com name, even on old imports or an opponent's archive", () => {
  const { detectSide, accountsKey, readAccounts } = require("../src/app/chessProfiles.ts");
  const board = archivedBoard(parseGame(fixture(12, "black"), "sample"));
  const legacy = { ...board, playerColor: "black" };
  assert.equal(detectSide(legacy, "  rIVaL "), "white");
  assert.equal(detectSide(board, "Sample"), "black");
  for (const name of [undefined, "", "  ", "Riva", "Guest"]) {
    assert.equal(detectSide(legacy, name), undefined);
  }
  assert.equal(detectSide({ ...board, metadata: { white: "Guest", black: "guest" } }, "Guest"), undefined);
  assert.equal(detectSide({ ...board, source: "pgn" }, "rival"), "white");
  assert.equal(detectSide({ ...legacy, source: "bot" }, "rival"), "black");
  assert.equal(detectSide({ ...legacy, source: "manual" }, "Guest"), undefined);
  assert.equal(detectSide({ ...legacy, source: "manual" }, "Rival"), "white");
  const account = { name: "Rival", ratings: {}, sample: false, hidden: ["Username"] };
  const original = Object.getOwnPropertyDescriptor(global, "localStorage");
  try {
    Object.defineProperty(global, "localStorage", { configurable: true, value: { getItem: key =>
      key === "chessbuddy.profile.owner.accounts" ? JSON.stringify({
        "Chess.com": account, Lichess: { ...account, name: "Sample" },
      }) : null } });
    const read = username => readAccounts(accountsKey(username))["Chess.com"]?.name;
    assert.equal(detectSide(legacy, read("owner")), "white");
    assert.equal(detectSide(legacy, read("other")), undefined);
  } finally {
    if (original) Object.defineProperty(global, "localStorage", original);
    else delete global.localStorage;
  }
});

test("imported names follow their colors when the board flips", async () => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  require.extensions[".css"] = () => {};
  // The test loader uses CommonJS while the board library exposes ESM components.
  const path = require.resolve("react-chessboard");
  const previous = require.cache[path];
  require.cache[path] = { loaded: true, exports: await import("react-chessboard") };
  try {
    const Board = require("../src/app/components/chess/ChessBoard.tsx").default;
    const { metadata } = archivedBoard(parseGame(fixture(12, "black"), "sample"));
    const render = (boardOrientation, playerNames) => renderToStaticMarkup(
      createElement(Board, { boardOrientation, playerNames, captureHistory: [] }),
    );
    assert.match(render("black", metadata), />Rival<.*>\(1234\)<.*>Sample<.*>\(1300\)</s);
    assert.match(render("white", metadata), />Sample<.*>\(1300\)<.*>Rival<.*>\(1234\)</s);
    assert.match(render("white"), />Black<.*>White</s);
  } finally {
    if (previous) require.cache[path] = previous;
    else delete require.cache[path];
  }
});

test("any username can be searched without a profile and imports stay scoped to the owner", async t => {
  const records = mockPublicApi(t);
  const boards = [];
  const query = value => ({select() {return this;}, lean: async () => value});
  t.mock.method(Game, "find", filter => query(boards.filter(b => b.userId === filter.userId &&
    filter.externalGameId.$in.includes(b.externalGameId))));
  t.mock.method(Game, "create", async board => {
    if (boards.some(b => b.userId === board.userId && b.externalGameId === board.externalGameId)) {
      throw Object.assign(new Error("Duplicate"), {code: 11000});
    }
    boards.push(board);
  });
  const userId = String(new Types.ObjectId());
  const other = String(new Types.ObjectId());
  const post = async (body, id = userId) => (await POST({ json: async () => body }, {userId:id})).json();
  const search = {action:"search",username:"sample",limit:20};
  const first = await post(search);
  assert.equal(first.games.length,20);
  assert.doesNotMatch(JSON.stringify(first), /rating|playerId|pgn|profile/i);
  assert.equal(first.games[0].side,"black");
  const second = await post({...search, username:"Rival"});
  assert.equal(second.games[0].side,"white");
  assert.equal(boards.length,0);
  await assert.rejects(post({...search,limit:30}), {statusCode:400});
  await assert.rejects(post({...search,action:"save"}), {statusCode:400});
  const pick = {...search,action:"import",ids:["live/105","live/103","live/105"]};
  await assert.rejects(post({...pick,ids:["live/3"]}), {statusCode:409});
  const results = await Promise.all([post(pick),post(pick)]);
  assert.equal(results[0].imported+results[1].imported,2);
  assert.equal((await post(pick)).skipped,2);
  assert.equal(boards[0].playerColor, undefined);
  for (const board of boards) {
    assert.equal(board.metadata.white, "Rival");
    assert.equal(board.metadata.black, "Sample");
  }
  assert.deepEqual(boards.map(b => b.externalGameId).sort(),["live/103","live/105"]);
  records.push(fixture(106));
  delete boards[0].metadata.whiteRating;
  const backfill = t.mock.method(Game, "bulkWrite", async updates => {
    assert.deepEqual(updates, [{ updateOne: {
      filter: { userId, source: "chesscom", externalGameId: boards[0].externalGameId },
      update: { $set: { "metadata.whiteRating": 1234 } }, timestamps: false,
    } }]);
    boards[0].metadata.whiteRating = 1234;
  });
  const refreshed = await post({...search,limit:10});
  assert.equal(backfill.mock.callCount(), 1);
  assert.equal(refreshed.games[0].id,"live/106");
  assert.equal(refreshed.games[1].imported,true);
  assert.equal(boards.length,2);
  boards.splice(0,1);
  assert.equal((await post(search)).games.filter((g) => g.imported).length,1);
  assert.equal((await post({...pick,username:"Rival"},other)).imported,2);
  assert.equal(boards.at(-1).playerColor, undefined);
  assert.equal(boards.length,3);
});

test("the external service can return a missing archive or throttle requests", async t => {
  const lookup = () => POST({json: async () => ({action:"search", username:"noone",limit:10})}, {userId:"1"});
  let status = 404;
  t.mock.method(global,"fetch",async () => new Response(null,{status}));
  await assert.rejects(lookup(), {statusCode:404});
  status = 429;
  await assert.rejects(lookup(), {statusCode:429});
});
