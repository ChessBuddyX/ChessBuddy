/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { NextRequest } = require("next/server");
const { Types } = require("mongoose");
const { buildTraining, planOptions, independent } = require("../src/app/(main)/learn/training/selection.ts");
const { learnProfile } = require("../src/backend/lib/training/learnProfile.ts");
const { focuses, historyLimit } = require("../src/lib/learnTraining.ts");
const { GET, POST } = require("../src/app/api/learn/training/route.ts");
const { default: Profile, RoundReceipt, LearnRevision } = require("../src/backend/models/UserSkillProfile.ts");
const { ANALYSIS_VERSION } = require("../src/backend/lib/game-review/config.ts");
const { practiceHistory } = require("../src/lib/learnTraining.ts");
const { ratedExercise } = require("../src/lib/trainingCatalog.ts");
const Review = require("../src/backend/models/GameReview.ts").default;

const event = {
  nodeId: "node-6", color: "b", ply: 6, type: "defensive", missedOpportunity: true,
  fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
  bestMoveUci: "g7g6", playedMoveUci: "g8f6", evaluationLoss: .35,
};
function review(events = [event]) {
  return { status: "completed", playerColor: "black", gameId: new Types.ObjectId(),
    black: { analysis: { tacticalPlay: { events } } } };
}
const empty = { reviewed: 0, signals: [], rounds: [] };

test("review summaries count only the assigned player, deduplicate games and ignore study boards", () => {
  const own = review([event, { ...event, nodeId: "other", color: "w" }, event,
    { ...event, nodeId: "ok", missedOpportunity: false }]);
  const report = learnProfile([own, own, { ...review(), playerColor: "study" }, { ...review(), status: "failed" }]);
  assert.equal(report.reviewed, 1);
  assert.equal(report.signals[0].evidence, "1 of 2 chances missed");
  const [example] = report.signals[0].examples;
  assert.equal(example.sourceGameId, String(own.gameId));
  assert.equal(new Chess(example.fen).move(example.move).san, "g6");
  assert.match(example.explanation, /Nf6/);
  assert.equal(example.moveNumber, 3);
  const plan = buildTraining(report.signals[0], [], []);
  assert.equal(plan.first.exercise.id, example.id);
  assert.ok(plan.first.href.endsWith("/review"));
  const replayed = { focus: "defensive", answers: [{ id: example.id, independent: true }] };
  assert.notEqual(buildTraining(report.signals[0], [], [replayed]).first.exercise.id, example.id);
  replayed.answers[0].independent = false;
  assert.equal(buildTraining(report.signals[0], [], [replayed]).first.exercise.id, example.id);
});

test("repeated missed motifs guide the related lesson without counting opponent replies", () => {
  const chance = { ...event, type: "offensive", motifs: [
    { kind: "pin", line: "reply" }, { kind: "fork", line: "best" }, { kind: "fork", line: "best" },
  ] };
  const [signal] = learnProfile([review(), review([chance]), review([chance])]).signals;
  assert.equal(signal.focus, "offensive");
  assert.equal(signal.motif, "fork");
  assert.match(signal.evidence, /Fork × 2/);
  assert.equal(signal.examples.length, 1);
  const plan = buildTraining(signal, [], []);
  assert.ok(plan.lesson.href.endsWith("lesson=set-up-a-fork"));
  assert.equal(plan.next([{ id: plan.first.exercise.id, independent: false }], [plan.first]).lessonId, "set-up-a-fork");
});

test("invalid examples cannot reach the board, and skill scores need samples", () => {
  const item = review([{ ...event, bestMoveUci: "c1c8" }]);
  Object.assign(item.black.analysis, {
    development: { sampledPositions: 0, score: 1, kingSafety: 1 },
    pieceActivity: { sampledPositions: 3, score: 55 },
    spaceControl: { sampledPositions: 4, score: 92 },
  });
  const { signals } = learnProfile([item]);
  assert.deepEqual(signals.map(item => item.focus).sort(), ["activity", "defensive"]);
  assert.equal(signals.find(item => item.focus === "defensive").examples.length, 0);
  assert.match(signals.find(item => item.focus === "activity").evidence, /55/);
});

test("a critical endgame mistake supplies a legal game exercise without tactical tags", () => {
  const item = review([]);
  item.black.phases = { endgame: { moveCount: 9, accuracy: 60 } };
  item.criticalMoments = [{ nodeId: "n1", fen: "7k/8/8/8/8/8/p7/7K b - - 0 1", sideToMove: "black", moveUci: "h8h7", ply: 1 }];
  item.moves = [{ nodeId: "n1", classification: "blunder", phase: "endgame", bestMoveUci: "a2a1q", expectedPointsLoss: .46 }];
  const [signal] = learnProfile([item]).signals;
  assert.equal(signal.focus, "endgame");
  assert.equal(signal.examples[0].move, "a2a1q");
});

