/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { Types } = require("mongoose");
const { assessCombination, estimateRating } = require("../src/backend/lib/training/combination.ts");
const { planHouses, firstEligibleHouse, weaknessWeights } = require("../src/backend/lib/training/personal.ts");
const { afterMiss, afterRecall, repetitionsOf } = require("../src/backend/lib/training/repetition.ts");

const fen = "4k3/7q/8/3N4/8/8/PP6/1R2K3 w - - 0 1";
const fork = {
  bestMoveUci: "d5f6", bestLineUci: ["d5f6", "e8d8", "f6h7", "d8c7"],
  puzzleChecks: [
    { move: "d5f6", score: 961, alternative: "d5c3", second: 0 },
    { move: "f6h7", score: 901, alternative: "b1d1", second: 0 },
  ],
};

test("each decision needs a legal, distinct and sufficiently inferior second move", () => {
  const result = assessCombination(fen, fork);
  assert.equal(result.payoff, "material");
  assert.deepEqual(result.solution, ["d5f6", "e8d8", "f6h7"]);
  const capturingFork = fen.replace("/7q/8/", "/7q/5p2/");
  assert.deepEqual(assessCombination(capturingFork, fork).solution, result.solution);
  const [a, b] = fork.puzzleChecks;
  const pending = assessCombination(fen, { ...fork, puzzleChecks: [a] });
  assert.equal(new Chess(pending.nextFen).turn(), "w");
  for (const checks of [[{...a, second: 920}, b], [a, {...b, second: 889}],
    [a, {...b, alternative: b.move}], [a, {...b, alternative: "a7a8"}], [a, {...b, move: "b1d1"}]]) {
    assert.equal(assessCombination(fen, { ...fork, puzzleChecks: checks }), null);
  }
  assert.equal(assessCombination(fen, { ...fork, bestLineUci: ["d5f6", "e8e6", "f6h7"] }), null);
});

test("a sacrifice continues until mate and a hanging capture never proves a win", () => {
  const mate = assessCombination("5r1k/6pp/7N/3Q4/8/8/8/K7 w - - 0 1", {
    bestMoveUci: "d5g8", bestLineUci: ["d5g8", "f8g8", "h6f7"],
    puzzleChecks: [{move: "d5g8", score: 99998, alternative: "a1a2", second: -300}],
  });
  assert.equal(mate.payoff, "mate");
  assert.equal(mate.solution.length, 3);
  const exchange = {bestMoveUci: "d1d7", bestLineUci: ["d1d7"],
    puzzleChecks: [{move: "d1d7", score: 100, alternative: "d1d2", second: 0}]};
  assert.equal(assessCombination("3rk3/3p4/8/8/8/8/8/3Q2K1 w - - 0 1", exchange), null);
});

test("only an evidenced saving move qualifies as a quiet defense", () => {
  const record = { bestMoveUci: "g1f3", bestLineUci: ["g1f3", "b8c6"], evaluationAfterWhiteCp: -240,
    puzzleChecks: [{move: "g1f3", score: 0, alternative: "a2a3", second: -200}] };
  assert.equal(assessCombination(new Chess().fen(), record).payoff, "defense");
  assert.equal(assessCombination(new Chess().fen(), {...record, evaluationAfterWhiteCp: 0}), null);
});

test("difficulty increases with line length, branching, quiet moves and complexity", () => {
  const sample = { branches: [12], quiet: 0, payoff: "material" };
  const basic = estimateRating(sample, []);
  assert.ok(estimateRating({...sample, branches: [12, 12]}, []) > basic);
  assert.ok(estimateRating({...sample, branches: [40]}, []) > basic);
  assert.ok(estimateRating({...sample, quiet: 1}, []) > basic);
  assert.ok(estimateRating(sample, ["zwischenzug"]) > estimateRating(sample, ["fork"]));
});

test("high rated puzzles wait for the right level without blocking matching puzzles", () => {
  const base = Array.from({length: 10}, (_, i) => String(i));
  const options = [{id: "hard", rating: 1300, availableHouse: 4}, {id: "easy", rating: 340, availableHouse: 4}];
  const first = planHouses(base, 0, 0, 0, options);
  assert.equal(first[3], "easy");
  assert.ok(!first.includes("hard"));
  assert.equal(firstEligibleHouse(1300, 4), 101);
  assert.equal(firstEligibleHouse(1300, 111), null);
  assert.equal(planHouses(base, 100, 0, 96, options)[0], "hard");
  assert.deepEqual(planHouses(base, 90, 0, 0, options), base);
});

