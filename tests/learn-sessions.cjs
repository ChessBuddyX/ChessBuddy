/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { guestPack, library, libraryById } = require("../src/backend/lib/puzzles/woodpecker.ts");
const { sessionPuzzles } = require("../src/backend/lib/training/sessionPuzzles.ts");
const { focuses, sessionLengths, sessionLength, practiceHistory, solveTime, bySkill } = require("../src/lib/learnTraining.ts");
const { rateRounds } = require("../src/lib/skillRatings.ts");
const { activeReviews, reconcileReviews, scheduledBoard } = require("../src/lib/learnRevisions.ts");
const { positionKey, ratedExercise } = require("../src/lib/trainingCatalog.ts");
const { matchesSkill } = require("../src/lib/learnPuzzles.ts");
const { planOptions } = require("../src/app/(main)/learn/training/selection.ts");
const { buildSession } = require("../src/app/(main)/learn/training/session.ts");
const { trainingSetup } = require("../src/app/(main)/learn/training/setup.ts");
const { advance, initialPosition } = require("../src/lib/woodpecker.ts");
const now = Date.UTC(2026, 10, 1);
const day = 86400000;
const empty = { signals: [], rounds: [], practice: practiceHistory([]) };
const data = { ...empty, puzzles: sessionPuzzles(empty) };

function play(input, length, focus, success = () => true) {
  const plan = buildSession(planOptions(input, [], now), [], input.rounds, length, focus);
  const used = [], answers = [];
  for (let step = 0; step < length; step++) {
    const pick = plan.next(answers, used);
    assert.ok(pick.reason);
    assert.equal(step === 0 ? plan.first.exercise.id : pick.exercise.id, pick.exercise.id);
    const { id } = pick.exercise;
    assert.ok(!used.some(p => positionKey(p.exercise) === positionKey(pick.exercise)));
    if (focus !== "mixed") assert.equal(pick.focus, focus);
    if (pick.puzzle) {
      assert.ok(matchesSkill(pick.puzzle, pick.focus));
      const { solution } = pick.puzzle;
      let position = initialPosition(pick.puzzle);
      for (let i = 0; i < solution.length; i += 2) position = advance(pick.puzzle, position, solution[i]);
      assert.equal(position.step, solution.length);
    } else if (!pick.gameId) assert.ok(ratedExercise(pick.focus, id, pick.reviewOf));
    used.push(pick);
    answers.push({ id, focus: pick.focus, independent: success(step), ms: 1000 + step, reviewOf: pick.reviewOf,
      reviewRound: pick.reviewRound });
  }
  const round = { id: crypto.randomUUID(), focus: used[0].focus, mixed: focus === "mixed", answers,
    finishedAt: new Date(now).toISOString() };
  return { used, round };
}

test("each standalone training diagram and review variation has a legal opponent move into the intended position", () => {
  const { pool, reviewBoard, nextVariation } = require("../src/lib/trainingCatalog.ts");
  const { validatePosition } = require("../src/app/components/chess/analysisPosition.ts");
  function check(exercise) {
    const setup = trainingSetup(exercise);
    assert.ok(setup?.initialFen, exercise.id);
    const board = new Chess(validatePosition(setup.initialFen));
    assert.notEqual(board.turn(), new Chess(exercise.fen).turn());
    const possible = board.moves({ verbose: true }).filter(m => m.from === setup.lastMove.from && m.to === setup.lastMove.to);
    assert.ok(possible.some(m => positionKey({ fen: m.after }) === positionKey(exercise)), exercise.id);
  }
  for (const { exercise } of pool) {
    check(exercise);
    for (const stage of [1, 3]) {
      const variation = nextVariation(exercise.id, stage, new Set());
      check(reviewBoard(exercise.id, stage, variation).exercise);
    }
  }
  assert.equal(trainingSetup({ id: "game-with-no-history", fen: new Chess().fen() }), undefined);
});

test("all lengths and skills stay playable for mixed results, with or without a library", () => {
  assert.equal(sessionLength(null), 3);
  assert.equal(sessionLength("4"), 3);
  assert.equal(sessionLength("10"), 10);
  for (const length of sessionLengths) for (const focus of [...focuses, "mixed"]) {
    for (const source of [empty, data, { ...empty, puzzles: guestPack() }]) {
      play(source, length, focus, i => !!(i % 2));
      play(source, length, focus, () => false);
      const { used } = play(source, length, focus);
      if (source === data && (length > 3 || focus === "mixed")) assert.ok(used.some(p => p.puzzle));
    }
  }
});

