/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

require.extensions[".css"] = module => { module.exports = {}; };
const { MoveList, Opportunities, Tactics } = require("../src/app/(main)/dashboard/Tactics.tsx");
const { Training } = require("../src/app/(main)/dashboard/Performance.tsx");

const render = (component, props) => renderToStaticMarkup(createElement(component, props));
const recent = [{ id: "game", title: "White vs Black", day: "2026-12-26" }];
const games = new Map(recent.map(game => [game.id, game]));
const category = {
  type: "accuracy", label: "Move selection", advice: "Compare two moves.",
  total: 24, missed: 9,
  events: Array.from({ length: 24 }, (_, i) => ({
    gameId: "game", nodeId: "node " + (i + 1), move: i + 1, color: "w",
    missed: i < 9, played: i < 9 ? "c4" : "Nf3", best: "Nf3", loss: i < 9 ? 7 : 0,
    motifs: ["pin"], allowed: [],
  })),
};
const report = {
  games: 1, days: 30, opportunities: 24, missed: 9, tactics: [category],
  patterns: [{ kind: "pin", missed: 9, total: 24, games: 1, rate: 37.5, previousRate: 40 }],
  skills: [{ label: "Development", games: 1, score: 80, details: [], advice: "Develop your pieces." }],
  phases: [], firstTry: 0, personalSolved: 0,
};
const data = { recent, rating: 500, pending: 0 };

test("Move selection renders all 24 links and the complete filter counts", () => {
  const html = render(Opportunities, { category, games });
  assert.equal((html.match(/href="\/games\/game\?nodeId=/g) || []).length, 24);
  for (const event of category.events) assert.ok(html.includes("nodeId=" + encodeURIComponent(event.nodeId) + '"'));
  assert.match(html, /All <strong>24/);
  assert.match(html, /Missed <strong>9/);
  assert.match(html, /Handled <strong>15/);
  assert.doesNotMatch(html, /Show more|remaining/);
});

test("the Missed and Handled filters show every matching move, including the last one", () => {
  for (const filter of ["Missed", "Handled"]) {
    const html = render(MoveList, { filter, category, games });
    for (const event of category.events) {
      const link = "nodeId=" + encodeURIComponent(event.nodeId) + '"';
      assert.equal(html.includes(link), event.missed === (filter === "Missed"));
    }
  }
});

test("the first five moves of each category and pattern are shared across filters", t => {
  const { restrictInsights } = require("../src/backend/lib/training/insights.ts");
  const limited = structuredClone({ ...report, daily: [], indicators: {}, prior: {} });
  for (const move of limited.tactics[0].events.slice(0, 6)) move.motifs = ["fork"];
  restrictInsights(limited);
  const preview = limited.tactics[0];
  assert.deepEqual(preview.events.map(e => e.move), [1, 2, 3, 4, 5]);
  assert.deepEqual(limited.patternPreviews.pin.map(e => e.move), [7, 8, 9, 10, 11]);
  assert.deepEqual(limited.patternPreviews.fork.map(e => e.move), [1, 2, 3, 4, 5]);
  assert.equal(preview.total, 24);
  assert.equal(preview.missed, 9);
  const html = render(Opportunities, { category: preview, games });
  assert.equal((html.match(/nodeId=/g) || []).length, 5);
  assert.match(html, /19 moves locked/);
  assert.match(html, /After 30 active days, only the first 5 moves/);
  assert.doesNotMatch(render(MoveList, { category: preview, games, filter: "Handled" }), /nodeId=/);
  // A page that was already open at expiry can still have the whole report in memory.
  t.mock.method(require("../src/app/AccessSession.tsx"), "useAccess", () => ({ limited: true }));
  assert.equal((render(Opportunities, { category, games }).match(/nodeId=/g) || []).length, 5);
});

test("the compact summary includes category and pattern controls without pre-rendering move lists", () => {
  const html = render(Tactics, { report, games });
  assert.match(html, /62.5%/);
  assert.match(html, /Move selection/);
  assert.match(html, /Pin/);
  assert.match(html, /-2.5 pts/);
  assert.equal((html.match(/aria-haspopup="dialog"/g) || []).length, 2);
  assert.doesNotMatch(html, /nodeId=|Next focus|Positional skills/);
});

test("Training contains practice and coaching, with review links independent of the Weaknesses tab", () => {
  const html = render(Training, { report, data });
  assert.match(html, /Practice from your games/);
  assert.match(html, /Next focus/);
  assert.match(html, /Review all 24 chances/);
  assert.match(html, /Positional skills/);
  assert.doesNotMatch(html, /Training activity|Today.s training|Activity calendar/);
});

test("empty reports retain practice and do not display NaN or a fabricated success rate", () => {
  const empty = { ...report, games: 0, opportunities: 0, missed: 0, tactics: [], patterns: [], skills: [] };
  const html = render(Tactics, { report: empty, games });
  assert.match(html, /No tactical chances/);
  assert.doesNotMatch(html, /NaN|Success/);
  const training = render(Training, { report: empty, data });
  assert.match(training, /Practice from your games/);
  assert.doesNotMatch(training, /Next focus|Positional skills/);
});
