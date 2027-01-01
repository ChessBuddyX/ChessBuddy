/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
require.extensions[".css"] = mod => { mod.exports = {}; };
const assert = require("node:assert/strict");
const test = require("node:test");
const { Chess } = require("chess.js");
const { Types } = require("mongoose");
const { personalCandidates, planHouses, housesSolved } = require("../src/backend/lib/training/personal.ts");
const { buildInsights } = require("../src/backend/lib/training/insights.ts");
const { dailyTraining } = require("../src/backend/lib/training/dailyTraining.ts");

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
    ["GameReview", ["playerColor", "reviewedAt", "breakdownLocked", "openingName", "moves.alternativeLoss"]],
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

test("Study only records an active day while leaving reports, skills, weaknesses and drills unchanged", () => {
  const { reviewDay } = require("../src/backend/lib/access.ts");
  const { review } = fixture();
  const study = { ...fixture().review, playerColor: "study", gameId: "study", result: "1-0" };
  study.black.analysis.spaceControl = { sampledPositions: 12, score: 1, centralControl: 1 };
  study.black.analysis.pieceActivity = { sampledPositions: 12, score: 2 };
  assert.equal(reviewDay(study), "2026-12-26");
  assert.equal(reviewDay({ ...study, reviewedAt: null, createdAt: now }), "2026-12-26");
  assert.equal(reviewDay({ ...study, reviewedAt: null }), undefined);
  assert.equal(reviewDay({ ...study, playerColor: undefined }), undefined);
  assert.equal(reviewDay(review), "2026-12-26");
  for (const days of [9, 30, 90]) {
    const previous = { ...study, reviewedAt: new Date(now.getTime() - days * 86400000) };
    for (const played of [[], [review]]) {
      const games = [...played, study, previous];
      const report = buildInsights(games, [], days, now);
      assert.deepEqual(report, buildInsights(played, [], days, now));
      assert.deepEqual(dailyTraining(games, report, now), dailyTraining(played, report, now));
    }
  }
});

