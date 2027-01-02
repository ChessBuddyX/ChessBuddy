/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { techniques } = require("../src/lib/techniques.ts");
const { practicePosition, replay } = require("../src/lib/techniqueGame.ts");
const { firstMoveResults } = require("../src/lib/endgameFirstMoves.ts");
const { openingTable, parseTable, preservingMove, withRepetitions } = require("../src/lib/endgameTablebase.ts");
const { reviewEndgameMove, explainEndgameMove } = require("../src/lib/endgameFeedback.ts");
const { lookupTable } = require("../src/app/components/learn/endgameLookup.ts");

const start = (id, i = 0) => practicePosition(techniques.find(t => t.id === id), i).fen;
const move = (fen, uci) => new Chess(fen).move(uci);

test("every opening has a complete set of legal Syzygy choices for its goal", () => {
  const covered = new Set();
  let total = 0, only = 0;
  for (const drill of techniques.filter(t => t.group === "endgames")) {
    for (let i = 0; i < drill.positions.length; i++) {
      const { fen } = practicePosition(drill, i);
      const table = openingTable(fen);
      const legal = new Chess(fen).moves({ verbose: true });
      const expected = drill.goal === "Win" ? "win" : "draw";
      assert.equal(table.outcome, expected, drill.id);
      assert.deepEqual([...table.moves.keys()].sort(), legal.map(m => m.lan).sort());
      assert.equal(table.moves.get(preservingMove(fen, table).lan), expected);
      const preserving = legal.filter(m => table.moves.get(m.lan) === expected);
      if (preserving.length === 1) only++;
      assert.ok(preserving.length > 0 && preserving.length < legal.length / 2);
      for (const m of preserving) {
        const review = reviewEndgameMove(table, m);
        assert.equal(review.mistake, false);
        assert.ok(review.explanation.length && !review.explanation.includes("undefined"));
      }
      const bad = legal.find(m => table.moves.get(m.lan) !== expected);
      const review = reviewEndgameMove(table, bad);
      assert.ok(review.mistake);
      assert.ok(review.explanation.includes(preservingMove(fen, table).san));
      total += legal.length;
      covered.add(fen);
    }
  }
  assert.equal(total, 2970);
  assert.equal(only, 217);
  assert.equal(covered.size, 240);
  assert.deepEqual(covered, new Set(Object.keys(firstMoveResults)));
});

test("reports a stalemate trap and the rook underpromotion that avoids it", () => {
  const fen = start("rook-underpromotion");
  const table = openingTable(fen);
  const mistake = reviewEndgameMove(table, move(fen, "b7b8q"));
  assert.equal(mistake.title, "Missed win");
  assert.equal(mistake.after, "draw");
  assert.match(mistake.explanation, /b8=R.*queen would stalemate.*Ka7/);
  const best = reviewEndgameMove(table, move(fen, "b7b8r"));
  assert.equal(best.title, "Only winning move");
  assert.equal(best.after, "win");
});

test("Black's missed draw and all equal Philidor alternatives use Black's perspective", () => {
  const fen = start("philidor");
  const table = openingTable(fen);
  const mistake = reviewEndgameMove(table, move(fen, "d8e8"));
  assert.equal(mistake.title, "Missed draw");
  assert.equal(mistake.after, "loss");
  assert.match(mistake.explanation, /Rh6.*rank.*c6/);
  const other = start("philidor", 1);
  for (const uci of ["c6g6", "c6b6", "c6a6"]) {
    const review = reviewEndgameMove(openingTable(other), move(other, uci));
    assert.equal(review.title, "Draw held");
    assert.equal(review.mistake, false);
  }
});

test("explains specific tactical and pawn changes on the resulting board", () => {
  for (const [id, pattern] of [
    ["knight-rook-fork", /give check and attack the rook/],
    ["queen-cross-check", /blocks the check and checks back/],
    ["bishop-interpose", /blocks the check/],
    ["breakthrough", /leaves the .*file/],
  ]) {
    const fen = start(id);
    assert.match(explainEndgameMove(preservingMove(fen, openingTable(fen))), pattern, id);
  }
});

