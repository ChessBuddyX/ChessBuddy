/* eslint-disable @typescript-eslint/no-require-imports */
// Optional integration suite. Supply mongodb-memory-server-core via NODE_PATH.
// Always use a fresh loopback database, never the application's connection URI.
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { ObjectId } = mongoose.Types;
const { ANALYSIS_VERSION } = require("../src/backend/lib/game-review/config.ts");
const { changeReview, saveTrainingRound, trainingData } = require("../src/backend/lib/training/skillProfile.ts");
const { deleteGame } = require("../src/backend/lib/games/deleteGame.ts");
const { updateGame } = require("../src/backend/lib/games/updateGame.ts");
const { appendLine, createInitialState } = require("../src/app/hooks/chess/useChessGame.ts");
const { default: Profile, RoundReceipt, LearnRevision } = require("../src/backend/models/UserSkillProfile.ts");
const Game = require("../src/backend/models/Game.ts").default;
const Review = require("../src/backend/models/GameReview.ts").default;
const Progress = require("../src/backend/models/LearnProgress.ts").default;
const { historyLimit } = require("../src/lib/learnTraining.ts");
const { rateRounds } = require("../src/lib/skillRatings.ts");
const { assessSkill } = require("../src/lib/skillInsights.ts");

function practice(focus = "offensive") {
  return { id: crypto.randomUUID(), focus, answers: ["one", "two", "three"].map((id, i) => ({ id, independent: i !== 1 })) };
}
function gameReview(userId, gameId, n = 1) {
  const event = {
    nodeId: "n6", color: "b", ply: 6, type: "defensive", missedOpportunity: true,
    fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
    bestMoveUci: "g7g6", playedMoveUci: "g8f6", evaluationLoss: .35,
  };
  return { userId, gameId, status: "completed", analysisVersion: ANALYSIS_VERSION,
    playerColor: "black", reviewedAt: new Date(1700000000000 + n * 1000),
    white: { analysis: { spaceControl: { sampledPositions: 3, score: 61 } } },
    black: { analysis: { tacticalPlay: { events: [event] }, pieceActivity: { sampledPositions: 4, score: 55 } } } };
}
let MongoMemoryServer;
try { ({ MongoMemoryServer } = require("mongodb-memory-server-core")); }
catch (error) { if (error.code !== "MODULE_NOT_FOUND") throw error; }

