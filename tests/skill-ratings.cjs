/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { focuses, practiceHistory } = require("../src/lib/learnTraining.ts");
const { rateRounds, ratingWindow } = require("../src/lib/skillRatings.ts");
const { assessSkill } = require("../src/lib/skillInsights.ts");
const { pool, tracks } = require("../src/lib/trainingCatalog.ts");
const { planOptions, buildTraining } = require("../src/app/(main)/learn/training/selection.ts");
const now = Date.parse("2026-12-01T00:00:00Z");
const day = 86_400_000;

function round(focus, n, ok = true) {
  const catalog = pool.filter(p => tracks[focus].includes(p.lessonId));
  const answers = Array.from({ length: 3 }, (_, i) => ({
    id: catalog[(n * 3 + i) % catalog.length].exercise.id,
    independent: ok,
  }));
  return { id: focus + n, focus, finishedAt: new Date(now).toISOString(), answers };
}
function data(...rounds) {
  return { rounds, signals: [], games: { byFocus: {} }, practice: practiceHistory(rounds), ratings: rateRounds(rounds) };
}
function skill(profile, focus = "offensive", at = now) {
  return assessSkill(profile, focus, at);
}

test("each focus has an independent rating and changes only on a graded position", () => {
  const rounds = focuses.map(f => round(f, 0));
  const previous = rateRounds(rounds);
  for (const focus of focuses) {
    const next = rateRounds([round(focus, 1, false)], previous);
    assert.equal(previous[focus].history.length, 1);
    assert.ok(previous[focus].rating > 1000);
    assert.ok(next[focus].rating < previous[focus].rating);
    for (const other of focuses.filter(f => f !== focus)) assert.deepEqual(next[other], previous[other]);
  }
  const example = round("defensive", 0);
  example.answers[0].id = "game-" + "a".repeat(24) + "-45";
  const current = data(example);
  assert.equal(current.practice.independent, 3);
  assert.equal(current.ratings.defensive.history[0].positions, 2);
  assert.equal(current.ratings.defensive.history[0].independent, 2);
  assert.deepEqual(rateRounds([{ ...example, answers: [example.answers[0]] }]), {});
});

test("difficulty, hints, wrong moves and repeats have distinct rating effects", () => {
  const single = (outcome = {}, id = "loose-target-1") => ({ ...round("offensive", 0),
    answers: [{ id, independent: false, ...outcome }] });
  const points = (...args) => rateRounds([single(...args)]).offensive.rating - 1000;
  assert.ok(points({ independent: true }, "battery-1") > points({ independent: true }));
  assert.ok(points({ hint: 1 }) < 0);
  assert.ok(points({ hint: 1 }) > points({ mistakes: 1 }));
  assert.ok(points({ mistakes: 1 }) > points({ mistakes: 2 }));
  assert.ok(points({ mistakes: 2 }) > points({ hint: 2 }));
  assert.ok(points({ hint: 2 }, "battery-1") > points({ hint: 2 }));
  const before = rateRounds([single({ independent: true })]);
  const repeat = rateRounds([{ ...single({ independent: true }), id: "repeat" }], before);
  const fresh = rateRounds([{ ...single({ independent: true }, "aim-at-h7-1"), id: "fresh" }], before);
  assert.ok(repeat.offensive.rating < fresh.offensive.rating);
});

test("confidence depends on varied practice, and snapshots stay bounded without restarting ratings", () => {
  const same = Array.from({ length: 5 }, (_, i) => ({ ...round("offensive", 0), id: String(i) }));
  assert.equal(skill(data(...same)).status, "Gathering evidence");
  const rounds = Array.from({ length: 50 }, (_, i) => round("offensive", i));
  const current = data(...rounds);
  assert.equal(skill(current).confidence, "High");
  const rating = current.ratings.offensive;
  assert.equal(rating.history.length, ratingWindow);
  assert.equal(rating.positions.length, ratingWindow);
  assert.equal(rating.history[0].before, rateRounds(rounds.slice(0, -ratingWindow)).offensive.rating);
  assert.deepEqual(current.ratings, rateRounds(rounds.slice(20), rateRounds(rounds.slice(0, 20))));
});