test("opponent scores, mistakes, tactics and clocks never enter either player's report or drills", () => {
  for (const side of ["white", "black"]) {
    const other = side === "white" ? "black" : "white";
    const { review, mainline } = fixture();
    review.playerColor = side;
    review.result = side === "white" ? "1-0" : "0-1";
    const player = review[side];
    const own = mainline.moves.find(m => m.move.color === side[0]);
    player.analysis = {
      development: { sampledPositions: 2, score: 84, kingSafety: 91 },
      pieceActivity: { sampledPositions: 2, score: 78 },
      spaceControl: { sampledPositions: 2, score: 89 },
      tacticalPlay: { events: [{ type: "offensive", ply: own.ply, nodeId: own.nodeId,
        color: side[0], missedOpportunity: true, evaluationLoss: 0.2, motifs: [{ kind: "pin", line: "best" }] }] },
    };
    review.moves = mainline.moves.map(({ ply, nodeId }) => ({ ply, nodeId, phase: "opening", classification: "best" }));
    review.clocks = { [own.nodeId]: 50 };
    const opponent = structuredClone(review[other]);
    const before = buildInsights([review], [], 30, now);
    const drills = dailyTraining([review], before, now);
    assert.equal(before.accuracy, player.accuracy);
    assert.equal(before.results.wins, 1);
    assert.equal(before.daily.at(-1).errors, 1);
    assert.equal(before.bySide.find(item => item.side === other).games, 0);
    assert.deepEqual(before.skills.map(skill => skill.score), [78, 84, 89, 91]);
    assert.deepEqual(before.patterns.map(row => row.kind), ["pin"]);
    assert.equal(before.pressure.normal.moves, 1);

    opponent.accuracy = 2;
    opponent.counts.blunder = 7;
    opponent.phases.opening.accuracy = 3;
    opponent.analysis.spaceControl = { sampledPositions: 10, score: 4 };
    opponent.analysis.pieceActivity = { sampledPositions: 10, score: 5 };
    review[other] = opponent;
    for (const move of review.moves) {
      const source = mainline.moves[move.ply - 1];
      if (source.move.color !== other[0]) continue;
      move.classification = "blunder";
      move.evaluationBeforeWhiteCp = -600;
      review.clocks[move.nodeId] = 5;
      (review.criticalMoments ??= []).push({ nodeId: move.nodeId, sideToMove: other, fen: source.beforeFen });
      player.analysis.tacticalPlay.events.push({ type: "defensive", color: other[0], ply: move.ply,
        nodeId: move.nodeId, missedOpportunity: true, motifs: [{ kind: "fork", line: "best" }] });
    }
    const after = buildInsights([review], [], 30, now);
    assert.deepEqual(after, before);
    assert.deepEqual(dailyTraining([review], after, now), drills);
  }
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
  const { Opportunities } = require("../src/app/(main)/dashboard/Tactics.tsx");
  const moves = renderToStaticMarkup(createElement(Opportunities, { category: report.tactics[0], games: new Map() }));
  assert.match(moves, /nodeId=n3/);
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
  const { Opportunities } = require("../src/app/(main)/dashboard/Tactics.tsx");
  const html = renderToStaticMarkup(createElement(Opportunities, { category: report.tactics[0], games: new Map() }));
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
  const User = require("../src/backend/models/User.ts").default;
  User.findById = () => query({ trialDays: [] });
  User.updateOne = async () => ({ matchedCount: 1 });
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

test("90 days compares prior games, recurring patterns, opening results and sustained leads for Black", () => {
  const { review } = fixture();
  const game = (id, age, cp, result, missed) => ({
    ...review, result, gameId: id, reviewedAt: new Date(now - age * 86400000),
    moves: cp.map((evaluationBeforeWhiteCp, i) => ({ ply: i + 1, nodeId: "n" + i, evaluationBeforeWhiteCp })),
    black: { ...review.black, analysis: { tacticalPlay: { events: [{
      ...review.black.analysis.tacticalPlay.events[0], missedOpportunity: missed,
      motifs: [{ kind: "fork", line: "best" }, { kind: "fork", line: "best" }, { kind: "pin", line: "reply" }],
    }] } } },
  });
  const report = buildInsights([
    game("a", 0, [0,-301,-320,-310,-340,-400], "0-1", true),
    game("b", 89, [0,-400,-200,-500], "1-0", true),
    game("c", 18, [0,321,300,340], "0-1", false),
    game("d", 20, [0,-300,-300,-300], "1/2-1/2", false),
    game("e", 21, [0,-301,-301,-301], "*", false),
    game("f", 90, [0], "1-0", false), game("g", 180, [0], "1-0", true),
  ], [], 90, now);
  assert.equal(report.daily.length, 90);
  assert.equal(report.games, 5);
  assert.equal(report.prior.games, 1);
  assert.deepEqual(report.conversion, { eligible: 4, wins: 1, losses: 0, draws: 1, behind: 1, comebacks: 1 });
  assert.deepEqual(report.patterns, [{ kind: "fork", missed: 2, total: 5, games: 2, rate: 40, previousRate: 0 }]);
  assert.equal(report.openings[0].wins, 2);
  assert.equal(report.openings[0].losses, 1);
  assert.equal(report.openings[0].draws, 1);
  assert.equal(report.indicators.radar.find(s => s.label === "Endgame").score, null);
});

test("opening repertoire links the most frequent mistake to the position before the move", () => {
  const { review, mainline } = fixture();
  review.moves = mainline.moves.map(({nodeId, ply}) => ({nodeId, ply, phase:"opening", classification:"mistake"}));
  const fen = mainline.moves[3].beforeFen;
  review.criticalMoments = [{nodeId:"n3", sideToMove:"black", fen}];
  const report = buildInsights([review, {...review, gameId:"other",
    criticalMoments: [{nodeId:"n3", sideToMove:"black", fen:fen.split(" ").slice(0,4).join(" ") + " 2 4"}]}], [], 9, now);
  assert.deepEqual(report.openings[0].example, {gameId, nodeId:"n2", games:2, move:2});
  assert.equal(report.tactics[0].events[0].beforeNodeId, undefined);
  assert.ok(!JSON.stringify(report).includes(fen));
});

test("clock pressure uses the mover's previous clock, skips missing stamps and respects starting turn", () => {
  const { review } = fixture();
  review.firstTurn = "b";
  review.moves = Array.from({length:9}, (_,i) => ({
    nodeId: "m" + i, ply: i + 1, classification: i === 4 ? "blunder" : "mistake",
  }));
  review.clocks = { m0: 35.5, m1: 10, m2: 30, m3: 100, m6: 0 };
  const report = buildInsights([review, {...review, timeClass:"daily"}, {...review, clocks:undefined}], [], 9, now);
  assert.deepEqual(report.pressure, {
    games: 1, normal: {moves: 1, mistakes: 1, blunders: 0}, low: {moves: 2, mistakes: 1, blunders: 1},
  });
});

test("PGN clock annotations stay attached to the correct node even across variations", async () => {
  const { parse } = await import("@echecs/pgn");
  const { buildVariationTreeFromPgn } = require("../src/backend/lib/games/pgn/buildVariationTreeFromPgn.ts");
  const [parsed] = parse('[TimeControl "180+2"]\n\n1. e4 {[%clk 0:02:59.1]} (1. d4 {[%clk 0:02:49]}) e5 2. Nf3 {[%clk 0:00:28]} *');
  const game = buildVariationTreeFromPgn(parsed);
  assert.equal(game.timeControl, "180+2");
  const bySan = Object.fromEntries(Object.values(game.nodes).filter(n => n.move).map(n => [n.move.san, game.metadata.clocks[n.id]]));
  assert.deepEqual(bySan, {e4:179.1, d4:169, e5:undefined, Nf3:28});
});

test("daily training rotates actual missed positions, skips opponents and study reviews, and keeps fixed goals", () => {
  const { review, mainline } = fixture();
  review.moves = mainline.moves.map(({nodeId, ply}) => ({nodeId, ply, phase:"opening", classification:"best"}));
  review.black.analysis.tacticalPlay.events = ["pin","fork"].map((kind,i) => ({
    type:"offensive", nodeId:"n"+(i*2+1), ply:i*2+2, color:"b", missedOpportunity:true,
    evaluationLoss:0.14, motifs:[{kind,line:"best"}],
  }));
  const reviews = [review, {...review, gameId:"study", playerColor:"study"}, {...review, gameId:"unassigned", playerColor:null}];
  const report = buildInsights(reviews, [], 30, now);
  const tasks = dailyTraining(reviews, report, now);
  assert.equal(tasks.length, 2);
  assert.deepEqual(tasks.map(t=>t.href).sort(), ["/games/"+gameId+"?nodeId=n0","/games/"+gameId+"?nodeId=n2"]);
  assert.ok(tasks.some(t=>t.reason.includes("Pin")));
  assert.ok(tasks.some(t=>t.reason.includes("Fork")));
  assert.deepEqual(tasks, dailyTraining(reviews,report,new Date("2026-12-26T23:59:59Z")));
  const tomorrow = dailyTraining(reviews,report,new Date("2026-12-27T00:00:00Z"));
  assert.notDeepEqual(tasks.map(t=>t.name).sort(),tomorrow.map(t=>t.name).sort());
  const { Plan } = require("../src/app/(main)/dashboard/Overview.tsx");
  const html = require("react-dom/server").renderToStaticMarkup(require("react").createElement(Plan, {data:{
    activity:[{date:"2026-12-26", daily:true, practice:2, personal:1, games:1}],
    training:tasks.map((task,slot) => ({ ...task, slot, done:false })), due:2,
  }}));
  assert.match(html, /Solve the daily puzzle/);
  assert.match(html, /Complete 3 houses · 3\/3/);
  assert.match(html, /Revisit 2 due puzzles/);
  assert.match(html, /2 of 5/);
  assert.doesNotMatch(html, /Mark complete|Tick the square/);
  assert.doesNotMatch(html, /Review one of your games/);
});

test("daily training targets the player's clock and skill weaknesses without repeating a position", () => {
  const { review, mainline } = fixture();
  review.black.analysis.tacticalPlay.events = [];
  review.black.analysis.development.kingSafety = 39;
  review.moves = mainline.moves.map(({nodeId, ply}) => ({
    nodeId, ply, phase:"opening", classification:ply>2?"blunder":"best",
  }));
  review.clocks = {n0: 4, n1: 15};
  const report = buildInsights([review], [], 30, now);
  const tasks = [0,1,2].flatMap(i => dailyTraining([review],report,new Date(now.getTime()+i*86400000)));
  assert.ok(tasks.some(t=>t.reason.includes("15s left") && t.href.endsWith("nodeId=n2")));
  assert.ok(tasks.some(t=>t.reason.includes("King safety") && t.href.endsWith("/review")));
  assert.ok(!tasks.some(t=>t.reason.includes("4s left") || t.href.endsWith("nodeId=n1")));
  for(let i=0;i<tasks.length;i+=2) assert.notEqual(tasks[i].href,tasks[i+1].href);
});

test("daily training uses rotating warmups without inventing mistakes for a new user", () => {
  const report = buildInsights([], [], 90, now);
  const tasks = dailyTraining([],report,now);
  assert.deepEqual(tasks.map(t=>t.href),["/puzzles?tab=daily","/puzzles?tab=practice"]);
  assert.notDeepEqual(tasks,dailyTraining([],report,new Date(now.getTime()+86400000)));
  const assisted = dailyTraining([],{...report,personalSolved:5,firstTry:2},now);
  assert.ok(assisted.some(t=>t.reason.includes("2 of 5")));
});

test("Daily trends locks both count options after expiry, even with a previously loaded full report", t => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { Trend } = require("../src/app/(main)/dashboard/Charts.tsx");
  const { restrictInsights } = require("../src/backend/lib/training/insights.ts");
  const report = buildInsights([fixture().review], [], 9, now);
  const render = () => renderToStaticMarkup(createElement(Trend, { report }));
  const full = render();
  assert.doesNotMatch(full, /role="menuitemradio"[^>]* disabled=""|aria-label="Locked"/);
  const menuItems = (html, label) => {
    const menu = html.match(new RegExp('role="menu" aria-label="' + label + '".*?</div>'))[0];
    return menu.match(/<button[^>]*role="menuitemradio".*?<\/button>/g);
  };
  assert.equal(menuItems(full, "Graph metric").length, 4);
  const dates = menuItems(full, "Inspect day");
  assert.equal(dates.length, 9);
  assert.match(dates[8], /aria-checked="true".*Dec 26 · 70%/);
  assert.match(full, /1 game · 1 error/);
  const checkLocks = html => {
    const items = menuItems(html, "Graph metric");
    assert.equal(items.length, 4);
    assert.match(items[0], /aria-checked="true".*Accuracy/);
    assert.match(items[1], /Tactical success/);
    assert.doesNotMatch(items[0] + items[1], /disabled=""/);
    assert.match(items[2], /disabled="".*Mistakes &amp; blunders.*aria-label="Locked"/);
    assert.match(items[3], /disabled="".*Games reviewed.*aria-label="Locked"/);
    assert.match(html, /70%/);
    assert.doesNotMatch(html, /1 game|1 error/);
  };
  const access = t.mock.method(require("../src/app/AccessSession.tsx"), "useAccess", () => ({ limited: true }));
  checkLocks(render());
  access.mock.restore();
  restrictInsights(report);
  checkLocks(render());
});

test("Profile links straight to each review with the matchup, date and depth and no editing controls", () => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { RecentReviews } = require("../src/app/(main)/dashboard/Profile.tsx");
  const reviews = [
    { id: "6b2fa4b5f18b7da6c11f8767", title: "Prabhdeep16 vs Jahelell", opponent: "Jahelell",
      day: "2026-12-26", depth: 24, opening: "Sicilian Defense: Bowdler Attack", side: "white", outcome: "wins", accuracy: 76.6 },
    { id: "other", title: "Knight vs Bishop", day: "2026-12-23", depth: 20, side: "study", accuracy: null },
  ];
  const html = renderToStaticMarkup(createElement(RecentReviews, { reviews }));
  assert.match(html, /href="\/games\/6b2fa4b5f18b7da6c11f8767\/review".*Prabhdeep16 vs Jahelell.*↗.*Dec 26 · Depth 24.*Sicilian Defense: Bowdler Attack.*Win.*76\.6%/);
  assert.match(html, /href="\/games\/other\/review".*Knight vs Bishop.*Dec 23 · Depth 20.*Study/);
  assert.doesNotMatch(html, /<(details|summary|select|button)\b|Regenerate puzzles/);
});