test("each focus has three distinct playable positions at every response path", () => {
  const options = planOptions(empty, []);
  assert.deepEqual(new Set(options.map(item => item.focus)), new Set(focuses));
  for (const signal of options) {
    for (let path = 0; path < 8; path++) {
      const used = [];
      const answers = [];
      const plan = buildTraining(signal, [], []);
      for (let i = 0; i < 3; i++) {
        const pick = plan.next(answers, used);
        const { id, fen, move } = pick.exercise;
        assert.match(id, /^[a-z0-9-]{1,80}$/);
        assert.equal(ratedExercise(signal.focus, id).level, pick.level);
        assert.equal(new Chess(fen).move(move).lan, move);
        assert.ok(!used.some(other => other.exercise.fen === fen));
        used.push(pick);
        answers.push({ id, independent: Boolean(path & (1 << i)) });
      }
    }
  }
});

test("unaided solves raise difficulty, hints lead to guided practice, and course progress is respected", () => {
  const [offence] = planOptions(empty, []);
  const plan = buildTraining(offence, [], []);
  const pick = ok => plan.next([{ id: plan.first.exercise.id, independent: ok }], [plan.first]);
  assert.equal(pick(true).exercise.strategy.stage, "Test");
  assert.equal(pick(false).exercise.strategy.stage, "Study");
  const round = { focus: offence.focus, answers: [plan.first, pick(true), pick(false)].map(p => ({ id: p.exercise.id, independent: true })) };
  assert.equal(independent(round), 3);
  assert.ok(buildTraining(offence, [], [round]).first.level > plan.first.level);
  assert.notEqual(buildTraining(offence, [plan.first.exercise.id], []).first.exercise.id, plan.first.exercise.id);
  assert.equal(planOptions(empty, ["rescue-1"])[0].focus, "defensive");
  assert.equal(buildTraining({ focus: "defensive", examples: [] }, ["rescue-1"], []).lesson.lessonId, "rescue");
});

test("a perfect round makes room for a different focus unless a new game needs attention", () => {
  const profile = learnProfile([review(), review([{ ...event, type: "offensive" }])]);
  const signal = profile.signals[0];
  const round = { focus: signal.focus, answers: [signal.examples[0].id, "spot-danger-1", "spot-danger-5"]
    .map(id => ({ id, independent: true })) };
  const data = { ...profile, rounds: [round] };
  assert.equal(planOptions(data, [])[0].focus, profile.signals[1].focus);
  signal.examples.push({ ...signal.examples[0], id: "another-game" });
  assert.equal(planOptions(data, [])[0].focus, signal.focus);
});