test("consistent strengths get a harder challenge, then reassessment after 30 days with no passive loss", () => {
  const good = [0, 1, 2].map(i => round("offensive", i));
  const profile = data(...good);
  const strong = skill(profile);
  assert.equal(strong.confidence, "Moderate");
  assert.equal(strong.status, "Strength");
  const [option] = planOptions(profile, [], now);
  assert.equal(option.challenge, true);
  assert.ok(buildTraining(option, [], good).first.level > 3);
  const later = data(...good, round("safety", 0));
  assert.equal(planOptions(later, [], now).some(item => item.challenge), false);
  assert.equal(skill(later, "offensive", now + 30 * day - 1).status, "Strength");
  const [due] = planOptions(later, [], now + 30 * day);
  assert.equal(due.insight.status, "Reassess");
  assert.equal(due.insight.skill.rating, strong.skill.rating);
  const today = { ...round("offensive", 3), finishedAt: new Date(now + 30 * day).toISOString() };
  assert.equal(skill(data(...good, today), "offensive", now + 30 * day).status, "Strength");
  assert.equal(skill(data(...good.map(r => ({ ...r, finishedAt: undefined })))).status, "Strength");
});

test("rank persistent weaknesses by recent performance and lifetime evidence", () => {
  const profile = data(...[0, 1, 2, 3].flatMap(i => [round("offensive", i, false), round("space", i, false)]));
  profile.practice.byFocus.offensive = { positions: 30, independent: 17, rounds: 10 };
  const [first, second] = planOptions(profile, [], now);
  assert.equal(first.insight.status, "Weakness");
  assert.equal(first.focus, "space");
  assert.equal(second.insight.status, "Weakness");
  assert.equal(second.focus, "offensive");
  assert.equal(skill(data(round("offensive", 0, false))).status, "Gathering evidence");
  const recovered = data(...profile.rounds, ...[4, 5, 6, 7].map(i => round("offensive", i)));
  assert.equal(skill(recovered).status, "Developing");
});

test("game evidence needs repeated findings and can contradict easy practice", () => {
  const current = data();
  const counts = { games: 1, opportunities: 9, missed: 6, criticalMistakes: 0, samples: 0, scoreSum: 0, missedGames: 1 };
  current.recent = { byFocus: { offensive: counts } };
  assert.equal(skill(current).status, "Gathering evidence");
  counts.games = 3;
  assert.equal(skill(current).status, "Developing");
  counts.missedGames = 2;
  assert.equal(skill(current).status, "Weakness");
  const good = data(...[0, 1, 2].map(i => round("offensive", i)));
  assert.equal(skill({ ...good, recent: current.recent }).status, "Weakness");
  Object.assign(counts, { missed: 0, missedGames: 0 });
  assert.equal(skill(current).status, "Strength");
  assert.equal(skill(current).skill, undefined);
  const weak = data(...[0, 1, 2].map(i => round("offensive", i, false)));
  const mixed = skill({ ...weak, recent: current.recent });
  assert.equal(mixed.status, "Weakness");
  assert.equal(mixed.reason, mixed.practiceEvidence);
  current.games.byFocus.offensive = { ...counts, opportunities: 40, missed: 20 };
  assert.equal(skill(current).status, "Developing");
  Object.assign(counts, { opportunities: 0, criticalMistakes: 3, missedGames: 3, criticalGames: 1 });
  assert.equal(skill(current).status, "Gathering evidence");
  counts.criticalGames = 3;
  assert.equal(skill(current).status, "Weakness");
  current.recent.byFocus.activity = { games: 3, samples: 3, scoreSum: 180 };
  assert.equal(skill(current, "activity").status, "Weakness");
  current.recent.byFocus.activity.scoreSum = 270;
  assert.equal(skill(current, "activity").status, "Strength");
});