test("mixed sessions preserve each skill, first-try results, active time and only one overall round", () => {
  const { round } = play(data, 10, "mixed", i => i !== 4);
  const totals = practiceHistory([round]);
  const ratings = rateRounds([round], {}, library);
  const parts = bySkill(round);
  assert.ok(parts.length >= 3);
  assert.equal(totals.rounds, 1);
  assert.equal(totals.independent, 9);
  assert.equal(totals.positions, 10);
  assert.equal(totals.solveMs, 10045);
  assert.equal(totals.timed, 10);
  for (const part of parts) {
    assert.equal(totals.byFocus[part.focus].rounds, 1);
    assert.equal(totals.byFocus[part.focus].solveMs, solveTime(part));
    assert.deepEqual(ratings[part.focus], rateRounds([part], {}, library)[part.focus]);
  }
  const old = { focus: "space", answers: [{ id: "space-1", independent: true }] };
  assert.equal(solveTime(old), undefined);
  assert.equal(practiceHistory([old], totals).timed, 10);
  const [review] = activeReviews(reconcileReviews([], [round], 1, 0, library));
  assert.equal(review.focus, round.answers[4].focus);
  assert.equal(review.exerciseId, round.answers[4].id);
});

test("a mix combines due reviews, a personal replay, a weaker skill and a new library challenge", () => {
  const gameId = "a".repeat(24);
  const example = { id: "game-" + gameId + "-3", fen: new Chess().fen(), move: "e2e4", moveNumber: 2, sourceGameId: gameId };
  const profile = { ...data,
    signals: [{ focus: "accuracy", examples: [example], games: 1, evidence: "Missed chance" }],
    recent: { byFocus: { space: { samples: 4, scoreSum: 160, games: 4, criticalMistakes: 0 } } },
    revisions: [{ focus: "defensive", exerciseId: "spot-danger-1", dueAt: new Date(now).toISOString(), lastRound: 1, step: 0 }],
  };
  const { used, round } = play(profile, 5, "mixed", i => i !== 1);
  assert.equal(used[0].reviewOf, "spot-danger-1");
  assert.equal(used[1].gameId, gameId);
  assert.equal(used[2].focus, "accuracy");
  assert.ok(used.some(item => item.focus === "space"));
  assert.ok(used.some(item => item.puzzle));
  const reviews = activeReviews(reconcileReviews([], [round], 1, 0, library));
  assert.equal(reviews[0].exerciseId, used[2].exercise.id);
  assert.equal(reviews[0].focus, "accuracy");
});

test("library choices follow the player's rating and avoid current and recently solved puzzles", () => {
  const picks = [850, 1775].map(rating => {
    const profile = { ...empty, ratings: { offensive: { rating, positions: [], history: [] } } };
    const puzzles = sessionPuzzles(profile);
    assert.ok(puzzles.length <= 27);
    const { used, round } = play({ ...profile, puzzles }, 5, "offensive");
    const chosen = used.find(p => p.puzzle).puzzle;
    assert.ok(!sessionPuzzles({ ...profile, rounds: [round] }).some(p => p.id === chosen.id));
    return chosen.rating;
  });
  assert.ok(picks[1] > picks[0] + 600);
});

test("scheduled reviews can still resolve a retired beginner puzzle", () => {
  const [row] = require("../src/backend/lib/puzzles/retired/woodpecker.json");
  const review = { exerciseId: "lib-" + row.id, step: 0, focus: "offensive", lastRound: 1 };
  assert.ok(!libraryById.has(row.id));
  const puzzles = sessionPuzzles({ ...empty, revisions: [review] });
  assert.equal(scheduledBoard(review, puzzles).puzzle.initialFen, row.initialFen);
});

test("missed library lines review the original puzzle and two distinct related lines before graduating", () => {
  const { round } = play(data, 5, "offensive", i => i !== 2);
  const id = round.answers[2].id;
  assert.ok(libraryById.has(id.slice(4)));
  const rounds = [round], boards = [];
  let rows = reconcileReviews([], rounds, 1, 0, library);
  for (const days of [1, 3, 7, 30]) {
    const [review] = activeReviews(rows);
    const puzzles = sessionPuzzles({ rounds, revisions: [review] });
    const chosen = scheduledBoard(review, puzzles);
    boards.push(chosen.exercise.id);
    assert.ok(matchesSkill(chosen.puzzle, review.focus));
    rounds.push({ ...round, id: crypto.randomUUID(), finishedAt: new Date(now + days * day).toISOString(),
      answers: [{ id: chosen.exercise.id, reviewRound: review.lastRound, reviewOf: id, independent: true }] });
    rows = reconcileReviews(rows, rounds, rounds.length, 0, library);
  }
  assert.equal(boards[0], id);
  assert.equal(boards[2], id);
  assert.equal(new Set(boards).size, 3);
  assert.deepEqual(activeReviews(rows), []);
});