test("Profile heatmap counts all activity types and keeps dates off the blocks", () => {
  const { activityStats, volume } = require("../src/app/(main)/dashboard/profileData.ts");
  const days = [{ games: 1 }, { practice: 2 }, { personal: 1 }, {}, { daily: true }, { recalls: 1 }, { studyReviews: 2 }]
    .map((day, i) => ({ date: "2026-12-0" + (i + 1), games: 0, studyReviews: 0, practice: 0, personal: 0, recalls: 0, daily: false, ...day }));
  assert.deepEqual(days.map(volume), [1, 2, 1, 0, 1, 1, 2]);
  assert.equal(volume({ ...days.at(-1), games: 1 }), 3);
  assert.deepEqual(activityStats(days), { active: 6, streak: 3, best: 3 });
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { ActivityHeatmap } = require("../src/app/(main)/dashboard/ProfileInsights.tsx");
  const html = renderToStaticMarkup(createElement(ActivityHeatmap, { days }));
  assert.equal(html.match(/<button [^>]*data-heat=[^>]*><\/button>/g).length, days.length);
  assert.match(html, /aria-label="Dec 2, 2 activities"/);
  assert.match(html, /aria-label="Dec 7, 2 activities"/);
  assert.match(html, />2 study reviews</);
  assert.doesNotMatch(html, />0 games reviewed</);
});