test("skill profile database", { skip: !MongoMemoryServer && "requires mongodb-memory-server-core" }, async t => {
  const server = await MongoMemoryServer.create();
  t.after(async () => { await mongoose.disconnect(); await server.stop(); });
  await mongoose.connect(server.getUri("skill_profile_test"));
  await Promise.all([Profile.init(), RoundReceipt.init(), LearnRevision.init(), Game.init(), Review.init(), Progress.init()]);

  await t.test("recommended game replays use the recorded previous move and skip stale positions", async () => {
    const owner = new ObjectId(), id = String(owner);
    const { state } = appendLine(createInitialState(), ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6"], 1);
    const game = await Game.create({ userId: owner, ...state });
    const review = gameReview(owner, game._id);
    review.moves = Array.from({ length: 6 }, (_, i) => ({ nodeId: "node-" + (i + 1) }));
    await Review.collection.insertOne(review);
    const get = async () => (await trainingData(id)).signals.find(s => s.focus === "defensive").examples[0];
    const example = await get();
    assert.equal(example.initialFen, state.nodes["node-5"].move.before);
    assert.deepEqual(example.lastMove, { from: "d1", to: "h5" });
    assert.equal((await get()).initialFen, example.initialFen);
    await Game.updateOne({ _id: game._id }, { $set: { "nodes.node-5.move.lan": "d1e2" } });
    await Profile.updateOne({ _id: owner }, { $unset: { recommendations: 1 } });
    const stale = await get();
    assert.equal(stale.initialFen, null);
    assert.equal(stale.lastMove, undefined);
  });

  await t.test("indexes isolate a player's due positions and prevent duplicate revision slots", async () => {
    const entry = { userId: new ObjectId(), focus: "activity", exerciseId: "piece-activity-1", dueAt: new Date(1000) };
    await LearnRevision.create(entry);
    await assert.rejects(LearnRevision.create({ ...entry, focus: "development" }), { code: 11000 });
    await LearnRevision.create({ ...entry, userId: new ObjectId() });
    await LearnRevision.create({ ...entry, exerciseId: "piece-activity-2", dueAt: new Date(3000) });
    const due = await LearnRevision.find({ userId: entry.userId, dueAt: { $lte: new Date(2000) } })
      .hint({ userId: 1, dueAt: 1 }).lean();
    assert.deepEqual(due.map(item => item.exerciseId), [entry.exerciseId]);
  });

  await t.test("recovers a review write, advances a due board once across tabs and retires it durably", async t => {
    const { scheduledBoard } = require("../src/lib/learnRevisions.ts");
    const owner = new ObjectId(), id = String(owner);
    const filter = { userId: owner, exerciseId: "loose-target-1" };
    const start = Date.now();
    t.mock.timers.enable({ apis: ["Date"], now: start });
    function attempt(review, independent = true) {
      const first = review ? scheduledBoard(review).exercise.id : filter.exerciseId;
      return { id: crypto.randomUUID(), focus: "offensive", answers: [
        { id: first, independent, ...(review && { reviewOf: review.exerciseId, reviewRound: review.lastRound }) },
        { id: "aim-at-h7-1", independent: true }, { id: "aim-at-h7-5", independent: true },
      ] };
    }
    const missed = attempt(undefined, false);
    const fail = t.mock.method(LearnRevision, "bulkWrite", async () => { throw Error("interrupted"); });
    await assert.rejects(saveTrainingRound(id, missed), /interrupted/);
    fail.mock.restore();
    const [left, right] = await Promise.all([trainingData(id), saveTrainingRound(id, missed)]);
    assert.deepEqual(left.revisions, right.revisions);
    assert.equal(left.practice.rounds, 1);
    assert.equal(left.revisions.length, 1);
    assert.equal(left.revisions[0].step, 0);
    assert.equal((await trainingData(String(new ObjectId()))).revisions.length, 0);
    assert.deepEqual((await saveTrainingRound(id, attempt(left.revisions[0]))).revisions, left.revisions);
    for (let step = 0; step < 4; step++) {
      t.mock.timers.setTime(start + [1, 3, 7, 30][step] * 86400000);
      const current = (await trainingData(id)).revisions[0];
      assert.equal(current.step, step);
      const next = attempt(current);
      await Promise.all([saveTrainingRound(id, next), saveTrainingRound(id, attempt(current))]);
      const loaded = await trainingData(id);
      assert.equal(loaded.rounds.at(-1).answers[0].reviewOf, filter.exerciseId);
      assert.equal(loaded.rounds.at(-1).answers[0].reviewRound, current.lastRound);
      assert.equal(loaded.revisions[0]?.step, step === 3 ? undefined : step + 1);
      assert.deepEqual((await saveTrainingRound(id, next)).revisions, loaded.revisions);
    }
    assert.deepEqual((await saveTrainingRound(id, missed)).revisions, []);
    assert.equal(await LearnRevision.countDocuments({ ...filter, dueAt: { $exists: true } }), 0);
    const restarted = await saveTrainingRound(id, attempt(undefined, false));
    assert.equal(restarted.revisions[0].step, 0);
    assert.equal(await LearnRevision.countDocuments(filter), 1);
  });

  await t.test("migrates all eligible games once, keeps the latest 30 for ranking and uses the cache", async t => {
    const owner = new ObjectId(), foreign = new ObjectId(), id = owner.toString();
    const games = Array.from({ length: 36 }, () => ({ _id: new ObjectId(), userId: owner }));
    games[35].userId = foreign;
    await Game.collection.insertMany(games);
    await Review.collection.insertMany([
      ...games.map((game, n) => gameReview(owner, game._id, n)),
      gameReview(owner, new ObjectId(), 99),
      { ...gameReview(owner, new ObjectId()), status: "pending" },
    ]);
    const [a, b] = await Promise.all([trainingData(id), trainingData(id)]);
    assert.deepEqual(a, b);
    assert.equal(a.reviewed, 30);
    assert.equal(a.games.reviewed, 35);
    assert.equal(a.games.byFocus.defensive.missed, 35);
    assert.equal(a.games.byFocus.activity.scoreSum, 35 * 55);
    assert.equal(a.recent.byFocus.defensive.missedGames, 30);
    assert.equal(assessSkill(a, "activity", Date.now()).status, "Weakness");
    assert.equal(a.signals[0].examples[0].sourceGameId, String(games[34]._id));
    assert.equal((await trainingData(foreign.toString())).games.reviewed, 0);
    t.mock.method(Review, "aggregate", () => { throw Error("unexpected review scan"); });
    assert.deepEqual(await trainingData(id), a);
    await saveTrainingRound(id, practice());
    const next = await trainingData(id);
    assert.equal(next.practice.rounds, 1);
    assert.deepEqual(next.signals, a.signals);
  });

  await t.test("backfills 6.5A ratings once and keeps concurrent snapshots after eviction", async () => {
    const owner = new ObjectId(), id = String(owner);
    const makeRound = () => ({ id: crypto.randomUUID(), focus: "offensive",
      answers: ["loose-target-1", "loose-target-5", "aim-at-h7-1"]
        .map((id, i) => ({ id, independent: i !== 1, mistakes: i === 1 ? 2 : 0, hint: i === 1 ? 1 : 0 })) });
    const rounds = Array.from({ length: historyLimit }, makeRound);
    const { practiceHistory } = require("../src/lib/learnTraining.ts");
    await Profile.collection.insertOne({ _id: owner, practice: practiceHistory(rounds), rounds, reviewRevision: 0 });
    const [a, b] = await Promise.all([trainingData(id), trainingData(id)]);
    assert.deepEqual(a.ratings, rateRounds(rounds));
    assert.deepEqual(b.ratings, a.ratings);
    assert.equal(a.ratings.offensive.history[0].finishedAt, undefined);
    const extra = [makeRound(), makeRound()];
    await Promise.all([...extra, ...extra].map(round => saveTrainingRound(id, round)));
    const updated = await trainingData(id);
    const saved = await Profile.findById(id).lean();
    assert.equal(updated.ratings.offensive.history.length, historyLimit + 2);
    assert.deepEqual(updated.ratings, rateRounds([...rounds, ...updated.rounds.slice(-2)]));
    assert.deepEqual(saved.ratings, updated.ratings);
    assert.equal(saved.rounds.at(-1).answers[1].mistakes, 2);
    assert.equal(saved.rounds.at(-1).answers[1].hint, 1);
    assert.deepEqual((await saveTrainingRound(id, rounds[0])).ratings, updated.ratings);
    assert.deepEqual((await trainingData(String(new ObjectId()))).ratings, {});
  });

  await t.test("imports saved rounds, handles concurrent tabs and remembers evicted IDs", async () => {
    const owner = new ObjectId(), id = String(owner);
    const old = Array.from({ length: historyLimit }, () => practice("activity"));
    await Progress.create({ _id: owner, completed: ["white-e4"], rounds: old });
    const first = await trainingData(id);
    assert.equal(first.practice.positions, historyLimit * 3);
    const additions = Array.from({ length: 5 }, () => practice());
    await Promise.all([...additions, ...additions].map(round => saveTrainingRound(id, round)));
    await saveTrainingRound(id, { ...old[0], focus: "defensive" });
    const saved = await trainingData(id);
    assert.equal(saved.rounds.length, historyLimit);
    assert.equal(saved.practice.rounds, historyLimit + 5);
    assert.equal(saved.practice.byFocus.offensive.independent, 10);
    assert.equal(saved.practice.byFocus.activity.positions, historyLimit * 3);
    assert.equal(saved.practice.byFocus.defensive, undefined);
    assert.equal(await RoundReceipt.countDocuments({ userId: owner }), 5);
    assert.ok(saved.rounds.at(-1).finishedAt);
    assert.deepEqual((await Progress.findById(id).lean()).completed, ["white-e4"]);
    assert.equal((await saveTrainingRound(new ObjectId().toString(), old[0])).practice.rounds, 1);
  });

  await t.test("mixed timing, per-skill ratings and library reviews survive retries and history eviction", async () => {
    const { library } = require("../src/backend/lib/puzzles/woodpecker.ts");
    const { sessionPuzzles } = require("../src/backend/lib/training/sessionPuzzles.ts");
    const { planOptions } = require("../src/app/(main)/learn/training/selection.ts");
    const { buildSession } = require("../src/app/(main)/learn/training/session.ts");
    const id = String(new ObjectId());
    const profile = await trainingData(id);
    const data = { ...profile, puzzles: sessionPuzzles(profile) };
    const plan = buildSession(planOptions(data, []), [], [], 10, "mixed");
    const used = [], answers = [];
    for (let i = 0; i < 10; i++) {
      const pick = plan.next(answers, used);
      used.push(pick);
      answers.push({ id: pick.exercise.id, focus: pick.focus, independent: !pick.puzzle, ms: 1001 });
    }
    const round = { id: crypto.randomUUID(), focus: answers[0].focus, mixed: true, answers };
    await Promise.all([saveTrainingRound(id, round), saveTrainingRound(id, round)]);
    const updated = await trainingData(id);
    assert.equal(updated.practice.rounds, 1);
    assert.equal(updated.practice.solveMs, 10010);
    assert.equal(updated.practice.timed, 10);
    assert.equal(updated.rounds[0].mixed, true);
    assert.deepEqual(updated.rounds[0].answers, answers);
    assert.deepEqual(updated.ratings, rateRounds(updated.rounds, {}, library));
    assert.equal(updated.revisions.length, used.filter(p => p.puzzle).length);
    assert.ok(updated.revisions.length > 0);
    for (let i = 0; i < historyLimit; i++) await saveTrainingRound(id, practice());
    const again = await saveTrainingRound(id, round);
    assert.equal(again.practice.rounds, 1 + historyLimit);
    assert.equal(again.practice.solveMs, 10010);
    assert.deepEqual(again.revisions, updated.revisions);
    const receipt = await RoundReceipt.findById(id + ":" + round.id).lean();
    assert.equal(receipt.solveMs, 10010);
    assert.equal(receipt.mixed, true);
  });

  await t.test("mastery survives later misses and the calendar finds archived rounds by owner and time", async () => {
    const owner = new ObjectId(), id = String(owner);
    const { pool, tracks, positionKey } = require("../src/lib/trainingCatalog.ts");
    const boards = new Map(pool.filter(pick => tracks.offensive.includes(pick.lessonId))
      .map(pick => [positionKey(pick.exercise), pick.exercise.id]));
    const ids = [...boards.values()];
    assert.ok(ids.length >= 9);
    const make = (i, independent) => ({ id: crypto.randomUUID(), focus: "offensive",
      answers: ids.slice((i % 3) * 3, (i % 3 + 1) * 3).map(id => ({ id, independent })) });
    const start = new Date();
    for (let i = 0; i < 6; i++) {
      const result = await saveTrainingRound(id, make(i, true));
      assert.deepEqual(result.mastered, i === 5 ? ["offensive"] : []);
    }
    for (let i = 0; i < 16; i++) await saveTrainingRound(id, make(i, false));
    const retained = await trainingData(id);
    assert.deepEqual(retained.mastered, ["offensive"]);
    assert.deepEqual((await trainingData(String(new ObjectId()))).mastered, []);
    const receipts = await RoundReceipt.find({ userId: owner, finishedAt: { $gte: start } })
      .hint({ userId: 1, finishedAt: -1 }).lean();
    assert.equal(receipts.length, 2);
    const { calendarDays } = require("../src/lib/trainingProgress.ts");
    const archive = receipts.map(row => ({ ...row, id: row._id.slice(25), finishedAt: row.finishedAt.toISOString() }));
    const totals = calendarDays(start, retained.rounds, archive);
    assert.equal(totals.reduce((sum, day) => sum + day.rounds, 0), 22);
    assert.equal(totals.reduce((sum, day) => sum + day.independent, 0), 18);
  });

  await t.test("old receipts supply a skill date without inventing which tactic was trained", async () => {
    const owner = new ObjectId(), id = String(owner);
    const first = new Date("2024-01-03T09:10:00.000Z");
    await RoundReceipt.create({ _id: id + ":" + crypto.randomUUID(), userId: owner, focus: "offensive",
      finishedAt: first, positions: 3, independent: 2 });
    await Profile.collection.insertOne({ _id: owner, practice: { rounds: 1, positions: 3, independent: 2, byFocus: {} },
      rounds: [], ratings: {}, reviewRevision: 0 });
    const { verification } = await trainingData(id);
    assert.equal(verification.length, 1);
    assert.equal(verification[0].focus, "offensive");
    assert.equal(verification[0].trainedAt, first.toISOString());
    assert.equal(verification[0].motif, undefined);
  });

  await t.test("verification follows the play date through imports, reanalysis, eviction and deletion", async t => {
    const owner = new ObjectId(), id = String(owner);
    const start = Date.now() - 1000000;
    t.mock.timers.enable({ apis: ["Date"], now: start });
    const make = async (offset, miss) => {
      const gameId = new ObjectId();
      await Game.collection.insertOne({ userId: owner, _id: gameId, playedAt: new Date(start + offset) });
      const doc = gameReview(owner, gameId, 100 - offset);
      const play = doc.black.analysis.tacticalPlay;
      const original = play.events[0];
      play.events = [1, 2].map(i => ({ ...original, nodeId: String(i), missedOpportunity: miss && i === 1,
        motifs: [{ line: "best", kind: "fork" }, { line: "reply", kind: "pin" }] }));
      await replace(doc);
      return doc;
    };
    const replace = doc => changeReview(id, String(doc.gameId), () =>
      Review.collection.replaceOne({ gameId: doc.gameId }, doc, { upsert: true }));
    const reports = async () => {
      const data = await trainingData(id);
      assert.equal(data.gameEvidence, undefined);
      assert.equal(data.trainingStarts, undefined);
      return data.verification.find(row => row.motif === "fork");
    };
    await make(-3, true);
    await make(-2, true);
    assert.equal(await reports(), undefined);
    const round = { id: crypto.randomUUID(), focus: "offensive", answers:
      ["set-up-a-fork-1", "aim-at-h7-1", "loose-target-1"].map(id => ({ id, independent: true })) };
    await saveTrainingRound(id, round);
    t.mock.timers.setTime(start + 10000);
    await make(3, false);
    await make(1, false);
    const second = await make(2, false);
    assert.equal((await reports()).status, "Gathering evidence");
    await make(-1, true);
    const report = await reports();
    assert.equal(report.status, "Improving");
    assert.equal(report.gain, 50);
    assert.equal(report.trainedAt, new Date(start).toISOString());
    assert.equal(report.before.games, 3);
    assert.equal(report.after.games, 3);
    await replace(second);
    assert.deepEqual(await reports(), report);
    await replace({ ...second, playerColor: "white" });
    assert.equal((await reports()).after.games, 2);
    await replace(second);
    for (let n = 0; n < historyLimit; n++) await saveTrainingRound(id, practice("activity"));
    assert.ok(await RoundReceipt.exists({ userId: owner, focus: "offensive" }));
    await saveTrainingRound(id, round);
    assert.deepEqual(await reports(), report);
    await Profile.updateOne({ _id: owner }, { $unset: { gameEvidence: 1 } });
    assert.deepEqual(await reports(), report);
    const fourth = await make(4, true);
    await make(5, true);
    assert.equal((await reports()).status, "Recurring");
    await deleteGame({ userId: id }, { params: Promise.resolve({ gameId: String(fourth.gameId) }) });
    assert.notEqual((await reports()).status, "Recurring");
    assert.equal((await reports()).after.games, 4);
    assert.deepEqual((await trainingData(String(new ObjectId()))).verification, []);
  });

  await t.test("reanalysis, a side change, a main-line edit and deletion replace the correct contribution", async () => {
    const owner = new ObjectId(), id = String(owner);
    const start = createInitialState();
    const game = await Game.create({ userId: owner, ...start });
    const gameId = String(game._id), ctx = { params: Promise.resolve({ gameId }) };
    const doc = gameReview(owner, game._id);
    await trainingData(id);
    const write = data => changeReview(id, gameId, () =>
      Review.collection.replaceOne({ gameId: game._id }, data, { upsert: true }));
    await write(doc);
    await write(doc);
    const saved = await Profile.findById(id).lean();
    assert.equal(saved.games.reviewed, 1);
    assert.equal(saved.games.byFocus.defensive.missed, 1);
    assert.equal(saved.recommendations, undefined);
    await write({ ...doc, playerColor: "white" });
    const white = await trainingData(id);
    assert.equal(white.games.byFocus.defensive, undefined);
    assert.equal(white.games.byFocus.space.scoreSum, 61);
    await write({ ...doc, playerColor: "study" });
    assert.equal((await trainingData(id)).games.reviewed, 0);
    await write(doc);
    const update = (__v, state) => updateGame({ json: async () => ({ __v, ...state, title: "New title" }) }, { userId: id }, ctx);
    assert.equal((await update(0, start)).status, 200);
    assert.equal((await trainingData(id)).games.reviewed, 1);
    const edited = appendLine(start, ["e2e4"], 1).state;
    assert.equal((await update(1, edited)).status, 200);
    assert.equal((await trainingData(id)).games.reviewed, 0);
    await write(doc);
    assert.equal((await trainingData(id)).reviewed, 1);
    assert.equal((await deleteGame({ userId: id }, ctx)).status, 200);
    const remaining = await trainingData(id);
    assert.deepEqual(remaining.games, { reviewed: 0, byFocus: {} });
    assert.deepEqual(remaining.signals, []);
  });

  await t.test("a cache fill during an overlapping write cannot put stale data back", async () => {
    const owner = new ObjectId(), id = String(owner);
    const game = await Game.create({ userId: owner, ...createInitialState() });
    await trainingData(id);
    await changeReview(id, String(game._id), async () => {
      assert.equal((await trainingData(id)).games.reviewed, 0);
      await Review.collection.insertOne(gameReview(owner, game._id));
    });
    assert.equal((await trainingData(id)).games.reviewed, 1);
    await assert.rejects(changeReview(id, String(game._id), async () => {
      await Review.collection.deleteOne({ gameId: game._id });
      throw Error("interrupted");
    }), /interrupted/);
    assert.equal((await trainingData(id)).games.reviewed, 0);
  });

  await t.test("simultaneous game and practice changes survive a snapshot rebuild", async () => {
    const owner = new ObjectId(), id = String(owner);
    const games = await Game.create([1, 2, 3].map(() => ({ userId: owner, ...createInitialState() })));
    await trainingData(id);
    await Promise.all([
      ...games.map(game => changeReview(id, String(game._id), () =>
        Review.collection.insertOne(gameReview(owner, game._id)))),
      saveTrainingRound(id, practice()),
    ]);
    const result = await trainingData(id);
    assert.equal(result.games.reviewed, 3);
    assert.equal(result.games.byFocus.defensive.missed, 3);
    assert.equal(result.practice.positions, 3);
    await Profile.updateOne({ _id: owner }, { $set: { analysisVersion: -1, "games.reviewed": 999 } });
    assert.deepEqual(await trainingData(id), result);
  });
});