test("recurring missed motifs receive a larger priority bonus than isolated or opponent motifs", () => {
  const event = { color: "b", missedOpportunity: true,
    motifs: [{line: "best", kind: "fork"}, {line: "reply", kind: "skewer"}] };
  const review = {playerColor: "black", black: {analysis: {tacticalPlay: {events: [event]}}}};
  assert.deepEqual(weaknessWeights([review]), {});
  const weights = weaknessWeights([review, review, review, {...review, playerColor: "study"}]);
  assert.ok(weights.fork > 0);
  assert.equal(weights.skewer, undefined);
});

test("a missed puzzle returns on days 1, 3, 7 and 30, then retires or resets", async () => {
  const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  const id = String(new Types.ObjectId());
  const day = n => new Date(Date.UTC(2026, 0, 1 + n));
  let entry = afterMiss(day(0));
  const progress = new Progress({userId: new Types.ObjectId(), repetitions: {[id]: entry}});
  await progress.validate();
  assert.equal(repetitionsOf(progress).get(id).step, 0);
  assert.equal(afterRecall(entry, day(0)), entry);
  for (const n of [1, 3, 7, 30]) {
    assert.deepEqual(entry.dueAt, day(n));
    entry = afterRecall(entry, day(n));
  }
  assert.equal(entry, null);
  assert.deepEqual(afterRecall(afterMiss(day(0)), day(8)).dueAt, day(9));
  assert.equal(afterMiss(day(8)).step, 0);
});

test("wrong legal moves schedule a review, and recall requires the complete solution without advancing houses", async () => {
  const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  const Puzzle = require("../src/backend/models/Puzzle.ts").default;
  require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
  const User = require("../src/backend/models/User.ts").default;
  User.findById = () => ({ select() { return this; }, lean: async () => ({ trialDays: [] }) });
  const trialDays = new Set();
  User.updateOne = async (filter, update) => {
    assert.equal(filter._id, userId);
    trialDays.add(update.$addToSet.trialDays);
    return { matchedCount: 1 };
  };
  require("../src/backend/lib/auth/withAuth.ts").withAuth = (handler) => handler;
  const { POST } = require("../src/app/api/puzzles/repetition/route.ts");
  const puzzleId = String(new Types.ObjectId());
  const userId = String(new Types.ObjectId());
  const puzzle = {fen, solutionMoves: fork.bestLineUci.slice(0,3), source: "mistake"};
  const progress = {practiceQueue: {puzzleIds: [puzzleId], completedPuzzleIds: []}, repetitions: {}};
  Puzzle.findOne = filter => ({lean: async () => filter.$or[1].userId === userId ? puzzle : null});
  Progress.findOne = () => ({select: () => ({lean: async () => progress})});
  Progress.updateOne = async (filter, update) => {
    assert.equal(filter.userId, userId);
    const recall = !!filter["repetitions." + puzzleId + ".dueAt"];
    assert.deepEqual(Object.keys(update), recall ? ["$set", "$inc"] : ["$set"]);
    if (recall) {
      const today = new Date().toISOString().slice(0, 10);
      assert.deepEqual(update.$inc, {
        ["recallDays." + today]: 1,
        ["personalActivity." + puzzleId + ".recalls." + today]: 1,
      });
    }
    assert.deepEqual(Object.keys(update.$set), ["repetitions." + puzzleId]);
    progress.repetitions[puzzleId] = update.$set["repetitions." + puzzleId];
    return {matchedCount: 1};
  };
  const send = (mode, moves, owner = userId) => POST({json: async () => ({mode, puzzleId, moves})}, {userId: owner});
  assert.equal((await send("practice", ["d5c3"], "other")).status, 409);
  assert.equal((await send("practice", ["d5d8"])).status, 400);
  assert.equal((await send("practice", ["d5f6","e8d8","b1d1"])).status, 200);
  assert.equal((await send("recall", puzzle.solutionMoves)).status, 409);
  progress.repetitions[puzzleId].dueAt = new Date(0);
  assert.equal((await send("recall", ["d5f6"])).status, 400);
  assert.equal(trialDays.size, 0);
  assert.equal((await send("recall", puzzle.solutionMoves)).status, 200);
  assert.equal(progress.repetitions[puzzleId].step, 1);
  assert.equal((await send("recall", puzzle.solutionMoves)).status, 409);
  progress.repetitions[puzzleId].dueAt = new Date(0);
  assert.equal((await send("recall", ["d5c3"])).status, 200);
  assert.equal(progress.repetitions[puzzleId].step, 0);
  assert.deepEqual([...trialDays], [new Date().toISOString().slice(0, 10)]);
  assert.deepEqual(progress.practiceQueue.completedPuzzleIds, []);
});