test("Profile compares partial scores without treating missing skills as zero", () => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { SkillRadar, ImprovementReport } = require("../src/app/(main)/dashboard/ProfileInsights.tsx");
  const report = buildInsights([fixture().review], [], 30, now);
  const radar = renderToStaticMarkup(createElement(SkillRadar, { report }));
  const improvement = renderToStaticMarkup(createElement(ImprovementReport, { report }));
  assert.match(radar, /Opening<\/th><td>70<\/td><td>—/);
  assert.match(improvement, /70\.0%/);
  assert.doesNotMatch(radar + improvement, /NaN|null%|undefined/);
});

test("dashboard only includes the owner's available games and keeps raw engine lines private", async t => {
  const Game = require("../src/backend/models/Game.ts").default;
  const Review = require("../src/backend/models/GameReview.ts").default;
  const User = require("../src/backend/models/User.ts").default;
  const Puzzle = require("../src/backend/models/Puzzle.ts").default;
  const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
  require("../src/backend/lib/auth/withAuth.ts").withAuth = (handler) => handler;
  const { GET } = require("../src/app/api/dashboard/route.ts");
  const TrainingDay = require("../src/backend/models/TrainingDay.ts").default;
  TrainingDay.findOne = () => ({ lean: async () => null });
  TrainingDay.findOneAndUpdate = (_, update) => ({ lean: async () => update.$setOnInsert });
  Game.findOne = () => ({ select() { return this; }, lean: async () => null });
  const { review } = fixture();
  review.reviewedAt = new Date();
  const query = (data) => ({ lean: async () => data, select() { return this; }, sort() { return this; } });
  const owned = (data) => (filter) => {
    assert.equal(filter.userId, userId);
    return query(data);
  };
  Game.find = owned([{ _id: gameId, title: "Reviewed", metadata: { white: "Rival", black: "Sam", result: "0-1" } }]);
  Review.find = owned([review, { ...review, gameId: String(new Types.ObjectId()) }]);
  const today = review.reviewedAt.toISOString().slice(0,10);
  Progress.findOne = owned({ puzzleRating: 700, personalSolves: [], unreadLevels: [2],
    practiceQueue: { rated: true, batchNumber: 5, completedPuzzleIds: ["a", "b"] },
    practiceDays: { [today]: 2 }, recallDays: new Map([[today, 1]]), dailyCompletions: [{dateKey:today}] });
  User.findById = () => query({ username: "Sam", role: "user", trialDays: [], botAwards: { "rook-one": true } });
  Puzzle.find = owned([{ availableHouse: 44, rating: 740 }]);
  const response = await GET({ headers: new Headers() }, { userId });
  const data = await response.json();
  assert.equal(data.windows[9].games, 1);
  assert.equal(data.training.length, 2);
  assert.ok(data.training.every(item => item.fen && !item.done && !("answer" in item)));
  assert.equal(data.windows[90].games, 1);
  assert.equal(data.activity.length, 90);
  assert.deepEqual(data.activity.at(-1), {date:today, practice:2, games:1, studyReviews:0, daily:true, personal:0, recalls:1});
  assert.equal(data.windows[30].results.wins, 1);
  assert.equal(data.recent.length, 1);
  assert.equal(data.role, "user");
  assert.equal(data.access.hasFullAccess, true);
  assert.deepEqual(data.achievements, { levels: [2], bots: { "rook-one": true } });
  assert.equal(data.access.limited, false);
  assert.equal(data.access.username, "Sam");
  assert.equal(data.recent[0].opponent, "Rival");
  assert.equal(data.recent[0].outcome, "wins");
  assert.equal(data.nextHouse, 44);
  assert.equal(data.rating, 700);
  assert.equal(data.completedLevels, 4);
  assert.doesNotMatch(JSON.stringify(data), /bestLineUci|solutionMoves|evaluationBeforeWhiteCp|clocks/);
  User.findById = () => query({ username: "Sam", trialDays: [] });
  assert.equal((await (await GET({ headers: new Headers() }, { userId })).json()).role, "user");
  const trialDays = Array.from({ length: 30 }, (_, i) => "2020-01-" + String(i + 1).padStart(2, "0"));
  User.findById = () => query({ username: "Sam", role: "member", trialDays: trialDays.slice(0, 29), trialHistoryLimit: 30 });
  const active = await (await GET({ headers: new Headers() }, { userId })).json();
  assert.equal(active.access.limited, false);
  assert.deepEqual(active.windows, data.windows);
  User.findById = () => query({ username: "Sam", role: "member", trialDays });
  const member = await (await GET({ headers: new Headers() }, { userId })).json();
  assert.equal(member.access.hasFullAccess, true);
  assert.equal(member.access.limited, false);
  assert.deepEqual(member.windows, data.windows);
  t.mock.property(require("../src/types/access.ts").playerPlans, "member", "trial");
  const limited = await (await GET({ headers: new Headers() }, { userId })).json();
  assert.equal(limited.access.limited, true);
  assert.deepEqual(limited.activity, data.activity);
  for (const report of Object.values(limited.windows)) {
    assert.ok(report.daily.every(day => !("games" in day) && !("errors" in day)));
    assert.equal(report.daily.at(-1).accuracy, review.black.accuracy);
    assert.equal(report.daily.at(-1).tactics, 0);
    assert.deepEqual(report.phases, []);
    assert.deepEqual(report.indicators.radar, []);
    assert.deepEqual(report.prior.radar, []);
  }

  // Two studies and a personal review on the same day share one active date.
  const studies = [1, 2].map(() => ({
    ...review, _id: new Types.ObjectId(), gameId: String(new Types.ObjectId()), playerColor: "study",
  }));
  Game.find = owned([{ _id: gameId, title: "Reviewed", metadata: { white: "Rival", black: "Sam", result: "0-1" } },
    ...studies.map(study => ({ _id: study.gameId }))]);
  Review.find = owned([review, ...studies]);
  const mixed = await (await GET({ headers: new Headers() }, { userId })).json();
  assert.deepEqual(mixed.windows, limited.windows);
  assert.deepEqual(mixed.activity.at(-1), { ...limited.activity.at(-1), studyReviews: 2 });
  const { activityStats, volume } = require("../src/app/(main)/dashboard/profileData.ts");
  assert.equal(volume(mixed.activity.at(-1)), volume(limited.activity.at(-1)) + 2);
  assert.deepEqual(activityStats(mixed.activity), activityStats(limited.activity));
});

