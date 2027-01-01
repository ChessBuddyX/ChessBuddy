import assert from "node:assert/strict";
import { test } from "node:test";
import { lockedReport, visibleCriticalMoments } from "../src/backend/lib/game-review/reportAccess.ts";

const moves = Array.from({ length: 8 }, (_, i) => ({ nodeId: "n" + (i + 1) }));
const criticalMoments = [1, 2, 4, 6, 8].map(ply => ({
  nodeId: "n" + ply, sideToMove: ply % 2 ? "white" : "black",
}));
const review = { moves, criticalMoments };

test("the five game-wide moments split into one White and four Black positions", () => {
  assert.deepEqual(visibleCriticalMoments(review, "white"), criticalMoments.slice(0, 1));
  assert.deepEqual(visibleCriticalMoments(review, "black"), criticalMoments.slice(1));
  assert.deepEqual(visibleCriticalMoments({ ...review, moves: moves.slice(1) }, "white"), []);
});

test("a locked review keeps the original positions but hides both sides in the report", () => {
  const player = { analysis: { tacticalPlay: { events: [] } } };
  const stored = { ...review, white: player, black: player, breakdownLocked: true };
  const report = lockedReport(stored);
  assert.deepEqual(report.criticalMoments, []);
  assert.equal(stored.criticalMoments.length, 5);
  for (const color of ["white", "black"]) {
    assert.deepEqual(visibleCriticalMoments(stored, color), []);
    assert.ok(visibleCriticalMoments({ ...stored, breakdownLocked: false }, color).length);
  }
});
