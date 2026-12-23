/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { Chess } = require("chess.js");
const {
  classifyMoveDetailed,
} = require("../src/app/hooks/chess/useMoveClassification.ts");
const {
  reviewPositions,
  mapLimited,
  workerCount,
} = require("../src/app/hooks/review/reviewPool.ts");
const {
  analyzePosition,
} = require("../src/backend/lib/game-review/engine/engineHelpers.ts");
const input = {
  fen: "5r1k/6pp/7N/3Q4/8/8/8/K7 w - - 0 1",
  color: "w",
  playedMove: "d5g8",
  beforeEvaluation: 0,
  beforeMate: 2,
  afterMate: 1,
  afterEvaluation: 0,
  scorePerspective: "mover",
  moves: [{ uci: "d5g8", score: 0, mate: 2, pv: ["d5g8", "f8g8", "h6f7"] }],
};
const label = (changes) =>
  classifyMoveDetailed({ ...input, ...changes })?.classification;
test("Brilliant is synchronous and requires both evaluations", () => {
  assert.equal(label({}), "brilliant");
  assert.equal(label({ isBookMove: true }), "book");
  assert.equal(label({ isEngineComplete: false }), undefined);
  assert.notEqual(
    label({ afterMate: null, afterEvaluation: undefined }),
    "brilliant",
  );
  assert.notEqual(label({ afterMate: -1 }), "brilliant");
  assert.notEqual(
    label({ moves: [{ ...input.moves[0], fromAfterPosition: true }] }),
    "brilliant",
  );
});
test("black from white perspective", () => {
  assert.equal(
    label({
      fen: "k7/8/8/8/3q4/7n/6PP/5R1K b - - 0 1",
      color: "b",
      playedMove: "d4g1",
      beforeMate: -2,
      afterMate: -1,
      scorePerspective: "white",
      moves: [{ uci: "d4g1", score: 0, mate: -2, pv: ["d4g1"] }],
    }),
    "brilliant",
  );
});
test("equal exchange and ordinary move do not qualify", () => {
  for (const [fen, uci] of [
    ["4k3/3q4/8/3Q4/8/8/8/K7 w - - 0 1", "d5d7"],
    ["4k3/8/8/3Q4/8/8/8/K7 w - - 0 1", "d5d4"],
  ]) {
    assert.notEqual(
      label({
        fen,
        playedMove: uci,
        beforeMate: null,
        afterMate: null,
        moves: [{ uci, score: 0, mate: null, pv: [uci] }],
      }),
      "brilliant",
    );
  }
});
test("ordered, bounded concurrency and cancellation", async () => {
  assert.deepEqual([1, 4, 8, 32].map(workerCount), [1, 2, 4, 4]);
  const ctrl = new AbortController();
  let active = 0,
    peak = 0;
  const values = await mapLimited([30, 5, 1], 2, ctrl.signal, async (n) => {
    peak = Math.max(peak, ++active);
    await new Promise((resolve) => setTimeout(resolve, n));
    active--;
    return n;
  });
  assert.equal(peak, 2);
  assert.deepEqual(values, [30, 5, 1]);
  ctrl.abort();
  await assert.rejects(
    mapLimited([0], 1, ctrl.signal, async () => 0),
    { name: "AbortError" },
  );
});
test("shallow or missing lines cannot be saved as depth 20", async () => {
  for (const depth of [19, 20]) {
    await assert.rejects(
      analyzePosition(
        {
          analyzePosition: async () => [
            { depth, pv: "e2e4", multipv: 1, positionEvaluation: "20" },
          ],
        },
        new Chess().fen(),
        20,
        2,
      ),
    );
  }
});
test("cache hits bypass searches, malformed entries are ignored and cancellation stops workers", async () => {
  const data = new Map();
  global.localStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  };
  let calls = 0,
    stops = 0;
  global.Worker = class {
    addEventListener(name, cb) {
      this[name] = cb;
    }
    postMessage(msg) {
      const send = (data) => queueMicrotask(() => this.message({ data }));
      if (msg === "isready") send("readyok");
      if (msg.startsWith("go ")) {
        assert.equal(msg, "go depth 20");
        if (++calls === 3) return;
        send("info depth 20 multipv 1 score cp 23 pv e2e4");
        send("info depth 20 multipv 2 score cp 17 pv d2d4");
        send("bestmove e2e4");
      }
    }
    terminate() {
      stops++;
    }
  };
  const ctrl = new AbortController();
  const run = () =>
    reviewPositions([{ fen: new Chess().fen() }], ctrl.signal, () => {}, 1);
  const first = await run();
  assert.deepEqual(await run(), first);
  assert.equal(calls, 1);
  data.set([...data.keys()][0], "{");
  await run();
  assert.equal(calls, 2);
  data.clear();
  const pending = run();
  setTimeout(() => ctrl.abort(), 10);
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(stops, 3);
  assert.equal(data.size, 0);
});

test("Nesterov–Supi: critical exchange sacrifice can recover a pawn", () => {
  // Stockfish 19 Lite, depth 20, two lines. Scores from the mover's side.
  const position = {
    fen: "4r3/4rpk1/5p2/1p4qp/1PpPN3/4PPP1/1Q3PK1/7R b - - 3 31",
    color: "b",
    playedMove: "e7e4",
    scorePerspective: "mover",
    beforeEvaluation: 35,
    afterEvaluation: 42,
    beforeMate: null,
    afterMate: null,
    moves: [
      { uci: "e7e4", score: 35, mate: null, pv: ["e7e4", "f3e4", "e8e4"] },
      { uci: "g5d5", score: -165, mate: null, pv: ["g5d5"] },
    ],
  };
  assert.equal(label(position), "brilliant");
  const [best, other] = position.moves;
  assert.equal(
    label({ ...position, moves: [{ ...best, pv: ["e7e4"] }, other] }),
    "great",
  );
  assert.notEqual(
    label({ ...position, moves: [best, { ...other, score: 30 }] }),
    "brilliant",
  );
  assert.notEqual(label({ ...position, afterEvaluation: -160 }), "brilliant");
  assert.equal(
    label({
      ...position,
      fen: "4r1k1/1q2rpp1/2R2n1p/1p6/1PpP4/4PPP1/1Q2NP2/2R3K1 w - - 1 26",
      color: "w",
      playedMove: "c6f6",
      beforeEvaluation: 236,
      afterEvaluation: 270,
      moves: [
        { uci: "c6f6", score: 236, mate: null, pv: ["c6f6", "g7f6", "g1g2"] },
        { uci: "d4d5", score: 3, mate: null, pv: ["d4d5"] },
      ],
    }),
    "brilliant",
  );
});
