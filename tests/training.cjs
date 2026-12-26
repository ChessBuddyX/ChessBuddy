/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { Chess } = require("chess.js");
const { Types } = require("mongoose");
const { personalCandidates, planHouses, housesSolved } = require("../src/backend/lib/training/personal.ts");
const { buildInsights } = require("../src/backend/lib/training/insights.ts");

const userId = String(new Types.ObjectId());
const gameId = String(new Types.ObjectId());
const now = new Date("2026-12-26T12:00:00Z");
function fixture() {
  const board = new Chess();
  const moves = ["f3", "e5", "g4", "Nc6"].map((san, index) => {
    const move = board.move(san);
    return { nodeId: "n" + index, ply: index + 1, beforeFen: move.before, uci: move.lan, move };
  });
  const event = { type: "offensive", nodeId: "n3", missedOpportunity: true, color: "b" };
  const counts = { mistake: 1, blunder: 0, inaccuracy: 2 };
  const empty = { moveCount: 0, accuracy: 0, counts: {} };
  const player = {
    accuracy: 70, counts,
    analysis: { tacticalPlay: { events: [event, { ...event, color: "w" }] },
      development: { sampledPositions: 2, score: 82, kingSafety: 90 },
      spaceControl: { sampledPositions: 0, score: 0 } },
    phases: { opening: { moveCount: 2, accuracy: 70, counts }, middlegame: empty, endgame: empty },
  };
  const review = {
    _id: new Types.ObjectId(), gameId, userId, depth: 20, playerColor: "black", reviewedAt: now,
    openingName: "Test opening: Example",
    black: player, white: { ...player, accuracy: 50 },
    moves: [
      { ply: 3, nodeId: "n2", classification: "mistake", expectedPointsLoss: 0.8, bestMoveUci: "e2e4",
        bestLineUci: ["e2e4"], alternativeLoss: 0.01, phase: "opening" },
      { ply: 4, nodeId: "n3", classification: "inaccuracy", expectedPointsLoss: 0.5, bestMoveUci: "d8h4",
        bestLineUci: ["d8h4"], phase: "opening" },
    ],
  };
  return { review, mainline: { moves } };
}

test("only the player's legal, clear best moves become exercises, including a missed mate from a legacy review", () => {
  const { review, mainline } = fixture();
  const [puzzle] = personalCandidates(review, mainline, { white: "Rival", black: "Sam" });
  assert.equal(puzzle.personal.white, "Rival");
  assert.equal(puzzle.personal.black, "Sam");
  assert.equal(puzzle.personal.played, "Nc6");
  assert.equal(puzzle.personal.best, "Qh4#");
  assert.equal(puzzle.fen, mainline.moves[3].beforeFen);
  assert.equal(puzzle.sideToMove, "b");
  assert.ok(puzzle.rating > 0);
  assert.deepEqual(puzzle.solutionMoves, ["d8h4"]);
  for (const playerColor of [undefined, "study", "white"]) {
    assert.deepEqual(personalCandidates({ ...review, playerColor }, mainline), []);
  }
  review.playerColor = "white";
  review.moves[0].alternativeLoss = 0.15;
  assert.deepEqual(personalCandidates(review, mainline), [], "a quiet move with no payoff is excluded");
  review.moves[0].bestLineUci = ["not-a-move"];
  assert.deepEqual(personalCandidates(review, mainline), []);
});

test("even depth-24 positions require comparison evidence for non-mating moves", () => {
  const { review, mainline } = fixture();
  review.playerColor = "white";
  review.depth = 24;
  const source = mainline.moves[2];
  const move = review.moves[0];
  delete move.alternativeLoss;
  move.bestLineUci = ["e2e4", "g8f6"];
  const event = {
    color: "w", nodeId: source.nodeId, ply: source.ply, fen: source.beforeFen, type: "accuracy",
    missedOpportunity: true, playedMoveUci: source.uci, bestMoveUci: move.bestMoveUci,
    bestLineUci: move.bestLineUci, evaluationLoss: 0.2,
  };
  review.white.analysis.tacticalPlay.events = [event];
  assert.deepEqual(personalCandidates(review, mainline), []);
  move.alternativeLoss = 0.001;
  assert.deepEqual(personalCandidates(review, mainline), []);
  event.fen = mainline.moves[0].beforeFen;
  assert.deepEqual(personalCandidates(review, mainline), []);
  event.fen = source.beforeFen;
  move.bestLineUci = event.bestLineUci = ["e2e4", "a1a8"];
  assert.deepEqual(personalCandidates(review, mainline), []);
});