test("the API filters removed games, bounds history, scopes updates and rejects forged credit", async t => {
  t.mock.method(require("next/server"), "connection", async () => {});
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const userId = new Types.ObjectId().toString();
  t.mock.method(require("../src/backend/lib/auth/getAuthUser.ts"), "getAuthUser", async () => ({ userId }));
  const sample = review();
  const profile = { _id: new Types.ObjectId(userId), rounds: [], practice: practiceHistory([]), reviewRevision: 0 };
  t.mock.method(Profile, "findById", id => { assert.equal(id, userId); return { lean: async () => profile }; });
  t.mock.method(Review, "aggregate", pipeline => {
    const filter = pipeline[0].$match;
    assert.equal(String(filter.userId), userId);
    assert.equal(filter.status, "completed");
    assert.equal(filter.analysisVersion, ANALYSIS_VERSION);
    assert.deepEqual(filter.playerColor.$in, ["white", "black"]);
    assert.equal(String(pipeline.find(stage => stage.$lookup).$lookup.pipeline[0].$match.userId), userId);
    assert.deepEqual(pipeline.at(-1).$match, { "owned.0": { $exists: true } });
    return { cursor: () => [sample] };
  });
  t.mock.method(Profile.collection, "findOneAndUpdate", async (filter, update) => {
    assert.equal(String(filter._id), userId);
    if (update.$push) {
      assert.equal(filter["practice.rounds"], profile.practice.rounds);
      assert.equal(update.$push.rounds.$slice, -historyLimit);
      profile.rounds.push(...update.$push.rounds.$each);
    }
    // Mirror the plain objects returned by MongoDB for Mongoose maps on lean reads.
    Object.assign(profile, JSON.parse(JSON.stringify(update.$set)));
    return profile;
  });
  t.mock.method(RoundReceipt, "exists", async () => false);
  t.mock.method(LearnRevision, "find", filter => {
    assert.equal(String(filter.userId), userId);
    return { sort: () => ({ lean: async () => [] }) };
  });
  t.mock.method(LearnRevision, "bulkWrite", async operations => {
    assert.ok(operations.every(op => String(op.updateOne.filter.userId) === userId));
  });
  const url = "https://local.test/api/learn/training";
  const response = await GET(new NextRequest(url));
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal((await response.json()).reviewed, 1);
  assert.equal((await GET(new NextRequest(url, { headers: { cookie: "cb-guest=1" } }))).status, 401);
  const send = (value, headers = {}) => POST(new NextRequest(url, {
    method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(value),
  }));
  const round = { id: crypto.randomUUID(), focus: "offensive",
    answers: ["loose-target-1", "loose-target-5", "aim-at-h7-1"].map(id => ({ id, independent: true })) };
  assert.equal((await send({ ...round, completed: ["white-e4"] })).status, 400);
  assert.equal((await send({ ...round, answers: round.answers.slice(1) })).status, 400);
  assert.equal((await send(round, { "sec-fetch-site": "cross-site" })).status, 400);
  for (const invalid of [{ hint: 2 }, { mistakes: 1 }, { mistakes: -2 }, { hint: 3 }, { rating: 2090 },
    { independent: false, hint: 0, mistakes: 0 }, { id: "unknown-1" }, { id: "escort-1" },
    { reviewOf: "unknown-1", reviewRound: 1 }, { reviewOf: "aim-at-h7-1", reviewRound: 1 },
    { reviewOf: "loose-target-5", reviewRound: 1 }, { reviewOf: "loose-target-1" },
    { id: "loose-target-3" }, { dueAt: "2026-12-30" }]) {
    assert.equal((await send({ ...round, answers: [{ ...round.answers[0], ...invalid }, ...round.answers.slice(1)] })).status, 400);
  }
  const result = await send(round);
  assert.equal(result.status, 200);
  const saved = await result.json();
  assert.ok(saved.rounds[0].finishedAt);
  assert.equal(saved.verification[0].status, "Gathering evidence");
  assert.equal(saved.verification[0].trainedAt, saved.rounds[0].finishedAt);
  assert.equal(saved.gameEvidence, undefined);
  assert.equal((await send({ ...round, verification: [] })).status, 400);
  assert.ok(saved.ratings.offensive.rating > 1000);
  assert.deepEqual(saved.practice, practiceHistory([round]));
  assert.deepEqual(await (await send(round)).json(), saved);
  const assisted = { ...round, id: crypto.randomUUID(), answers: round.answers.map(a =>
    ({ ...a, independent: false, hint: 1, mistakes: 2 })) };
  const next = await (await send(assisted)).json();
  assert.equal(next.ratings.offensive.history.length, 2);
  assert.equal(next.practice.byFocus.offensive.positions, 6);
  assert.equal(next.revisions.length, 3);
  assert.ok(next.ratings.offensive.rating < saved.ratings.offensive.rating);
  const { buildSession } = require("../src/app/(main)/learn/training/session.ts");
  const training = { ...empty, ...next };
  for (const length of [5, 10]) {
    const plan = buildSession(planOptions(training, []), [], training.rounds, length, "mixed");
    const used = [], answers = [];
    for (let i = 0; i < length; i++) {
      const pick = plan.next(answers, used);
      used.push(pick);
      answers.push({ id: pick.exercise.id, focus: pick.focus, independent: true, ms: 2000 });
    }
    assert.ok(used.some(p => p.puzzle));
    const mixed = { id: crypto.randomUUID(), mixed: true, focus: answers[0].focus, answers };
    const changed = patch => ({ ...mixed, answers: [{ ...answers[0], ...patch }, ...answers.slice(1)] });
    for (const input of [{ ...mixed, mixed: false }, { ...mixed, answers: answers.slice(1) },
      changed({ ms: -5 }), changed({ ms: 1.5 }), changed({ focus: "outside" }), changed({ id: "lib-xxxxx" }),
      changed({ id: answers[1].id, focus: answers[1].focus })]) assert.equal((await send(input)).status, 400);
    const result = await send(mixed);
    assert.equal(result.status, 200);
    const updated = await result.json();
    assert.equal(updated.rounds.at(-1).answers.length, length);
    assert.deepEqual(updated, await (await send(mixed)).json());
    assert.equal(updated.practice.solveMs, length === 5 ? 10000 : 30000);
    assert.equal(updated.practice.timed, length === 5 ? 5 : 15);
  }
  const at = Date.now() - 500;
  profile.trainingStarts.skewer = { at, focus: "punishment" };
  profile.gameEvidence.skewer = [5, 4, 3, 2, 1, -1, -2, -3].map(n => ({
    id: String(new Types.ObjectId()), at: at + n, opportunities: 2, missed: n > 0 && n < 4 ? 0 : 1,
  }));
  const refreshed = await (await GET(new NextRequest(url))).json();
  assert.equal(refreshed.verification[0].status, "Recurring");
  const plan = buildSession(planOptions(refreshed, []), [], refreshed.rounds, 3, "punishment");
  assert.ok(plan.first.puzzle.themes.includes("skewer"));
  const used = [], answers = [];
  for (let i = 0; i < 3; i++) {
    const pick = plan.next(answers, used);
    used.push(pick);
    answers.push({ id: pick.exercise.id, focus: pick.focus, independent: true });
  }
  const targeted = { id: crypto.randomUUID(), focus: "punishment", answers };
  const responseAfterTraining = await send(targeted);
  assert.equal(responseAfterTraining.status, 200);
  const afterTraining = await responseAfterTraining.json();
  assert.deepEqual(afterTraining.verification[0], refreshed.verification[0]);
  assert.equal(profile.completed, undefined);
});
