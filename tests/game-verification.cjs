/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { adjustHistory } = require("../src/backend/lib/training/learnProfile.ts");
const { addGame, removeGame, gameComparisons, trainingStarts } = require("../src/backend/lib/training/gameVerification.ts");
const { comparisonWindow, practiceHistory } = require("../src/lib/learnTraining.ts");
const { planOptions } = require("../src/app/(main)/learn/training/selection.ts");
const { buildSession } = require("../src/app/(main)/learn/training/session.ts");

const at = Date.UTC(2024, 3, 10, 12);
const starts = { fork: { focus: "offensive", at } };
const result = (missed, opportunities) => new Map([["fork", { missed, opportunities }]]);
const record = (list, offset, misses, chances = 5) =>
  addGame(list, starts, String(offset), { playedAt: new Date(at + offset) }, result(misses, chances));

function history() {
  const list = {};
  // The import order is deliberately different from the order played.
  for (const n of [4, -1, -2, 3, 1, -3, -4, 2]) record(list, n, n < 0 ? 2 : n === 1 ? 0 : 1);
  return list;
}

test("only the player's distinct best-line chances count, across tactical categories", () => {
  const tag = { line: "best", kind: "fork" };
  const event = { nodeId: "1", type: "punishment", color: "b", missedOpportunity: true, motifs: [
    tag, tag, { line: "reply", kind: "pin" }, { line: "played", kind: "skewer" },
  ] };
  const review = { gameId: "g", status: "completed", playerColor: "black",
    white: { analysis: { tacticalPlay: { events: [{ ...event, color: "w" }] } } },
    black: { analysis: { tacticalPlay: { events: [event, event, { ...event, color: "w", nodeId: "2" },
      { ...event, type: "offensive", nodeId: "3", missedOpportunity: false },
      { ...event, nodeId: "4", motifs: [] }] }, pieceActivity: { sampledPositions: 3, score: 0 },
      development: { sampledPositions: 0, score: 70 } } } };
  const tally = r => adjustHistory({ reviewed: 0, byFocus: {} }, r);
  const data = tally(review);
  assert.deepEqual(data.get("fork"), { opportunities: 2, missed: 1 });
  assert.equal(data.get("punishment").opportunities, 2);
  assert.equal(data.get("activity").score, 0);
  for (const key of ["pin", "skewer", "development"]) assert.ok(!data.has(key));
  assert.equal(tally({ ...review, playerColor: "study" }).size, 0);
  assert.equal(tally({ ...review, status: "pending" }).size, 0);
});

test("older reviews can supply missing tactic tags from their legal saved engine lines", () => {
  const line = ["d5f6", "e8d8", "f6h7", "d8c7"];
  const event = { nodeId: "1", type: "offensive", color: "w", missedOpportunity: false,
    fen: "4k3/7q/8/3N4/8/8/PP6/1R2K3 w - - 0 1", bestMoveUci: line[0], playedMoveUci: line[0],
    bestLineUci: line, playedLineUci: line };
  const review = { gameId: "g", status: "completed", playerColor: "white",
    white: { analysis: { tacticalPlay: { events: [event] } } } };
  const data = adjustHistory({ reviewed: 0, byFocus: {} }, review);
  assert.deepEqual(data.get("fork"), { opportunities: 1, missed: 0 });
});

test("the first dated round per skill and exact trained tactic survives later practice", async () => {
  const { library } = require("../src/backend/lib/puzzles/woodpecker.ts");
  const pin = library.find(p => p.themes.includes("pin") && !p.themes.includes("fork"));
  const round = { focus: "offensive", mixed: true, finishedAt: new Date(at).toISOString(), answers: [
    { id: "set-up-a-fork-1", focus: "offensive" }, { id: "lib-" + pin.id, focus: "punishment" },
    { id: "battery-1", focus: "offensive" }, { id: "game-abc-7", focus: "accuracy" },
  ] };
  const ratings = { activity: { history: [{ finishedAt: new Date(at - 10).toISOString() }] } };
  const initial = await trainingStarts([{ ...round, finishedAt: undefined }], undefined, ratings);
  assert.deepEqual(initial, { activity: { at: at - 10, focus: "activity" } });
  const profile = { signals: [{ focus: "accuracy", examples: [{ id: "game-abc-7", motifs: ["deflection"] }] }] };
  const next = await trainingStarts([round], initial, undefined, profile);
  for (const key of ["fork", "pin", "offensive", "punishment", "accuracy", "deflection"]) assert.equal(next[key].at, at);
  assert.equal(next.skewer, undefined);
  assert.equal(next.pin.focus, "punishment");
  assert.deepEqual(await trainingStarts([{ ...round, finishedAt: new Date(at + 999).toISOString() }], next), next);
});

test("8 of 20 to 3 of 20 is a 25 percentage point gain, independent of game count or reanalysis order", () => {
  const list = history();
  record(list, 4, 1);
  addGame(list, starts, "irrelevant", { playedAt: new Date(at + 45) }, new Map());
  const [report] = gameComparisons(list, starts);
  assert.deepEqual(report.before, { games: 4, missed: 8, opportunities: 20 });
  assert.deepEqual(report.after, { games: 4, missed: 3, opportunities: 20 });
  assert.equal(report.gain, 25);
  assert.equal(report.status, "Improving");
  assert.equal(report.latestGameId, "4");
  assert.deepEqual(gameComparisons(list, {}), []);
  record(list, 5, 5);
  assert.notEqual(gameComparisons(list, starts)[0].status, "Recurring");
  record(list, 6, 4);
  const [slip] = gameComparisons(list, starts);
  assert.equal(slip.status, "Recurring");
  assert.deepEqual(slip.recent, { games: 2, missed: 9, opportunities: 10 });
  for (let i = 7; i < 12; i++) record(list, i, 0);
  assert.equal(gameComparisons(list, starts)[0].status, "Improving");
});