test("a dev reload replaces outdated schemas before Mongoose can strip training fields", () => {
  const mongoose = require("mongoose");
  for (const [name, paths] of [
    ["GameReview", ["playerColor", "reviewedAt", "openingName", "moves.alternativeLoss"]],
    ["Puzzle", ["personal", "availableHouse"]],
    ["UserPuzzleProgress", ["personalSolves"]],
  ]) {
    const old = mongoose.model(name, new mongoose.Schema({ depth: Number }));
    const Model = require("../src/backend/models/" + name + ".ts").default;
    assert.notEqual(Model, old);
    for (const path of paths) assert.ok(Model.schema.path(path), path);
  }
});

test("three library houses separate personal exercises even across levels", () => {
  const base = Array.from({ length: 10 }, (_, i) => String(i));
  const options = ["a", "b", "c"].map((id) => ({ id, availableHouse: 4, rating: id === "c" ? 420 : 340 }));
  const first = planHouses(base, 0, 0, 0, options);
  assert.deepEqual(first, ["0", "1", "2", "a", "4", "5", "6", "b", "8", "9"]);
  assert.equal(planHouses(base, 10, 0, 8, options.slice(2))[1], "c");
  assert.equal(housesSolved({ rated: true, batchNumber: 2, completedPuzzleIds: ["a"] }), 11);
  assert.equal(planHouses(base, 10, 1, 0, [{ id: "a", availableHouse: 15, rating: 450 }])[4], "a");
  assert.deepEqual(planHouses(base, 0, 10, 0, options), base);
});

test("9 / 30 UTC review windows isolate side, skip study and empty phases, and compare with prior period", () => {
  const { review } = fixture();
  const reviews = [
    { ...review, result: "0-1" }, { ...review, playerColor: "study" }, { ...review, playerColor: undefined },
    { ...review, playerColor: "white", result: "0-1", reviewedAt: new Date("2026-12-17T23:59:59Z") },
    { ...review, reviewedAt: undefined, createdAt: new Date("2026-12-18T00:00:00Z") },
  ];
  const solves = [{ attempts: 1, hints: 0, solvedAt: now }, { attempts: 1, hints: 1, solvedAt: now }];
  const report = buildInsights(reviews, solves, 9, now);
  assert.equal(report.games, 2);
  assert.equal(report.delta, 20);
  assert.equal(report.daily[0].games, 1);
  assert.equal(report.daily[1].accuracy, null);
  assert.equal(report.phases[2].accuracy, null);
  assert.equal(report.missed, 2);
  assert.equal(report.firstTry, 1);
  assert.equal(report.personalSolved, 2);
  assert.equal(report.skills.length, 2);
  assert.equal(report.openings[0].name, "Test opening · Black");
  assert.equal(report.openings[0].moves, 4);
  const month = buildInsights(reviews, solves, 30, now);
  assert.equal(month.games, 3);
  assert.deepEqual(month.results, { wins: 1, draws: 0, losses: 1 });
  assert.equal(month.openings.length, 2);
  assert.equal(month.accuracy, 63.3);
  assert.equal(month.delta, null);

  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Performance = require("../src/app/(main)/dashboard/Performance.tsx").default;
  const html = renderToStaticMarkup(createElement(Performance, { report }));
  assert.match(html, /Attacking chances/);
  assert.match(html, /nodeId=n3/);
  assert.match(html, /Test opening · Black/);
});