test("training verifies moves per owner and UTC day, persists both checks and ignores repeats", async () => {
  const TrainingDay = require("../src/backend/models/TrainingDay.ts").default;
  const { assignedTraining } = require("../src/backend/lib/training/assignedTraining.ts");
  const { POST } = require("../src/app/api/dashboard/route.ts");
  const now = new Date();
  const day = now.toISOString().slice(0,10);
  let saved;
  TrainingDay.findOne = key => ({ lean: async () => saved?.userId === key.userId ? saved : null });
  TrainingDay.findOneAndUpdate = (key, update) => ({
    lean: async () => saved = { ...key, ...update.$setOnInsert },
  });
  const match = query => {
    if (query.userId !== saved.userId || query.day !== saved.day) return;
    return saved.exercises.find((item,i) => query["exercises." + i + ".answer"] === item.answer);
  };
  TrainingDay.updateOne = async (query, update) => {
    const item = match(query);
    if (!item || item.completedAt) return { modifiedCount: 0 };
    const path = "exercises." + saved.exercises.indexOf(item) + ".completedAt";
    assert.equal(query[path], null);
    item.completedAt = update.$set[path];
    return { modifiedCount: 1 };
  };
  TrainingDay.exists = async query => !!match(query);
  const initial = await assignedTraining(userId, now, dailyTraining([],buildInsights([],[],90,now),now), []);
  assert.equal(initial.length, 2);
  assert.notEqual(initial[0].fen, initial[1].fen);
  const submit = (slot, move, owner = userId, date = day) =>
    POST({ json: async () => ({ day: date, slot, move }) }, { userId: owner });
  assert.equal((await submit(0, "a1a1", userId, "2000-01-01")).status, 409);
  assert.equal((await submit(2, "a1a1")).status, 400);
  assert.deepEqual(await (await submit(0, "a1a1")).json(), { solved: false });
  assert.deepEqual(await (await submit(0, saved.exercises[0].answer, "other")).json(), { solved: false });
  for (const slot of [0,1]) {
    const answer = saved.exercises[slot].answer;
    assert.deepEqual(await (await submit(slot, answer)).json(), { solved: true });
    const timestamp = saved.exercises[slot].completedAt;
    assert.ok(timestamp instanceof Date);
    assert.deepEqual(await (await submit(slot, answer)).json(), { solved: true });
    assert.equal(saved.exercises[slot].completedAt, timestamp);
    const refreshed = await assignedTraining(userId, now, [], []);
    assert.deepEqual(refreshed.map(item => item.done), [true, slot === 1]);
    assert.ok(!JSON.stringify(refreshed).includes(answer));
  }
});

