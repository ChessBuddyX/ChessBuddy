/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { detectMotifs, savedMotifs } = require("../src/backend/lib/game-review/analysis/tactical-play/motifs.ts");
const { createTacticalPlayAccumulator, addTacticalPlaySample, finalizeTacticalPlay } =
  require("../src/backend/lib/game-review/analysis/tactical-play/tacticalPlay.ts");
const { personalCandidates } = require("../src/backend/lib/training/personal.ts");
const { buildInsights } = require("../src/backend/lib/training/insights.ts");

const examples = {
  fork: ["4k3/7r/8/3N4/8/8/8/4K3", "d5f6", ["f6", "e8", "h7"]],
  pin: ["4k3/8/8/4n3/8/8/8/R5K1", "a1e1", ["e1", "e5", "e8"]],
  skewer: ["8/8/8/8/3k3q/8/R7/6K1", "a2a4", ["a4", "d4", "h4"]],
  discoveredAttack: ["4k3/8/8/8/4B3/8/8/4R1K1", "e4d5", ["e4", "e1", "e8"]],
  deflection: ["1r5k/3n4/1b3b2/8/8/8/8/1R3R1K", "b1b6 d7b6 f1f6", ["d7", "b6", "f6"]],
  overloadedDefender: ["7k/3n4/1b3b2/8/8/8/8/1R3R1K", "b1b6 d7b6 f1f6", ["d7", "b6", "f6"]],
  removingDefender: ["3r3k/3n4/5r2/8/6B1/8/8/5R1K", "g4d7 d8d7 f1f6", ["d7", "f6"]],
  zwischenzug: ["4k3/8/8/3p4/2P5/8/8/R6K", "a1e1 e8f7 c4d5", ["e1", "d5"], "d5"],
};

function line(placement, sequence, side = "w") {
  const board = new Chess(placement + " " + side + " - - 0 2");
  return sequence.split(" ").map((uci) => board.move(uci));
}

const flip = (s) => s.replace(/[1-8]/g, (digit) => String(9 - Number(digit)));
for (const [kind, [placement, pv, squares, previous]] of Object.entries(examples)) {
  test(kind + " has specific square evidence for either color", () => {
    const found = detectMotifs(line(placement, pv), "best", previous).find((item) => item.kind === kind);
    assert.deepEqual(found?.squares, squares);
    assert.ok(found.explanation.includes(squares[1]));
    const mirror = placement.split("/").reverse().join("/").replace(/[a-z]/gi, c =>
      c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase());
    const reversed = detectMotifs(line(mirror, flip(pv), "b"), "best", previous && flip(previous));
    assert.deepEqual(reversed.find((m) => m.kind === kind)?.squares.sort(), squares.map(flip).sort());
  });
}

test("false positives are rejected for blocked rays, unchanged pins and losing forks", () => {
  for (const [kind, board, pv] of [
    ["pin", "4k3/8/8/4n3/8/8/4R3/6K1", "e2e1"],
    ["skewer", "8/8/8/8/3kP2q/8/R7/6K1", "a2a4"],
    ["skewer", "8/8/8/6p1/3k3p/8/R7/6K1", "a2a4"],
    ["discoveredAttack", "4k3/8/4P3/8/4B3/8/8/4R1K1", "e4d5"],
    ["fork", "4k3/6br/8/3N4/8/8/8/4K3", "d5f6"],
  ]) {
    assert.ok(!detectMotifs(line(board, pv), "best").some((item) => item.kind === kind), kind);
  }
  const relative = detectMotifs(line("4q2k/8/8/4n3/8/8/8/R5K1", "a1e1"), "best");
  assert.match(relative.find((item) => item.kind === "pin").explanation, /Relative/);
});

test("en passant can uncover a rook attack through the two vacated squares", () => {
  const board = new Chess("8/8/8/R2Pp2k/8/8/8/6K1 w - e6 0 2");
  const patterns = detectMotifs([board.move("d5e6")], "best");
  assert.deepEqual(patterns.find((m) => m.kind === "discoveredAttack")?.squares, ["d5", "a5", "h5"]);
});

test("deflection needs a demonstrated payoff and overload needs a sole legal guard", () => {
  const [board, sequence] = examples.deflection;
  const pv = line(board, sequence);
  assert.ok(!detectMotifs(pv, "best").some((m) => m.kind === "overloadedDefender"));
  const pinnedRook = line("Rr5k/3n4/1b3b2/8/8/8/8/1R3R1K", sequence);
  assert.ok(detectMotifs(pinnedRook, "best").some((m) => m.kind === "overloadedDefender"));
  assert.deepEqual(detectMotifs(pv.slice(0, 2), "best"), []);
  const stillGuarded = line("5r1k/3n4/1b3b2/8/8/8/8/1R3R1K", sequence);
  assert.ok(!detectMotifs(stillGuarded, "best").some((m) => m.kind === "deflection"));
  const noGuard = line("3r3k/3b4/5r2/8/6B1/8/8/5R1K", "g4d7 d8d7 f1f6");
  assert.ok(!detectMotifs(noGuard, "best").some((m) => m.kind === "removingDefender"));
});

