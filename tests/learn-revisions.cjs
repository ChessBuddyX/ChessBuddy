/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { focuses, practiceHistory } = require("../src/lib/learnTraining.ts");
const { activeReviews, scheduledBoard, reconcileReviews } = require("../src/lib/learnRevisions.ts");
const { pool, tracks, positionKey, ratedExercise, reviewBoard } = require("../src/lib/trainingCatalog.ts");
const { planOptions, buildTraining } = require("../src/app/(main)/learn/training/selection.ts");
const { afterMiss, afterRecall } = require("../src/backend/lib/training/repetition.ts");

const start = Date.UTC(2026, 11, 1);
const day = n => start + n * 86400000;
const exerciseId = "loose-target-1";
const focus = "offensive";
const answer = (id, independent = true) => ({ id, independent });
function round(n, answers, skill = focus) {
  return { id: crypto.randomUUID(), focus: skill, finishedAt: new Date(day(n)).toISOString(), answers };
}
const miss = round(0, [answer(exerciseId, false), answer("aim-at-h7-1"), answer("aim-at-h7-5")]);
function review(n, current, independent = true) {
  const pick = scheduledBoard(current);
  return round(n, [{ ...answer(pick.exercise.id, independent), reviewOf: pick.reviewOf, reviewRound: pick.reviewRound }], current.focus);
}
function profile(rounds, revisions = activeReviews(reconcileReviews([], rounds, rounds.length))) {
  return { practice: practiceHistory(rounds), rounds, revisions, signals: [] };
}

test("the Learn clock matches puzzle deadlines, uses two other boards and closes the fourth recall", () => {
  const rounds = [miss];
  let entries = reconcileReviews([], rounds, rounds.length);
  let expected = afterMiss(new Date(start));
  const boards = [];
  for (const [step, n] of [1, 3, 7, 30].entries()) {
    const [item] = activeReviews(entries);
    assert.equal(item.step, step);
    assert.equal(item.dueAt, expected.dueAt.toISOString());
    const pick = scheduledBoard(item);
    assert.equal(pick.exercise.prompt, "What would you play here?");
    boards.push(positionKey(pick.exercise));
    rounds.push(review(n, item));
    entries = reconcileReviews(entries, rounds, rounds.length);
    assert.deepEqual(reconcileReviews(entries, rounds, rounds.length), entries);
    assert.deepEqual(reconcileReviews([], rounds, rounds.length), entries);
    expected = afterRecall(expected, new Date(day(n)));
  }
  assert.equal(expected, null);
  assert.equal(boards[0], boards[2]);
  assert.equal(new Set(boards).size, 3);
  assert.deepEqual(activeReviews(entries), []);
  assert.equal(reconcileReviews(entries, [miss], 1)[0].step, 4);
});

test("all nine skills have legal alternate boards, graded only in the right lesson", () => {
  for (const skill of focuses) {
    for (const source of pool.filter(p => tracks[skill].includes(p.lessonId))) {
      const id = source.exercise.id;
      const seen = new Set();
      for (const step of [0, 1, 3]) {
        const pick = reviewBoard(id, step);
        const exercise = pick.exercise;
        assert.equal(pick.lessonId, source.lessonId);
        assert.equal(new Chess(exercise.fen).move(exercise.move).lan, exercise.move);
        assert.ok(ratedExercise(skill, exercise.id, id));
        if (step > 0) assert.equal(ratedExercise(skill, exercise.id), undefined);
        seen.add(positionKey(exercise));
      }
      assert.equal(seen.size, 3);
    }
  }
  const original = reviewBoard(exerciseId, 0).exercise;
  const duplicate = { ...original, fen: original.fen.split(" ", 4).join(" ") + " 11 42" };
  assert.equal(positionKey(duplicate), positionKey(original));
  assert.notEqual(positionKey({ ...original, fen: original.fen.replace(" w ", " b ") }), positionKey(original));
});

test("early, unrelated and stale recalls cannot advance a review, late recalls keep a day between them", () => {
  const [item] = reconcileReviews([], [miss], 1);
  const wrong = review(1, item);
  wrong.answers[0].id = "aim-at-h7-1";
  const early = review(.9, item);
  const late = review(9, item);
  const stale = review(9, item, false);
  assert.deepEqual(reconcileReviews([item], [early, wrong], 3), [item]);
  const [next] = reconcileReviews([item], [late, stale], 5);
  assert.equal(next.step, 1);
  assert.equal(next.dueAt, new Date(day(10)).toISOString());
  for (const help of [{ hint: 1 }, { hint: 2 }, { mistakes: 1 }]) {
    const failed = review(10, next, false);
    Object.assign(failed.answers[0], help);
    const [reset] = reconcileReviews([next], [failed], 6);
    assert.equal(reset.step, 0);
    assert.equal(reset.dueAt, new Date(day(11)).toISOString());
    assert.equal(scheduledBoard(reset).exercise.id, exerciseId);
    assert.deepEqual(reconcileReviews([reset], [review(12, item)], 7), [reset]);
  }
});

test("the oldest due skill takes priority and future boards stay out of ordinary rounds across skills", () => {
  const defence = round(.4, [answer("spot-danger-1", false)], "defensive");
  const rounds = [miss, defence];
  const training = profile(rounds);
  const early = planOptions(training, [], day(.5));
  for (const option of early) {
    assert.equal(option.reviews.length, 0);
    const plan = buildTraining(option, [], rounds);
    const used = [], answers = [];
    for (let i = 0; i < 3; i++) {
      const pick = plan.next(answers, used);
      assert.ok(![exerciseId, "spot-danger-1"].includes(pick.exercise.id));
      used.push(pick);
      answers.push(answer(pick.exercise.id));
    }
  }
  const [first, second] = planOptions(training, [], day(2));
  assert.equal(first.focus, focus);
  assert.equal(second.focus, "defensive");
  assert.equal(buildTraining(first, [], rounds).first.reviewOf, exerciseId);
});

test("a full queue still produces three distinct boards and no duplicate review targets", () => {
  const rounds = [round(0, ["loose-target-1", "loose-target-5", "aim-at-h7-1"].map(id => answer(id, false)))];
  const training = profile(rounds);
  const [option] = planOptions(training, [], day(1));
  const plan = buildTraining(option, [], rounds);
  assert.equal(plan.reviews.length, 3);
  assert.equal(new Set(plan.reviews.map(p => p.reviewOf)).size, 3);
  assert.equal(new Set(plan.reviews.map(p => positionKey(p.exercise))).size, 3);
  const solved = round(1, plan.reviews.map(p => ({ ...answer(p.exercise.id), reviewOf: p.reviewOf, reviewRound: p.reviewRound })));
  const advanced = profile([...rounds, solved]);
  const next = buildTraining(planOptions(advanced, [], day(3))[0], [], advanced.rounds);
  assert.equal(next.reviews.length, 3);
  assert.equal(new Set(next.reviews.map(p => positionKey(p.exercise))).size, 3);
});

test("a missed game replay keeps a related drill and never stores game material in the queue", () => {
  const game = round(0, [answer("game-" + "a".repeat(24) + "-7", false), answer(exerciseId), answer("aim-at-h7-5")]);
  const entries = activeReviews(reconcileReviews([], [game], 1));
  assert.equal(entries.length, 1);
  assert.equal(entries[0].exerciseId, exerciseId);
  assert.doesNotMatch(JSON.stringify(entries), /game-|"fen":/);
  assert.deepEqual(reconcileReviews([], [{ ...game, finishedAt: undefined }], 1), []);
  assert.deepEqual(reconcileReviews([], [game], 1, 1), []);
});
