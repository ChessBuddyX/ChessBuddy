/* eslint-disable @typescript-eslint/no-require-imports */
// Node adapter for the bundled single-thread Stockfish Web Worker.
require("./load.cjs");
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
  const {
    executeGameReview,
  } = require("../src/app/hooks/review/useGameReviewAnalysis.ts");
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
  const saved = [];
  axios.post = async (url, body) => {
    if (url.endsWith("/review")) saved.push(body);
    return { data: { explanation: { verdict: "Test verdict" } } };
  };
  for (let i = 0; i < 2; i++) {
    const progress = [];
    await executeGameReview("test", { startingFen, moves }, "test-signature", {
      signal: new AbortController().signal,
      onProgress: (p) => progress.push(p.percent),
    });
    assert.deepEqual(
      progress,
      [...progress].sort((a, b) => a - b),
    );
    assert.equal(progress.at(-1), 100);
    assert.equal(saved[i].depth, 20);
    assert.equal(saved[i].multiPV, 2);
    assert.deepEqual(
      saved[i].moves.map((m) => m.classification),
      ["brilliant", "best", "best"],
    );
  }
  assert.deepEqual(saved[0], saved[1]);
  console.log(
    "Full review and repeat review passed",
    saved[0].moves.map((m) => m.classification),
  );
}
if (process.argv[2] === "tactical") tactical();
else if (process.argv[2] === "integration") integration();
else run(process.argv[2] || "serial");