test("correcting the review side excludes the other side's saved puzzles and solves", async t => {
  const { dashboard } = require("../src/backend/lib/training/dashboard.ts");
  const query = value => ({ select() { return this; }, sort() { return this; }, lean: async () => value });
  const mock = (model, method, read) => t.mock.method(require("../src/backend/models/" + model + ".ts").default,
    method, filter => query(read(filter)));
  const { review } = fixture();
  review.reviewedAt = new Date();
  const solves = ["w", "b"].map((color, i) => ({ puzzleId: new Types.ObjectId(), house: 4 + i * 4,
    solvedAt: review.reviewedAt, attempts: i + 1, hints: 0, color }));
  mock("User", "findById", () => ({ username: "owner" }));
  mock("GameReview", "find", () => [review]);
  mock("Game", "find", () => [{ _id: gameId, title: "Corrected game", metadata: { result: "1-0" } }]);
  mock("TrainingDay", "findOne", () => ({ exercises: [] }));
  mock("UserPuzzleProgress", "findOne", () => ({ personalSolves: solves }));
  mock("Puzzle", "find", filter => {
    const other = review.playerColor === "white" ? "b" : "w";
    assert.equal(filter.userId, userId);
    assert.deepEqual(filter.isActive ? filter.$nor : filter.$or, [{ sourceGameId: { $in: [gameId] }, sideToMove: other }]);
    return filter.isActive ? [] : solves.filter(s => s.color === other).map(s => ({ _id: s.puzzleId }));
  });
  for (const side of ["white", "black"]) {
    review.playerColor = side;
    const result = await dashboard(userId);
    assert.equal(result.recent[0].accuracy, review[side].accuracy);
    assert.equal(result.recent[0].outcome, side === "white" ? "wins" : "losses");
    assert.equal(result.activity.at(-1).personal, 1);
    for (const report of Object.values(result.windows)) {
      assert.equal(report.personalSolved, 1);
      assert.equal(report.firstTry, side === "white" ? 1 : 0);
    }
  }
});