test("unknown and ambiguous dates stay out, PGN calendar dates and exact play times count", () => {
  const data = {};
  for (const date of ["2024.04.09", "2024.04.10", "2024.04.11", "2024.02.31", "2024.??.01", undefined]) {
    addGame(data, starts, String(date), { source: "pgn", metadata: { date } }, result(1, 2));
  }
  record(data, 0, 2);
  record(data, 1, 0);
  addGame(data, starts, "unknown", { reviewedAt: new Date(), createdAt: new Date() }, result(1, 2));
  addGame(data, starts, "future", { playedAt: new Date(Date.now() + 800000) }, result(1, 2));
  const [item] = gameComparisons(data, starts);
  assert.equal(item.before.games, 1);
  assert.equal(item.after.games, 2);
  assert.equal(item.latestGameId, "2024.04.11");
  assert.equal(item.gain, undefined);
  assert.equal(item.status, "Gathering evidence");
});

test("small samples with perfect results never change priority, and score skills use averages", () => {
  const data = {};
  for (let i = 1; i <= 3; i++) {
    record(data, -i, 5);
    record(data, i, 0, 1);
  }
  assert.equal(gameComparisons(data, starts)[0].gain, undefined);
  record(data, 4, 0, 3);
  assert.equal(gameComparisons(data, starts)[0].gain, 100);
  const skills = { activity: { focus: "activity", at } };
  for (const offset of [-3, -2, -1, 1, 2, 3]) {
    const score = offset < 0 ? 60 : 82;
    addGame(data, skills, String(offset), { playedAt: new Date(at + offset) },
      new Map([["activity", { opportunities: 0, missed: 0, score }]]));
  }
  const [report] = gameComparisons(data, skills);
  assert.equal(report.after.score, 82);
  assert.equal(report.gain, 22);
  assert.equal(report.status, "Improving");
  assert.equal(report.after.opportunities, 0);
});

test("separate windows keep the baseline, and a deletion can request a refill", () => {
  const data = {};
  for (let i = 1; i <= comparisonWindow * 3; i++) {
    record(data, -i, 2);
    record(data, i, 1);
  }
  assert.equal(data.fork.length, comparisonWindow * 2);
  assert.equal(data.fork.at(-1).id, String(-comparisonWindow));
  assert.equal(gameComparisons(data, starts)[0].before.games, comparisonWindow);
  assert.equal(removeGame(data, starts, "1"), true);
  assert.equal(removeGame(data, starts, "-1"), false);
  const short = history();
  assert.equal(removeGame(short, starts, "-1"), true);
  assert.equal(gameComparisons(short, starts)[0].before.games, 3);
});

test("both training selectors react to recurrence and sustained gains without displacing due boards", () => {
  const data = { signals: [{ focus: "offensive", games: 4, examples: [], evidence: "Repeated misses" }],
    practice: practiceHistory([]), rounds: [], recent: { byFocus: {
      offensive: { games: 4, missed: 15, opportunities: 20, missedGames: 3 },
    } } };
  const list = history();
  const options = () => planOptions({ ...data, verification: gameComparisons(list, starts) }, []);
  const mix = () => buildSession(options(), [], [], 3, "mixed");
  assert.equal(options().at(-1).focus, "offensive");
  assert.notEqual(mix().first.focus, "offensive");
  record(list, 5, 4);
  record(list, 6, 4);
  assert.equal(options()[0].focus, "offensive");
  assert.match(options()[0].evidence, /Fork/);
  assert.equal(mix().first.lessonId, "set-up-a-fork");
  assert.equal(buildSession(options(), [], [], 3, "offensive").first.lessonId, "set-up-a-fork");
  data.revisions = [{ exerciseId: "spot-danger-1", focus: "defensive", dueAt: new Date(at).toISOString(), step: 0, lastRound: 1 }];
  assert.equal(options()[0].focus, "defensive");
  const plan = mix();
  assert.equal(plan.first.reviewOf, "spot-danger-1");
  assert.equal(plan.next([{ id: plan.first.exercise.id, independent: true }], [plan.first]).lessonId, "set-up-a-fork");
});

test("the report renders counts, game and training links, and withholds a verdict until evidence is ready", () => {
  require.extensions[".css"] = mod => { mod.exports = {}; };
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Report = require("../src/app/(main)/learn/training/GameVerification.tsx").default;
  const render = list => renderToStaticMarkup(createElement(Report, { reports: gameComparisons(list, starts), suffix: "&length=5" }));
  const html = render(history());
  for (const expected of ["40%", "15%", "8 of 20 missed", "3 of 20 missed", "25 percentage points",
    "/games/4/review", "focus=offensive&amp;length=5"]) assert.ok(html.includes(expected), expected);
  assert.match(render({}), /Gathering evidence/);
  assert.doesNotMatch(render({}), /Miss rate down/);
});

test("a recurring skewer gets a real skewer puzzle, even in the short focused session", () => {
  const { sessionPuzzles } = require("../src/backend/lib/training/sessionPuzzles.ts");
  const data = { signals: [], rounds: [], practice: practiceHistory([]),
    verification: [{ focus: "punishment", motif: "skewer", status: "Recurring" }] };
  const puzzles = sessionPuzzles(data);
  assert.ok(puzzles.length <= 27);
  const options = planOptions({ ...data, puzzles }, []);
  for (const goal of ["mixed", "punishment"]) {
    const session = buildSession(options, [], [], 3, goal);
    assert.ok(session.first.puzzle.themes.includes("skewer"));
    assert.equal(session.first.focus, "punishment");
  }
});