function response(fen) {
  const table = openingTable(fen);
  const invert = { win: "loss", loss: "win", draw: "draw" };
  return { category: table.outcome, moves: [...table.moves].map(([uci, result]) => ({ uci, category: invert[result] })) };
}

test("Lichess child results are inverted exactly once for either side, including the 50-move rule", () => {
  for (const fen of [start("rook-underpromotion"), start("philidor")]) {
    const body = response(fen);
    assert.deepEqual(parseTable(fen, body), openingTable(fen));
    body.category = "maybe-win";
    assert.equal(parseTable(fen, body), null);
    body.category = "draw";
    body.moves.forEach((m, i) => { m.category = i % 2 ? "cursed-win" : "blessed-loss"; });
    assert.equal(parseTable(fen, body).outcome, "draw");
    body.category = "loss";
    body.moves.forEach(m => { m.category = "win"; });
    const table = parseTable(fen, body);
    assert.equal(preservingMove(fen, table), undefined);
    const review = reviewEndgameMove(table, move(fen, body.moves[0].uci));
    assert.equal(review.mistake, false);
    assert.equal(review.title, "Still losing");
  }
});

test("incomplete or uncertain probes cannot label a player mistake", () => {
  const fen = start("escort");
  const body = response(fen);
  for (const invalid of [null, {}, [], { ...body, category: "loss" },
    { ...body, moves: body.moves.slice(1) },
    { ...body, moves: body.moves.map(m => ({ ...m, uci: "e2e4" })) },
    { ...body, moves: [...body.moves.slice(1), body.moves[1]] },
    { ...body, moves: [{ ...body.moves[0], category: "unknown" }, ...body.moves.slice(1)] },
  ]) assert.equal(parseTable(fen, invalid), null);
});

test("threefold repetition adjusts only the move that repeats and leaves cached results intact", () => {
  const cycle = ["h5h6", "g2g1", "h6h5", "g1g2"];
  const game = replay(start("philidor"), [...cycle, ...cycle.slice(0, 3)]);
  const table = { outcome: "loss", moves: new Map([["g1g2", "loss"], ["g1g3", "loss"]]) };
  const adjusted = withRepetitions(table, game.fen(), game.history({ verbose: true }));
  assert.equal(adjusted.outcome, "draw");
  assert.equal(adjusted.moves.get("g1g2"), "draw");
  assert.equal(adjusted.moves.get("g1g3"), "loss");
  assert.equal(table.moves.get("g1g2"), "loss");
  game.move("g1g2");
  assert.ok(game.isThreefoldRepetition());
});

test("live lookup deduplicates, caches by clock, recovers from failure and backs off on rate limits", async t => {
  const fen = start("escort");
  const calls = [];
  let status = 200;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(url);
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    if (!status) throw Error("Offline");
    return Response.json(response(fen), { status });
  });
  const [first, second] = await Promise.all([lookupTable(fen), lookupTable(fen)]);
  assert.deepEqual(first, openingTable(fen));
  assert.equal(second, first);
  assert.equal(await lookupTable(fen), first);
  assert.equal(calls.length, 1);
  assert.equal(new URL(calls[0]).searchParams.get("fen").replaceAll("_", " "), fen);
  const later = fen.replace(/ \d+ \d+$/, " 7 38");
  status = 0;
  assert.equal(await lookupTable(later), null);
  status = 200;
  assert.deepEqual(await lookupTable(later), first);
  assert.equal(calls.length, 3);
  status = 429;
  assert.equal(await lookupTable(start("philidor")), null);
  assert.equal(await lookupTable(start("lucena")), null);
  assert.equal(calls.length, 4);
});
