// Run with Node 24: node --test tests/review.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { Chess } from "chess.js";

// Resolve the project's extensionless TypeScript imports in Node.
registerHooks({
  resolve(id, context, next) {
    if (id.startsWith(".") && context.parentURL?.endsWith(".ts") && !id.endsWith(".ts")) {
      return next(id + ".ts", context);
    }
    return next(id, context);
  },
});
const load = path => import("../src/backend/lib/game-review/" + path + ".ts");
const accuracy = await load("engine/accuracy");
const { detectGamePhase } = await load("analysis/gamePhaseAnalysis");
const { analyzeGameDevelopment } = await load("analysis/developmentAnalysis");
const { analyzeSpaceControlPosition } = await load("analysis/space-control/spaceControlAnalysis");
const { calculatePieceActivity } = await load("analysis/tactical-play/pieceActivity");
const tactics = await load("analysis/tactical-play/tacticalPlay");
const { inspectPiece, pieceTurns } = await import("../src/app/components/review/pieceActivity.ts");
const { coachingEvidence, generateGameReports } = await import("../src/backend/ai/gameReport.ts");

test("accuracy is bounded and monotone, including forced mates", () => {
  let previous = 100;
  for (let cp = 0; cp >= -1200; cp -= 5) {
    const value = accuracy.calculateMoveAccuracy(0, null, cp, null);
    assert.ok(value >= 0 && value <= previous);
    previous = value;
  }
  assert.equal(accuracy.calculateMoveAccuracy(0, 2, 0, 4), 100);
  assert.equal(accuracy.calculateMoveAccuracy(0, 2, 0, -1), 0);
  assert.equal(accuracy.calculateGameAccuracy([100, 0], ["w","b"], [50,50,100], "b"), 0);
});

test("phase scores isolate colors and ignore earlier swings", () => {
  const records = [50, 80, 10, 100].map((accuracy, i) => ({
    accuracy, color: i % 2 ? "b" : "w", phase: i ? "endgame" : "opening",
  }));
  const score = start => accuracy.calculatePhaseAccuracy(records, [start,50,55,20,20], "b");
  assert.deepEqual(score(0), score(50));
  assert.ok(score(0).endgame.accuracy > 80 && score(0).endgame.accuracy < 100);
  assert.equal(score(0).opening.accuracy, 0);
});

test("material and move clock handle custom starting positions", () => {
  assert.equal(detectGamePhase(new Chess().fen(), 1), "opening");
  assert.equal(detectGamePhase(new Chess().fen().replace(/1$/, "24"), 1), "middlegame");
  assert.equal(detectGamePhase("4k2q/8/8/8/8/8/8/Q3K3 w - - 0 1", 1), "endgame");
});

test("development sees both colors and castling uses one tempo", () => {
  const board = new Chess();
  const startingFen = board.fen();
  const moves = ["e4","e5","Nf3","Nc6","Bc4","Bc5","O-O"].map((san, i) => {
    const m = board.move(san);
    return { nodeId: String(i), ply: i+1, uci: m.lan, beforeFen: m.before, afterFen: m.after };
  });
  const { white, black } = analyzeGameDevelopment({ startingFen, moves });
  assert.equal(white.timeline[0].score, black.timeline[0].score);
  assert.equal(white.castled, true);
  assert.equal(white.moveEfficiency, 100);
  assert.ok(white.minorPiecesDeveloped >= 2);
});

test("space recognizes pressure and is symmetric at the initial position", () => {
  const start = new Chess().fen();
  assert.deepEqual(analyzeSpaceControlPosition(start, "w"), analyzeSpaceControlPosition(start, "b"));
  assert.ok(analyzeSpaceControlPosition("4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1", "w").opponentRestriction > 0);
});

test("a pinned knight loses legal mobility", () => {
  const pinned = "k3r3/8/8/8/8/8/4N3/4K3 w - - 0 1";
  assert.equal(calculatePieceActivity(pinned, "w").mobility, 0);
  assert.ok(calculatePieceActivity(pinned.replace("k3r3", "kr6"), "w").mobility > 0);
});