test("zwischenzug requires a forcing interruption of an available recapture", () => {
  const [board, sequence] = examples.zwischenzug;
  for (const [pv, previous] of [[sequence, undefined], [sequence, "c5"], ["a1b1 e8f7 c4d5", "d5"]]) {
    assert.ok(!detectMotifs(line(board, pv), "best", previous).some((m) => m.kind === "zwischenzug"));
  }
});

function eventFor(kind, played, extra = {}) {
  const [placement, pv, , previousCapture] = examples[kind];
  const best = pv.split(" ");
  const sample = { nodeId: "n", color: "w", ply: 1, fen: placement + " w - - 0 2",
    bestMoveUci: best[0], bestLineUci: best, bestScore: 250, bestMate: null,
    playedMoveUci: played || best[0], playedLineUci: played ? [played] : best,
    playedScore: played ? -50 : 250, playedMate: null, previousCapture, ...extra };
  const accumulator = createTacticalPlayAccumulator();
  addTacticalPlaySample(accumulator, sample);
  return finalizeTacticalPlay(accumulator, sample.color);
}

test("quiet pins count and a bad continuation or mismatched first move is not trusted", () => {
  const { events, successful } = eventFor("pin");
  assert.equal(successful, 1);
  assert.equal(events[0].motifs[0].kind, "pin");
  assert.equal(eventFor("pin", null, { bestMoveUci: "a1a2" }).opportunities, 0);
  assert.equal(eventFor("pin", null, { bestLineUci: ["a1e1", "a7a6"] }).opportunities, 0);
  assert.equal(eventFor("pin", null, { color: "b" }).opportunities, 0);
});

test("a fork in the opponent's reply is separate from a fork the player could play", () => {
  const result = eventFor("fork", "h8h7", {
    color: "b", fen: "4k2r/8/8/3N4/8/8/8/4K3 b - - 0 1",
    bestMoveUci: "e8d7", bestLineUci: ["e8d7"], playedLineUci: ["h8h7", "d5f6"],
  });
  assert.deepEqual(result.events[0].motifs.map(({kind, line}) => [kind, line]), [["fork", "reply"]]);
  const alternative = eventFor("fork", "d5f6", {
    bestMoveUci: "e1e2", bestLineUci: ["e1e2"], playedScore: 249,
  });
  assert.equal(alternative.events[0].motifs[0].line, "played");
});

test("multiple motifs count once, survive schema validation and feed practice and reporting", async () => {
  const tacticalPlay = eventFor("overloadedDefender", "b1b2");
  assert.equal(tacticalPlay.missed, 1);
  const event = tacticalPlay.events[0];
  assert.deepEqual(event.motifs.map((m) => m.kind), ["deflection", "overloadedDefender"]);
  assert.deepEqual(savedMotifs({ ...event, motifs: undefined }), event.motifs);
  const Review = require("../src/backend/models/GameReview.ts").default;
  const schema = Review.schema.path("white.analysis.tacticalPlay.events").schema;
  const Event = require("mongoose").model("TacticalTestEvent", schema);
  const doc = new Event(event);
  await doc.validate();
  assert.deepEqual(doc.toObject().motifs, event.motifs);
  const now = new Date();
  const counts = { mistake: 1, blunder: 0 };
  const review = { gameId: "a", reviewedAt: now, depth: 24, playerColor: "white", white: {
    accuracy: 55, counts, phases: { opening: {moveCount: 1, accuracy: 55, counts},
      middlegame: {moveCount: 0}, endgame: {moveCount: 0} }, analysis: { tacticalPlay },
  }, moves: [{ ...event, classification: "mistake", alternativeLoss: 0.2, expectedPointsLoss: 0.3, phase: "opening",
    puzzleChecks: [{move: "b1b6", alternative: "b1b2", score: 150, second: -50},
      {move: "f1f6", alternative: "f1f2", score: 150, second: -50}] }] };
  const report = buildInsights([review], [], 9, now);
  assert.equal(report.opportunities, 1);
  assert.equal(report.missed, 1);
  assert.deepEqual(report.tactics[0].events[0].motifs, ["deflection", "overloadedDefender"]);
  const [puzzle] = personalCandidates(review, { moves: [{nodeId: "n", ply: 1, beforeFen: event.fen, uci: "b1b2", move: {color: "w"}}] });
  assert.ok(puzzle.themes.includes("Overloaded defender"));
  assert.match(puzzle.personal.explanation, /knight/);
});