test("Move selection keeps every position, including handled chances and repeated node IDs in different games", () => {
  const { review } = fixture();
  const position = {
    type: "accuracy", nodeId: "move 1", color: "b", missedOpportunity: true, ply: 2,
    fen: "6rk/6pp/7N/8/8/8/8/K7 b - - 0 31", evaluationLoss: 0.127,
    playedMoveUci: "g8f8", bestMoveUci: "g7h6",
  };
  review.black.analysis.tacticalPlay.events = [
    position, { ...position, nodeId: "two", missedOpportunity: false, evaluationLoss: 0 },
    { ...position, color: "w", nodeId: "opponent" },
  ];
  review.black.analysis.pieceActivity = { score: 83, sampledPositions: 6, mobility: 80, coordination: 84 };
  review.black.counts = { best: 1, mistake: 1, blunder: 0, inaccuracy: 0 };
  const reviews = [review, { ...review, gameId: "another-game" },
    { ...review, gameId: "earlier", reviewedAt: new Date("2026-12-10T10:00:00Z") }];
  const report = buildInsights(reviews, [], 9, now);
  assert.equal(report.moves, 4);
  assert.equal(report.counts.best, 2);
  assert.equal(report.bySide[0].accuracy, null);
  assert.equal(report.bySide[1].games, 2);
  assert.equal(report.skills.find((s) => s.label === "Piece activity").details[0].score, 80);
  assert.equal(report.tactics[0].events.length, 4);
  assert.equal(report.tactics[0].events[0].move, 31);
  assert.equal(report.tactics[0].events[0].loss, 12.7);
  assert.equal(report.daily.at(-1).tactics, 50);
  assert.equal(report.daily.at(-1).errors, 2);
  assert.equal(report.daily[0].tactics, null);
  assert.equal(buildInsights(reviews, [], 30, now).tactics[0].events.length, 6);
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Performance = require("../src/app/(main)/dashboard/Performance.tsx").default;
  const html = renderToStaticMarkup(createElement(Performance, { report }));
  assert.equal(html.match(/\?nodeId=/g).length, 4);
  assert.ok(html.includes("/games/another-game?nodeId=move%201"));
  assert.ok(html.includes("/games/" + gameId + "?nodeId=two"));
  assert.doesNotMatch(html, /nodeId=opponent|NaN|Infinity|6rk\/6pp/);
});