test("missed mate is explained with a legal line, close alternatives are not misses", () => {
  const board = new Chess();
  for (const san of ["f3","e5","g4"]) board.move(san);
  const sample = { fen: board.fen(), color: "b", ply: 4, nodeId: "4",
    bestMoveUci: "d8h4", bestLineUci: ["d8h4"], playedMoveUci: "b8c6",
    playedLineUci: ["b8c6"], bestScore: 0, bestMate: 1, playedScore: 20, playedMate: null };
  const acc = tactics.createTacticalPlayAccumulator();
  tactics.addTacticalPlaySample(acc, sample);
  const result = tactics.finalizeTacticalPlay(acc, "b");
  assert.equal(result.missed, 1);
  assert.match(result.events[0].description, /Qh4#/);
  const close = tactics.createTacticalPlayAccumulator();
  tactics.addTacticalPlaySample(close, { ...sample, fen: new Chess().fen(), color: "w",
    bestMoveUci: "e2e4", bestLineUci: ["e2e4","d7d5","e4d5"], bestMate: null,
    playedMoveUci: "d2d4", playedLineUci: ["d2d4"], playedScore: -5 });
  assert.equal(tactics.finalizeTacticalPlay(close, "w").successful, 1);
});

test("quiet misses are included once and invalid lines are rejected", () => {
  const sample = { fen: new Chess().fen(), color: "w", ply: 1, nodeId: "1",
    bestMoveUci: "e2e4", bestLineUci: ["e2e4","e7e5"], playedMoveUci: "a2a3",
    playedLineUci: ["a2a3","d7d5"], bestScore: 30, bestMate: null, playedScore: -85, playedMate: null };
  const acc = tactics.createTacticalPlayAccumulator();
  tactics.addTacticalPlaySample(acc, sample);
  tactics.addTacticalPlaySample(acc, sample);
  tactics.addTacticalPlaySample(acc, { ...sample, nodeId: "2", playedLineUci: ["a2a3","d7d3"] });
  const result = tactics.finalizeTacticalPlay(acc, "w");
  assert.equal(result.missed, 1);
  assert.match(result.events[0].description, /a3.*d5.*e4 e5/);
  assert.equal(tactics.finalizeTacticalPlay(acc, "b").score, null);
});

test("endgame imports have no opening development timeline", () => {
  const report = analyzeGameDevelopment({ startingFen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 43", moves: [] });
  assert.equal(report.white.sampledPositions, 0);
  assert.equal(report.black.completed, false);
});

test("piece history keeps player colors separate and includes the castling rook", () => {
  const board = new Chess();
  const positions = [{ fen: board.fen(), move: null }];
  for (const san of ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O"]) {
    const move = board.move(san);
    positions.push({ fen: board.fen(), move });
  }
  const white = pieceTurns(positions, "w");
  const black = pieceTurns(positions, "b");
  assert.deepEqual(white.r, [{ index: 7, label: "4. O-O", from: "h1", to: "f1" }]);
  assert.equal(white.k[0].to, "g1");
  assert.equal(black.b[0].label, "3... Bc5");
  assert.equal(white.b[0].to, "c4");
  assert.equal(black.r.length, 0);
});

test("piece inspection distinguishes attackers, defenders, and legal moves", () => {
  const board = new Chess("4k3/8/8/2p2q2/3N4/4P3/8/4K3 w - - 0 23");
  const knight = inspectPiece(board, "d4");
  assert.deepEqual(knight.targets, ["f5"]);
  assert.deepEqual(knight.attackers, ["c5"]);
  assert.deepEqual(knight.defenders, ["e3"]);
  assert.ok(knight.moves.includes("f5"));
  assert.equal(inspectPiece(board, "f5").moves, null);
  assert.equal(inspectPiece(board, "d5"), null);
  assert.equal(inspectPiece(new Chess(), "a1").moves.length, 0);
});

test("history keeps custom move numbers and promotion destinations", () => {
  const board = new Chess("7k/8/8/8/8/8/1p6/7K b - - 0 42");
  const initial = { fen: board.fen(), move: null };
  const move = board.move("b1=Q+");
  const turns = pieceTurns([initial, { fen: board.fen(), move }], "b");
  assert.equal(turns.p[0].label, "42... b1=Q+");
  assert.equal(board.get(turns.p[0].to).type, "q");
  assert.equal(turns.q.length, 0);
});

test("piece advice recognizes the final checkmate for both players", () => {
  const board = new Chess();
  for (const san of ["f3", "e5", "g4", "Qh4#"]) board.move(san);
  assert.match(inspectPiece(board, "e1").insight, /Checkmate/);
  assert.match(inspectPiece(board, "h4").insight, /Checkmate/);
});

test("AI reports use saved evidence for each side, validate both responses and exclude user text", async t => {
  const board = new Chess();
  const mainline = {
    moves: ["e4", "e5"].map(san => {
      const move = board.move(san);
      return { move, beforeFen: move.before, uci: move.lan };
    }),
  };
  const player = {
    accuracy: 99, counts: { best: 1 },
    phases: { opening: { moveCount: 1, accuracy: 99 }, endgame: { moveCount: 0, accuracy: 0 } },
    analysis: { tacticalPlay: { events: [], opportunities: 0, missed: 0 } },
  };
  const review = {
    white: player, black: player, title: "private notes",
    moves: mainline.moves.map((m, i) => ({
      ply: i + 1, phase: "opening", bestMoveUci: m.uci,
      classification: "best", expectedPointsLoss: 0, mistakeExplanation: "private notes",
    })),
  };
  const evidence = coachingEvidence(review, mainline, "black");
  assert.deepEqual(evidence.examples.map(m => m.played), ["e5"]);
  assert.equal(evidence.phases.length, 1);
  const data = { strengths: ["An accurate opening."], weaknesses: [], recommendations: ["Practice development."] };
  const response = { white: { ...data, summary: "White played e4." }, black: { ...data, summary: "Black played e5." } };
  const { GROQ_API_KEY, GROQ_MODEL } = process.env;
  t.after(() => {
    for (const [key, value] of Object.entries({ GROQ_API_KEY, GROQ_MODEL })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.GROQ_API_KEY = "test-only";
  process.env.GROQ_MODEL = "test-only";
  t.mock.method(globalThis, "fetch", async (_, options) => {
    assert.ok(!options.body.includes("private notes"));
    return Response.json({ choices: [{ message: { content: JSON.stringify(response) } }] });
  });
  const result = await generateGameReports(review, mainline);
  assert.equal(result.white.summary, response.white.summary);
  assert.equal(result.black.summary, response.black.summary);
  assert.ok(result.white.generatedAt instanceof Date);
  delete response.black;
  await assert.rejects(generateGameReports(review, mainline));
});
