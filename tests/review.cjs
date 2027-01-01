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

test("review controls offer both depths, then only the replacement or retry", () => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  require.extensions[".css"] = () => {};
  const Options = require("../src/app/components/review/ReviewOptions.tsx").default;
  const render = (savedDepth, failedDepth, detectedSide, savedSide, quotaReached) =>
    renderToStaticMarkup(createElement(Options, { savedDepth, failedDepth, detectedSide, savedSide, quotaReached }));
  const initial = render();
  assert.match(initial, /Which side did you play\?.*Study only/);
  assert.equal(initial.match(/ disabled=/g)?.length, 2);
  assert.match(initial, />white<.*>black<.*>Study only</i);
  assert.doesNotMatch(initial, /aria-pressed="true"/);
  for (const side of ["white", "black"]) {
    const known = render(undefined, undefined, side);
    assert.equal(known.match(/aria-pressed=/g).length, 3);
    assert.equal(known.match(/aria-pressed="true"/g).length, 1);
    assert.match(known, new RegExp("✓ " + side + "<", "i"));
    assert.match(known, /Start Basic Review.*Start Advanced Review/);
    assert.doesNotMatch(known, / disabled=/);
    assert.doesNotMatch(render(20, 24, side), / disabled=/);
  }
  assert.match(render(20, undefined, "black", "white"), /✓ white</i);
  assert.match(render(20, 24, "white", "black"), /✓ black</i);
  const study = render(20, undefined, "white", "study");
  assert.match(study, /✓ Study only</);
  assert.match(study, /This review won’t affect your performance stats\./);
  for (const setup of [initial, render(undefined, undefined, "white"), render(undefined, undefined, "black")]) {
    assert.match(setup, /<\/div>\s*<\/fieldset>/);
  }
  assert.match(render(20), / disabled=/);
  const limited = render(undefined, undefined, "black", undefined, true);
  assert.equal(limited.match(/aria-pressed=/g).length, 3);
  assert.equal(limited.match(/ disabled=/g).length, 2);
  assert.match(initial, /Start Basic Review.*Depth 20/);
  assert.match(initial, /Start Advanced Review.*Depth 24/);
  assert.match(render(20), /Switch to Advanced Review/);
  assert.doesNotMatch(render(20), /Basic Review/);
  assert.equal(render(24), "");
  assert.match(render(20, 24), /Retry Advanced Review/);
});

test("post-trial reviews only allow Basic, including when retrying an Advanced job", () => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  require.extensions[".css"] = () => {};
  const Options = require("../src/app/components/review/ReviewOptions.tsx").default;
  const render = props => renderToStaticMarkup(createElement(Options, { advancedLocked: true, detectedSide: "white", ...props }));
  for (const props of [{}, { failedDepth: 24 }, { savedSide: "study" }]) {
    const html = render(props);
    assert.match(html, /Start Basic Review/);
    assert.match(html, /Advanced Review.*Depth 24 · Locked after 30 active days/);
    assert.doesNotMatch(html, /Start Advanced|Retry Advanced|upgrade Basic| disabled=/);
  }
  assert.match(render({ quotaReached: true }), /disabled=""/);
  assert.doesNotMatch(render({ savedDepth: 20, failedDepth: 24 }), /<button|Upgrade|Retry|Switch to/);
  assert.equal(render({ savedDepth: 24 }), "");
});

test("a saved side is read-only in the detailed report and editable in the game workspace", () => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const ReviewPractice = require("../src/app/components/review/ReviewPractice.tsx").default;
  const render = props => renderToStaticMarkup(createElement(ReviewPractice, { gameId: "game", count: 2, ...props }));
  for (const side of ["white", "black", "study"]) {
    assert.doesNotMatch(render({ side }), /Change side|Choose your side|aria-pressed/);
    assert.match(render({ side, allowSideChange: true }), /Change side/);
  }
  assert.match(render({ side: "white" }), /Played as White.*Open Practice/);
  assert.match(render({ side: "black" }), /Played as Black/);
  assert.match(render({ side: "study" }), /Study only.*Activity Map/);
  assert.match(render({}), /Choose your side/);
});

test("one job per game and mainline can switch depths after completion", async () => {
  const { reviewManager } = require("../src/backend/lib/game-review/reviewManager.ts");
  const seen = [];
  const run = (depth) => reviewManager.enqueue({
    gameId: "switch", mainlineSignature: "same", totalMoves: 3, depth,
    execute: async (context) => { seen.push(context.depth); },
  });
  const before = reviewManager.getCompletionCount();
  const basic = run(20);
  assert.equal(run(24).depth, 20);
  await new Promise(setImmediate);
  assert.equal(reviewManager.getCompletionCount(), before + 1);
  const advanced = run(24);
  assert.equal(reviewManager.getCompletionCount(), before + 1);
  assert.equal(advanced.id, basic.id);
  await new Promise(setImmediate);
  run(20);
  await new Promise(setImmediate);
  assert.deepEqual(seen, [20, 24, 20]);
  assert.equal(reviewManager.getSnapshot().length, 1);
  reviewManager.removeFinished(basic.id);
  assert.equal(reviewManager.getCompletionCount(), before + seen.length);
});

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
test("shallow or missing lines cannot be saved for either review depth", async () => {
  for (const [depth, target] of [[19, 20], [20, 20], [20, 24], [24, 24]]) {
    await assert.rejects(
      analyzePosition(
        {
          analyzePosition: async () => [
            { depth, pv: "e2e4", multipv: 1, positionEvaluation: "20" },
          ],
        },
        new Chess().fen(),
        target,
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
  const searches = [];
  let stops = 0;
  global.Worker = class {
    addEventListener(name, cb) {
      this[name] = cb;
    }
    postMessage(msg) {
      const send = (data) => queueMicrotask(() => this.message({ data }));
      if (msg === "isready") send("readyok");
      if (msg.startsWith("go ")) {
        searches.push(msg);
        if (searches.length === 4) return;
        const depth = Number(msg.split(" ")[2]);
        send(`info depth ${depth} multipv 1 score cp ${depth} pv e2e4`);
        send(`info depth ${depth} multipv 2 score cp 17 pv d2d4`);
        send("bestmove e2e4");
      }
    }
    terminate() {
      stops++;
    }
  };
  const ctrl = new AbortController();
  const run = (depth = 20) =>
    reviewPositions([{ fen: new Chess().fen() }], depth, ctrl.signal, () => {}, 1);
  const first = await run();
  assert.deepEqual(await run(), first);
  assert.equal((await run(24))[0].best.score, 24);
  assert.equal((await run(24))[0].best.score, 24);
  assert.deepEqual(await run(20), first);
  assert.deepEqual(searches, ["go depth 20", "go depth 24"]);
  data.set([...data.keys()][0], "{");
  await run();
  assert.equal(searches.length, 3);
  data.clear();
  const pending = run();
  setTimeout(() => ctrl.abort(), 10);
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(stops, 4);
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
