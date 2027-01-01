/* eslint-disable @typescript-eslint/no-require-imports */
// Node adapter for the bundled single-thread Stockfish Web Worker.
require("./load.cjs");
require.extensions[".css"] = () => {};
const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const { Chess } = require("chess.js");
const Engine = require("../src/app/stockfish/engine.ts").default;
const {
  analyzePosition,
} = require("../src/backend/lib/game-review/engine/engineHelpers.ts");
const assert = require("node:assert/strict");
global.Worker = class {
  constructor(url) {
    this.proc = spawn(process.execPath, ["public" + url], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    this.lines = createInterface({ input: this.proc.stdout });
  }
  addEventListener(event, fn) {
    if (event === "message") this.lines.on("line", (data) => fn({ data }));
    else if (event === "error") this.proc.on("error", fn);
  }
  postMessage(msg) {
    this.proc.stdin.write(msg + "\n");
  }
  terminate() {
    this.proc.kill();
  }
};
const board = new Chess();
const tasks = [{ fen: board.fen() }];
for (const san of ["e4", "e5", "Nf3", "Nc6", "Bb5"]) {
  const move = board.move(san);
  tasks.push({ fen: board.fen(), uci: move.lan });
}
async function run(mode) {
  const start = performance.now();
  let results = [];
  if (mode === "serial") {
    const e = new Engine();
    try {
      for (const { fen } of tasks)
        results.push(await analyzePosition(e, fen, 20, 2));
    } finally {
      e.terminate();
    }
  } else {
    const {
      reviewPositions,
    } = require("../src/app/hooks/review/reviewPool.ts");
    results = await reviewPositions(
      tasks,
      20,
      new AbortController().signal,
      () => {},
      3,
    );
  }
  for (const result of results) assert.equal(result.candidates.length, 2);
  console.log(
    mode,
    Math.round(performance.now() - start),
    "ms",
    results.map((r) => [r.best.uci, r.best.score]),
  );
}
async function tactical() {
  const { reviewPositions } = require("../src/app/hooks/review/reviewPool.ts");
  const {
    classifyMoveDetailed,
  } = require("../src/app/hooks/chess/useMoveClassification.ts");
  for (const [fen, uci] of [
    ["5r1k/6pp/7N/3Q4/8/8/8/K7 w - - 0 1", "d5g8"],
    ["k7/8/8/8/3q4/7n/6PP/5R1K b - - 0 1", "d4g1"],
  ]) {
    const game = new Chess(fen);
    const color = game.turn();
    game.move(uci);
    const [before, after] = await reviewPositions(
      [{ fen }, { fen: game.fen(), uci }],
      20,
      new AbortController().signal,
      () => {},
      2,
    );
    const result = classifyMoveDetailed({
      fen,
      color,
      playedMove: uci,
      moves: before.candidates,
      beforeEvaluation: before.best.score,
      beforeMate: before.best.mate,
      afterEvaluation: -after.best.score,
      afterMate: -after.best.mate,
      scorePerspective: "mover",
    });
    console.log(color, before.best, after.best, result);
    assert.equal(result.classification, "brilliant");
  }
}
async function integration() {
  require.extensions[".css"] = mod => { mod.exports = {}; };
  const {
    executeGameReview,
  } = require("../src/app/hooks/review/useGameReviewAnalysis.ts");
  const { createHash } = require("node:crypto");
  const { getMainline } = require("../src/backend/lib/games/getMainline.ts");
  const { saveGameReview } = require("../src/backend/lib/game-review/saveGameReview.ts");
  const Game = require("../src/backend/models/Game.ts").default;
  const GameReview = require("../src/backend/models/GameReview.ts").default;
  const Profile = require("../src/backend/models/UserSkillProfile.ts").default;
  Profile.collection.findOneAndUpdate = async () => null;
  Profile.collection.updateOne = async () => ({ matchedCount: 0 });
  const Puzzle = require("../src/backend/models/Puzzle.ts").default;
  Puzzle.updateMany = async () => {};
  require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
  const User = require("../src/backend/models/User.ts").default;
  const account = { role: "member", trialDays: [] };
  let charged = 0;
  User.findById = () => ({ select() { return this; }, lean: async () => account });
  User.updateOne = async (_, update) => {
    charged += update.$inc?.["usage.reviews"] ?? 0;
    return { matchedCount: 1, modifiedCount: 1 };
  };
  const session = require("../src/app/AccessSession.tsx");
  session.checkAccess = session.refreshAccess = () => require("../src/backend/lib/access.ts").getAccess(userId);
  const axios = require("axios");
  const data = new Map();
  global.localStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  };
  const startingFen = "5r1k/6pp/7N/3Q4/8/8/8/K7 w - - 0 1";
  const game = new Chess(startingFen);
  const moves = ["Qg8+", "Rxg8", "Nf7#"].map((san, i) => {
    const move = game.move(san);
    return {
      nodeId: "n" + i,
      ply: i + 1,
      move,
      uci: move.lan,
      beforeFen: move.before,
      afterFen: move.after,
    };
  });
  const nodes = { root: { id: "root", fen: startingFen } };
  let parentId = "root";
  for (const { nodeId, move, afterFen } of moves) {
    nodes[parentId].mainChildId = nodeId;
    nodes[nodeId] = { id: nodeId, parentId, move, fen: afterFen };
    parentId = nodeId;
  }
  const mainline = getMainline(nodes);
  const signature = createHash("sha256").update(mainline.signaturePayload).digest("hex");
  const gameId = "1234567890abcdef12345678";
  const userId = "1234567890abcdef12345679";
  const saved = [];
  const record = { gameId, userId };
  // Only stub the database boundary. Exercise the real payload validation and update.
  Game.findOne = async () => ({ _id: gameId, toObject: () => ({ nodes }) });
  GameReview.findOneAndUpdate = async (filter, update, options) => {
    assert.deepEqual(filter, { gameId, userId });
    assert.equal(options.upsert, true);
    Object.assign(record, update.$set);
    for (const field of Object.keys(update.$unset)) delete record[field];
    const doc = new GameReview(record);
    await doc.validate();
    return doc;
  };
  const save = (body) => saveGameReview(
    { json: async () => body }, { userId }, { params: Promise.resolve({ gameId }) },
  );
  const depths = [20, 24, 20];
  const explanationDepths = [];
  axios.post = async (url, body) => {
    if (url.endsWith("/review")) {
      const response = await save(body);
      assert.equal(response.status, 200, await response.text());
      saved.push(body);
    } else {
      explanationDepths.push(body.engineAfter.depth);
    }
    return { data: { explanation: { verdict: "Test verdict" } } };
  };
  for (const [i, depth] of depths.entries()) {
    const progress = [];
    explanationDepths.length = 0;
    await executeGameReview(gameId, mainline, signature, {
      depth,
      signal: new AbortController().signal,
      onProgress: (p) => progress.push(p.percent),
    }, "study");
    assert.deepEqual(
      progress,
      [...progress].sort((a, b) => a - b),
    );
    assert.equal(progress.at(-1), 100);
    assert.equal(saved[i].depth, depth);
    assert.equal(record.depth, depth);
    assert.equal(record.white.aiReport, undefined);
    assert.equal(record.black.aiReport, undefined);
    assert.ok(explanationDepths.every(value => value === depth));
    record.white.aiReport = record.black.aiReport = { summary: "Previous coaching" };
    assert.equal(saved[i].multiPV, 2);
    assert.deepEqual(
      saved[i].moves.map((m) => m.classification),
      ["brilliant", "best", "best"],
    );
  }
  assert.deepEqual(saved[0], saved[2]);
  assert.equal((await save({ ...saved[0], depth: 21 })).status, 400);
  assert.equal(record.depth, 20);
  const { getGameReview } = require("../src/backend/lib/game-review/getGameReview.ts");
  GameReview.findOne = () => ({ select() { return this; }, lean: async () => structuredClone(record) });
  const read = async (view = "details") => {
    const response = await getGameReview({ url: "http://localhost/review?view=" + view },
      { userId }, { params: Promise.resolve({ gameId }) });
    assert.equal(response.status, 200);
    return (await response.json()).review;
  };
  assert.equal(record.breakdownLocked, false);
  const criticalMoments = moves.slice(0, 2).map(({ nodeId, ply, beforeFen, move, uci }) => ({
    nodeId, ply, fen: beforeFen, sideToMove: move.color === "w" ? "white" : "black",
    moveUci: uci, reason: "Test verdict", evaluationBeforeWhiteCp: 0, evaluationAfterWhiteCp: 300,
  }));
  record.criticalMoments = criticalMoments;
  account.trialDays = Array.from({ length: 30 }, (_, i) => "2020-01-" + String(i + 1).padStart(2, "0"));
  assert.equal((await session.checkAccess()).hasFullAccess, true);
  // Exercise the inactive trial plan separately from real player permissions.
  const trial = require("node:test").mock.property(require("../src/types/access.ts").playerPlans, "member", "trial");
  const trialReview = await read();
  assert.ok(trialReview.white.analysis.spaceControl);
  assert.deepEqual(trialReview.criticalMoments, criticalMoments);
  delete record.breakdownLocked;
  const legacyReview = await read();
  assert.ok(legacyReview.black.analysis.development, "legacy reports stay visible");
  assert.deepEqual(legacyReview.criticalMoments, criticalMoments);
  await assert.rejects(executeGameReview(gameId, mainline, signature, {
    depth: 24, signal: new AbortController().signal, onProgress: () => assert.fail("engine should not start"),
  }, "study"), /Advanced Review is locked/);
  const prior = structuredClone(record);
  const denied = await save({ ...saved[1], breakdownLocked: false });
  assert.equal(denied.status, 403);
  assert.deepEqual(record, prior);
  assert.equal(charged, 0);
  const basic = await save({ ...saved[0], criticalMoments, breakdownLocked: false });
  assert.equal(basic.status, 200);
  assert.equal(charged, 1);
  assert.equal(record.breakdownLocked, true);
  assert.ok(record.white.analysis.spaceControl && record.black.analysis.tacticalPlay);
  assert.deepEqual(record.criticalMoments, criticalMoments);
  const savedReview = (await basic.json()).review;
  const details = await read();
  const summary = await read("summary");
  assert.deepEqual(savedReview.criticalMoments, []);
  assert.deepEqual(details.criticalMoments, []);
  assert.equal(summary.criticalMoments, undefined);
  for (const report of [savedReview, details, summary]) {
    assert.equal(report.white.analysis, undefined);
    assert.equal(report.black.analysis, undefined);
    assert.equal(report.white.accuracy, record.white.accuracy);
  }
  assert.equal(details.breakdownLocked, true);
  for (const role of ["user", "dev"]) {
    account.role = role;
    const unlocked = await read();
    assert.equal(unlocked.breakdownLocked, false);
    assert.deepEqual(unlocked.criticalMoments, criticalMoments);
    assert.ok(unlocked.white.analysis.pieceActivity && unlocked.black.analysis.development);
  }
  account.role = "member";
  assert.equal((await read()).breakdownLocked, true);
  account.role = "user";
  for (const depth of [20, 24, 20, 24]) {
    const result = await save(saved.find(review => review.depth === depth));
    assert.equal(result.status, 200);
    assert.equal(record.depth, depth);
    assert.equal(record.breakdownLocked, false);
    assert.equal(charged, 1, "User role reviews consume no daily allowance");
  }
  account.role = "member";
  Puzzle.countDocuments = async () => 1;
  console.log("Expired trials block Advanced and retain the full stored breakdown behind the new report lock");
  // Review a missed smothered mate and follow its real Stockfish result
  // through the save handler, Mongoose validation and practice scheduling.
  const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  GameReview.find = () => ({ sort() { return this; }, limit() { return this; }, select() { return this; }, lean: async () => [record] });
  const missed = new Chess("6rk/6pp/7N/8/8/8/8/K7 w - - 0 2").move("Ng4");
  nodes.root.fen = missed.before;
  nodes.n0 = { id: "n0", parentId: "root", fen: missed.after, move: missed };
  const missedLine = getMainline(nodes);
  const missedSignature = createHash("sha256").update(missedLine.signaturePayload).digest("hex");
  let exercise;
  Progress.findOne = () => ({ select: () => ({ lean: async () => null }) });
  Puzzle.find = () => ({ select: () => ({ lean: async () => [] }) });
  Puzzle.updateOne = async (filter, update) => {
    const result = new Puzzle({ ...filter, ...update.$set });
    await result.validate();
    exercise = result;
    return { upsertedCount: 1 };
  };
  await executeGameReview(gameId, missedLine, missedSignature, {
    depth: 20, signal: new AbortController().signal, onProgress: () => {},
  }, "white");
  assert.equal(record.playerColor, "white");
  assert.equal(typeof record.moves[0].alternativeLoss, "number");
  assert.equal(exercise?.personal.best, "Nf7#");
  assert.equal(exercise.availableHouse, 4);
  const locked = await read();
  assert.equal(locked.breakdownLocked, true);
  assert.equal(locked.white.analysis, undefined);
  assert.ok(record.criticalMoments.some(moment => moment.nodeId === "n0"));
  assert.deepEqual(locked.criticalMoments, []);
  assert.ok(locked.white.puzzleNodeIds.includes("n0"));
  trial.mock.restore();
  assert.equal((await read()).breakdownLocked, false);
  console.log("Missed mate scheduled at house 4");
  // With a rook on b1, Rd1+ is an equally strong intermediate move.
  const fork = new Chess("4k3/p6q/8/3N4/8/8/PP6/4K3 w - - 0 1").move("Kd2");
  nodes.root.fen = fork.before;
  nodes.n0 = { id: "n0", parentId: "root", fen: fork.after, move: fork };
  const forkLine = getMainline(nodes);
  const forkSignature = createHash("sha256").update(forkLine.signaturePayload).digest("hex");
  exercise = undefined;
  await executeGameReview(gameId, forkLine, forkSignature, {
    depth: 24, signal: new AbortController().signal, onProgress: () => {},
  }, "white");
  const event = record.white.analysis.tacticalPlay.events[0];
  assert.equal(event.bestMoveUci, "d5f6");
  assert.ok(event.missedOpportunity);
  assert.ok(event.motifs.some((m) => m.line === "best" && m.kind === "fork"));
  assert.equal(exercise?.personal.focus, "Fork", JSON.stringify(record.moves[0]));
  assert.equal(exercise.solutionMoves.length, 3);
  assert.equal(exercise.solutionMoves[2], "f6h7");
  assert.equal(record.moves[0].puzzleChecks.length, 2);
  assert.match(exercise.personal.explanation, /queen on h7/);
  console.log("Advanced review found the missed fork and saved its puzzle evidence");
  console.log(
    "Basic → Advanced → Basic review replacement passed",
    saved[0].moves.map((m) => m.classification),
  );
}
if (process.argv[2] === "tactical") tactical();
else if (process.argv[2] === "integration") integration();
else run(process.argv[2] || "serial");
