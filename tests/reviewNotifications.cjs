/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { toast } = require("react-hot-toast");
const { reviewManager } = require("../src/backend/lib/game-review/reviewManager.ts");
require.extensions[".css"] = mod => { mod.exports = {}; };
const { ReviewManagerProvider } = require("../src/app/providers/ReviewManagerProvider.tsx");

test("two active reviews block a third without queueing and completion links to its game once", async t => {
  t.mock.method(React, "useSyncExternalStore", (_, get) => get());
  t.mock.method(React, "useEffect", effect => t.after(effect()));
  t.mock.method(React, "useMemo", fn => fn());
  t.mock.method(React, "useCallback", fn => fn);
  const success = t.mock.method(toast, "custom", () => {});
  const error = t.mock.method(toast, "error", () => {});
  const { enqueueReview } = ReviewManagerProvider({ children: null }).props.value;
  const finish = {};
  const start = gameId => enqueueReview({
    gameId, mainlineSignature: "main", depth: 12, totalMoves: 1,
    execute: () => new Promise(resolve => { finish[gameId] = resolve; }),
  });
  start("one");
  start("two");
  assert.equal(start("three"), undefined);
  assert.equal(error.mock.callCount(), 1);
  assert.deepEqual(reviewManager.getSnapshot().map(job => job.status), ["running","running"]);
  finish.one();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(success.mock.callCount(), 1);
  const [render, options] = success.mock.calls[0].arguments;
  assert.equal(options.duration, 3000);
  const link = React.Children.toArray(render({ id: "test" }).props.children).find(child => child.props.href);
  assert.equal(link.props.href, "/games/one/review");
  start("three");
  assert.equal(typeof finish.three, "function");
  assert.equal(success.mock.callCount(), 1);
  finish.two();
  finish.three();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(success.mock.callCount(), 3);
});