test("a review changed to Study only stays in history and activity, outside performance and today's drills", async t => {
  const { dashboard } = require("../src/backend/lib/training/dashboard.ts");
  const query = value => ({ select() { return this; }, sort() { return this; }, lean: async () => value });
  const mock = (model, method, value) => t.mock.method(require("../src/backend/models/" + model + ".ts").default, method, () => query(value));
  const reviewedAt = new Date();
  const puzzleId = new Types.ObjectId();
  const study = { ...fixture().review, reviewedAt, playerColor: "study" };
  const saved = { exercises: [
    { name: "King safety", href: "/games/" + gameId + "/review", reason: "Earlier game", fen: "old", answer: "a2a4" },
    { name: "Other drill", href: "/puzzles", reason: "Practice", fen: "other", answer: "g2g3", completedAt: reviewedAt },
  ] };
  mock("User", "findById", { username: "owner" });
  mock("GameReview", "find", [study]);
  mock("Game", "find", [{ _id: gameId, title: "Study game" }]);
  mock("TrainingDay", "findOne", saved);
  mock("UserPuzzleProgress", "findOne", { personalSolves: [{ puzzleId, solvedAt: reviewedAt, house: 4 }] });
  const Puzzle = require("../src/backend/models/Puzzle.ts").default;
  t.mock.method(Puzzle, "find", filter => {
    assert.equal(filter.userId, userId);
    if (filter.isActive) {
      assert.deepEqual(filter.$nor, [{ sourceGameId: { $in: [gameId] } }]);
      return query([]);
    }
    assert.deepEqual(filter.$or, [{ sourceGameId: { $in: [gameId] } }]);
    assert.deepEqual(filter._id.$in, [puzzleId]);
    return query([{ _id: puzzleId }]);
  });
  const TrainingDay = require("../src/backend/models/TrainingDay.ts").default;
  const replace = t.mock.method(TrainingDay, "updateOne", async (filter, change) => {
    assert.equal(filter.userId, userId);
    assert.equal(filter["exercises.0.href"], "/games/" + gameId + "/review");
    assert.match(change.$set["exercises.0.href"], /^\/puzzles/);
    assert.ok(change.$set["exercises.0.answer"]);
    assert.ok(Object.keys(change.$set).every(path => path.startsWith("exercises.0.")));
  });
  const result = await dashboard(userId);
  assert.equal(replace.mock.callCount(), 1);
  assert.equal(result.training[1].done, true);
  assert.equal(result.training[1].name, "Other drill");
  assert.doesNotMatch(JSON.stringify(result.training), /Earlier game|King safety|answer/);
  assert.equal(result.recent[0].side, "study");
  assert.equal(result.recent[0].accuracy, null);
  assert.equal(result.recent[0].outcome, undefined);
  for (const report of Object.values(result.windows)) {
    assert.equal(report.games, 0);
    assert.equal(report.personalSolved, 0);
  }
  assert.ok(result.activity.every(day => !day.games && !day.personal));
  assert.deepEqual(result.activity.filter(day => day.studyReviews).map(day => [day.date, day.studyReviews]),
    [[reviewedAt.toISOString().slice(0, 10), 1]]);
  const { activityStats } = require("../src/app/(main)/dashboard/profileData.ts");
  assert.equal(activityStats(result.activity).active, 1);
});

test("a personal exercise uses the owner's reviewed position and keeps the answer private", async () => {
  const Game = require("../src/backend/models/Game.ts").default;
  const TrainingDay = require("../src/backend/models/TrainingDay.ts").default;
  const { assignedTraining } = require("../src/backend/lib/training/assignedTraining.ts");
  const fen = new Chess().fen();
  Game.findOne = query => {
    assert.deepEqual(query, { userId, _id: gameId });
    return { select: () => ({ lean: async () => ({ nodes: { root: { fen } } }) }) };
  };
  TrainingDay.findOne = () => ({ lean: async () => null });
  TrainingDay.findOneAndUpdate = (_, update) => ({ lean: async () => {
    assert.equal(update.$setOnInsert.exercises[0].answer, "e2e4");
    return update.$setOnInsert;
  } });
  const review = { gameId, playerColor: "white", moves: [{ ply: 1, bestMoveUci: "e2e4" }] };
  const drill = { name: "Opening", reason: "Improve", href: "/games/" + gameId + "?nodeId=root" };
  const [item] = await assignedTraining(userId, new Date(), [drill], [review]);
  assert.equal(item.fen, fen);
  assert.equal(item.done, false);
  assert.ok(!("answer" in item));
});
