/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");
const { NextRequest } = require("next/server");
const { focuses, practiceHistory } = require("../src/lib/learnTraining.ts");
const { calendarDays, calendarMonth, mastery, masteryProgress, milestones, newMilestones } =
  require("../src/lib/trainingProgress.ts");

function rated() {
  return {
    rating: 1120,
    history: Array.from({ length: 6 }, (_, i) => ({
      roundId: "private-" + i, independent: i === 4 ? 2 : 5, positions: 5, before: 1000 + i * 20, rating: 1020 + i * 20,
    })),
    positions: Array.from({ length: 9 }, (_, i) => "board-" + i),
  };
}

test("mastery requires distinct boards, six rated rounds and 85 percent across the latest four", () => {
  const skill = rated();
  assert.deepEqual(masteryProgress(skill), { boards: 9, rounds: 6, solved: 17, total: 20, earned: true });
  assert.deepEqual(mastery({ safety: skill }), ["safety"]);
  assert.equal(masteryProgress({ ...skill, history: skill.history.slice(1) }).earned, false);
  assert.equal(masteryProgress({ ...skill, positions: Array(20).fill("same") }).earned, false);
  skill.history.at(-1).independent = 4;
  assert.deepEqual(mastery({ safety: skill }), []);
  assert.deepEqual(mastery({ safety: skill }, ["safety"]), ["safety"]);
  assert.equal(masteryProgress().earned, false);
});

test("a mixed round awards milestones once and repeated saves never celebrate twice", () => {
  const before = { rounds: [], practice: practiceHistory([]) };
  const mixed = { focus: "offensive", mixed: true, answers: focuses.map(focus => ({ focus, independent: true })) };
  const after = { rounds: [mixed], practice: practiceHistory([mixed]) };
  assert.deepEqual(newMilestones(before, after), ["First round", "All-rounder"]);
  const later = { rounds: [mixed], practice: practiceHistory([mixed, mixed], after.practice), ratings: { activity: rated() } };
  assert.deepEqual(newMilestones(after, later), ["On your own", "Piece activity mastery"]);
  assert.deepEqual(newMilestones(later, later), []);
  assert.equal(milestones(after)[0].value, 1);
});

test("the calendar handles leap years, month boundaries, unknown dates and duplicate receipts", () => {
  const month = new Date(2024, 1, 10);
  const { from, to, days, offset } = calendarMonth(month);
  assert.equal(days, 29);
  assert.equal(offset, 3);
  const row = (id, time) => ({ id, finishedAt: new Date(time).toISOString(), positions: 5, independent: 4 });
  const recent = { ...row("overlap", to - 1), answers: [{ independent: true }, { independent: false }] };
  const totals = calendarDays(month, [recent, { id: "unknown", answers: [] }], [
    row("before", from - 1), row("a", from), row("b", from + 1), row("overlap", to - 1),
    row("after", to), { ...row("invalid", from), finishedAt: "unknown" },
  ]);
  assert.deepEqual(totals[0], { rounds: 2, positions: 10, independent: 8 });
  assert.deepEqual(totals.at(-1), { rounds: 1, positions: 2, independent: 1 });
  assert.equal(totals.reduce((sum, day) => sum + day.rounds, 0), 3);
});

test("archive requests use the signed-in player and exclude guests, invalid windows and extra fields", async t => {
  t.mock.method(require("next/server"), "connection", async () => {});
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const owner = new Types.ObjectId().toString();
  t.mock.method(require("../src/backend/lib/auth/getAuthUser.ts"), "getAuthUser", async () => ({ userId: owner }));
  const { RoundReceipt } = require("../src/backend/models/UserSkillProfile.ts");
  const { GET } = require("../src/app/api/learn/training/calendar/route.ts");
  const { from, to } = calendarMonth(new Date(2026, 11, 10));
  const stamp = new Date(from + 1);
  const query = t.mock.method(RoundReceipt, "find", filter => {
    assert.deepEqual(filter, { userId: owner, finishedAt: { $gte: new Date(from), $lt: new Date(to) } });
    return { select: () => ({ lean: async () => [{ _id: owner + ":sample", finishedAt: stamp, userId: owner,
      independent: 2, positions: 3, focus: "space" }] }) };
  });
  const request = (search, headers) => GET(new NextRequest("https://local.test/api/learn/training/calendar?" + search, { headers }));
  const valid = "from=" + from + "&to=" + to + "&userId=other";
  assert.equal((await request(valid, { cookie: "cb-guest=1" })).status, 401);
  for (const invalid of ["from=1", "from=bad&to=3", "from=30&to=15", "from=1&to=999999999999"]) {
    assert.equal((await request(invalid)).status, 400);
  }
  const response = await request(valid);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { archive: [{ id: "sample", finishedAt: stamp.toISOString(), independent: 2, positions: 3 }] });
  assert.equal(query.mock.callCount(), 1);
});

test("Buddy's summary restricts personal claims to the selected skill and measured game evidence", () => {
  const { progressSummary } = require("../src/backend/ai/trainingProgress.ts");
  const data = { practice: { positions: 100, independent: 83, rounds: 20,
    byFocus: { space: { positions: 30, independent: 27, rounds: 6 } } }, ratings: { space: rated(), safety: rated() },
    verification: [{ focus: "space", status: "Gathering evidence" }],
    revisions: [{ focus: "space", dueAt: "2023-01-01" }, { focus: "safety", dueAt: "2022-01-01" }] };
  const { facts, fallback } = progressSummary(data, "space", Date.UTC(2024, 1, 1));
  assert.equal(facts.ratingChange, 80);
  assert.equal(facts.dueReviews, 1);
  assert.equal(facts.positions, 30);
  assert.equal(facts.gameComparison, undefined);
  assert.doesNotMatch(JSON.stringify(facts), /King safety|private-|board-/);
  assert.match(fallback, /27 of 30/);
  assert.match(fallback, /enough game evidence/);
  data.verification = [{ focus: "space", status: "Improving", gain: 17, after: { score: 80 },
    before: { score: 63 }, latestGameId: "confidential" }];
  const improved = progressSummary(data, "space");
  assert.equal(improved.facts.gameComparison.improvement, 17);
  assert.equal(improved.facts.gameComparison.unit, "score points");
  assert.doesNotMatch(JSON.stringify(improved), /confidential/);
});