test("generation, assignment, ordered completion, replay and retirement share the owner's progress", async () => {
  const Puzzle = require("../src/backend/models/Puzzle.ts").default;
  const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  const { syncPersonalPuzzles } = require("../src/backend/lib/training/syncPersonalPuzzles.ts");
  const { review, mainline } = fixture();
  const catalog = require("../src/backend/lib/puzzles/village.json");
  const library = catalog.slice(0, 10).map((entry) => ({
    _id: new Types.ObjectId(), source: "library", externalId: entry.id,
    fen: entry.initialFen, solutionMoves: ["a2a3"], themes: [],
  }));
  const queue = { rated: true, batchNumber: 1, completedPuzzleIds: [], puzzleIds: library.map((p) => p._id) };
  const progress = { userId, practiceQueue: queue, personalSolves: [], totalSolved: 0, totalAttempted: 0 };
  const query = (result) => ({ ...result, select() { return this; }, sort() { return this; }, limit() { return this; }, lean: async () => result });
  Progress.findOne = () => query(progress);
  require("../src/backend/models/GameReview.ts").default.find = () => query([review]);
  let puzzle;
  Puzzle.find = (filter) => {
    if (filter.source === "library") return query(library);
    assert.equal(filter.userId, userId);
    const match = puzzle?.isActive && (!filter._id || filter._id.$in?.includes(puzzle._id) ||
      (filter._id.$nin && !filter._id.$nin.includes(puzzle._id)));
    return query(match ? [puzzle] : []);
  };
  Puzzle.updateOne = async (filter, { $set }) => {
    const created = !puzzle;
    puzzle = { _id: puzzle?._id ?? new Types.ObjectId(), ...filter, ...$set };
    await new Puzzle(puzzle).validate();
    return { upsertedCount: Number(created) };
  };
  Puzzle.updateMany = async (filter) => {
    if (!filter.sourceNodeId.$nin.includes(puzzle.sourceNodeId)) puzzle.isActive = false;
  };
  assert.equal((await syncPersonalPuzzles(review, mainline)).created, 1);
  assert.equal(puzzle.availableHouse, 4);
  assert.equal((await syncPersonalPuzzles({ ...review, depth: 24 }, mainline)).created, 0);
  assert.equal(puzzle.personal.depth, 24);
  require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
  require("../src/backend/lib/auth/withAuth.ts").withAuth = (handler) => handler;
  const { GET } = require("../src/app/api/puzzles/next/route.ts");
  const Review = require("../src/backend/models/GameReview.ts").default;
  const Game = require("../src/backend/models/Game.ts").default;
  Review.findOne = (filter) => {
    assert.equal(filter.userId, userId);
    assert.equal(filter.playerColor, null);
    return query({ gameId });
  };
  Game.findOne = (filter) => {
    assert.equal(filter.userId, userId);
    return query({ _id: gameId, metadata: { white: "A", black: "B" } });
  };
  const { POST } = require("../src/app/api/puzzles/[puzzleId]/complete/route.ts");
  Progress.updateOne = async (filter, update) => {
    assert.equal(filter.userId, userId);
    if (update.$set) queue.puzzleIds = update.$set["practiceQueue.puzzleIds"];
    if (update.$push) {
      queue.completedPuzzleIds.push(update.$addToSet["practiceQueue.completedPuzzleIds"]);
      progress.personalSolves.push(update.$push.personalSolves);
    }
    return { matchedCount: 1, modifiedCount: 1 };
  };
  Puzzle.findOne = async (filter) => filter.$or[1].userId === userId ? puzzle : null;
  const next = async () => (await GET({ nextUrl: new URL("https://example.test") }, { userId })).json();
  const complete = (id) => POST({ json: async () => ({ moves: ["d8h4"], attempts: 2, hints: 1 }) },
    { userId: id }, { params: Promise.resolve({ puzzleId: String(puzzle._id) }) });
  const level = await next();
  assert.equal(level.puzzles.length, 10);
  assert.deepEqual(level.unassigned, { gameId, title: "A vs B" });
  assert.equal(level.puzzles[3].personal.best, "Qh4#");
  assert.deepEqual(level.puzzles[3].lastMove, {from: "g2", to: "g4"});
  assert.equal(level.puzzles[3].initialFen, mainline.moves[2].beforeFen);
  assert.equal((await complete("someone-else")).status, 404);
  assert.equal((await complete(userId)).status, 409);
  queue.completedPuzzleIds.push(...queue.puzzleIds.slice(0, 3));
  assert.equal((await complete(userId)).status, 200);
  assert.equal((await complete(userId)).status, 200);
  assert.equal(progress.personalSolves.length, 1);
  assert.equal(progress.personalSolves[0].house, 4);
  assert.equal(progress.personalSolves[0].attempts, 2);
  assert.equal((await next()).puzzles[3].completed, true);
  await syncPersonalPuzzles({ ...review, playerColor: "study" }, mainline);
  assert.equal(puzzle.isActive, false);
  const retired = await next();
  assert.equal(retired.puzzles[3].personal, undefined);
  assert.equal(retired.completedCount, 4);
});

test("dashboard only includes the owner's available games and keeps raw engine lines private", async () => {
  const Game = require("../src/backend/models/Game.ts").default;
  const Review = require("../src/backend/models/GameReview.ts").default;
  const User = require("../src/backend/models/User.ts").default;
  const Puzzle = require("../src/backend/models/Puzzle.ts").default;
  const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
  require("../src/backend/lib/auth/withAuth.ts").withAuth = (handler) => handler;
  const { GET } = require("../src/app/api/dashboard/route.ts");
  const { review } = fixture();
  review.reviewedAt = new Date();
  const query = (data) => ({ lean: async () => data, select() { return this; }, sort() { return this; } });
  const owned = (data) => (filter) => {
    assert.equal(filter.userId, userId);
    return query(data);
  };
  Game.find = owned([{ _id: gameId, title: "Reviewed", metadata: { result: "0-1" } }]);
  Review.find = owned([review, { ...review, gameId: String(new Types.ObjectId()) }]);
  Progress.findOne = owned({ puzzleRating: 700, personalSolves: [] });
  User.findById = () => query({ username: "Sam" });
  Puzzle.find = owned([{ availableHouse: 44, rating: 740 }]);
  const response = await GET({}, { userId });
  const data = await response.json();
  assert.equal(data.windows[9].games, 1);
  assert.equal(data.windows[30].results.wins, 1);
  assert.equal(data.recent.length, 1);
  assert.equal(data.nextHouse, 44);
  assert.equal(data.rating, 700);
  assert.doesNotMatch(JSON.stringify(data), /bestLineUci|solutionMoves/);
});
