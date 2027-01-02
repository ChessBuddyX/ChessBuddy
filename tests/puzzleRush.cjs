/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { startRun, updateRun, ratingRange } = require("../src/app/(main)/puzzles/rush/game.ts");
const catalog = require("../src/backend/lib/puzzles/rush/puzzles.json");
const village = require("../src/backend/lib/puzzles/village.json");
const { practicePuzzle } = require("../src/lib/tactics.ts");
const { readRotation, rememberPuzzle } = require("../src/app/(main)/puzzles/rush/rotation.ts");
const { summarize, keepReview, readReview, saveBest, readBest, parseBest } = require("../src/app/(main)/puzzles/rush/records.ts");

const move = (run, uci, now = 100) => updateRun(run, { type: "move", move: uci }, now);
const advance = (run, now = 100) => updateRun(run, { type: "advance" }, now);

function solve(run, now = 100) {
  for (const uci of run.round.solution) {
    if (run.phase === "play") run = move(run, uci, now);
    else {
      assert.equal(run.phase, "reply");
      assert.equal(move(run, uci, now), run);
      run = updateRun(run, { type: "reply" }, now);
    }
  }
  assert.equal(run.phase, "feedback");
  assert.ok(run.history.at(-1).earned);
  assert.equal(move(run, run.round.solution[0]), run);
  return run;
}

function miss(run, now = 100) {
  const game = new Chess(run.round.fen);
  const wrong = game.moves({ verbose: true }).find(m => m.lan !== run.round.solution[run.round.step] && !m.san.endsWith("#"));
  assert.ok(wrong);
  return move(run, wrong.lan, now);
}

function reach(number, run = startRun(3, 0)) {
  while (run.history.length + 1 < number) {
    run = advance(solve(run));
  }
  return run;
}

test("Rush draws all 5,000 distinct playable puzzles from its own catalog and excludes Village", () => {
  const { deck } = startRun(3, 0);
  assert.equal(deck.length, 5000);
  assert.equal(catalog.length, deck.length);
  const available = new Set(catalog);
  const ids = new Set(village.map(row => row.id));
  const positions = new Set(village.flatMap(row => [row.initialFen, practicePuzzle(row).fen])
    .map(fen => fen.split(" ")[0]));
  const bands = [1, 6, 11, 16, 21, 26, 31, 36, 41, 51].map(n => ratingRange(n));
  for (const row of deck) {
    assert.ok(available.delete(row), row.id);
    assert.ok(!ids.has(row.id));
    ids.add(row.id);
    const game = new Chess(row.initialFen);
    const moves = row.moves.split(" ");
    assert.equal(moves.length % 2, 0);
    assert.equal(game.move(moves[0]).lan, moves[0]);
    for (const fen of [row.initialFen, game.fen()]) {
      const board = fen.split(" ")[0];
      assert.ok(!positions.has(board), row.id);
      positions.add(board);
    }
    for (const uci of moves.slice(1)) assert.equal(game.move(uci).lan, uci, row.id);
    assert.equal(bands.filter(({ min, max }) => row.rating >= min && row.rating <= max).length, 1);
    if (row.rating < 600) assert.ok(moves.length <= 4);
    if (row.rating >= 1400) assert.ok(moves.length >= 4);
    if (row.rating >= 1800) assert.ok(moves.length >= 6);
  }
  assert.equal(available.size, 0);
});

test("all timers use the same progression and bosses rise 200–400 over the previous position", () => {
  const bands = [
    [5, 400, 599], [10, 600, 799], [15, 800, 999], [20, 1000, 1199],
    [25, 1200, 1399], [30, 1400, 1599], [35, 1600, 1799], [40, 1800, 1999],
    [50, 2000, 2399], [Infinity, 2400, 3000],
  ];
  for (const minutes of [1, 3, 5]) {
    let run = startRun(minutes, 0);
    const dealt = new Set();
    let previous;
    for (let number = 1; number <= 70; number++) {
      const [, min, max] = bands.find(([end]) => number <= end);
      assert.equal(run.phase, "play");
      const { rating, id, kind, solution } = run.round;
      assert.ok(!dealt.has(id), `Repeated ${id} on #${number}`);
      dealt.add(id);
      if (number % 10 === 0) {
        assert.equal(kind, "boss");
        assert.ok(rating >= previous + 200 && rating <= previous + 400);
        assert.ok(solution.length >= 3);
      } else {
        assert.equal(kind, "standard");
        assert.ok(rating >= min && rating <= max, `#${number} rated ${rating}`);
      }
      previous = rating;
      run = advance(solve(run));
    }
  }
});

test("every possible pre-boss rating has multiple eligible multi-move bosses", () => {
  const bosses = catalog.filter(row => row.moves.split(" ").length >= 4);
  for (const number of [9, 19, 29, 39, 49, 59, 69]) {
    const { min, max } = ratingRange(number);
    const previous = catalog.filter(row => row.rating >= min && row.rating <= max);
    assert.ok(previous.length);
    for (const { rating } of previous) {
      const choices = bosses.filter(row => row.rating >= rating + 200 && row.rating <= rating + 400);
      assert.ok(choices.length >= 2, `Not enough bosses after ${rating}`);
    }
  }
  const ninth = reach(9);
  const boss = advance(miss(ninth));
  assert.equal(boss.round.kind, "boss");
  assert.ok(boss.round.rating - ninth.round.rating >= 200 && boss.round.rating - ninth.round.rating <= 400);
});

test("replays rotate through the opening range across timers and honor earlier challenge history", t => {
  const storage = require("../src/app/playerStorage.ts").playerStorage;
  const data = new Map();
  t.mock.method(storage, "getItem", key => data.get(key) ?? null);
  t.mock.method(storage, "setItem", (key, value) => data.set(key, value));
  // Keep the shuffle deterministic without recording millions of mock calls.
  const random = Math.random;
  t.after(() => { Math.random = random; });
  Math.random = () => 0.5;
  const key = "rush.player";
  const played = new Set();
  const opening = catalog.filter(row => row.rating < 600);
  for (let i = 0; i < opening.length; i++) {
    const run = startRun([1, 3, 5][i % 3], 0, readRotation(key));
    assert.ok(!played.has(run.round.id));
    played.add(run.round.id);
    rememberPuzzle(key, run.round.id);
  }
  assert.deepEqual(played, new Set(opening.map(row => row.id)));
  assert.deepEqual(readRotation("rush.other"), { counts: {}, recent: [] });
  const shown = readRotation(key);
  const next = startRun(3, 0, shown).round.id;
  assert.ok(!shown.recent.includes(next));
  rememberPuzzle(key, next);
  assert.equal(readRotation(key).counts[next], 2);
  data.set(key, JSON.stringify({ safe: opening.slice(1).map(row => row.id) }));
  assert.equal(startRun(1, 0, readRotation(key)).round.id, opening[0].id);
  data.set(key, "corrupt");
  assert.deepEqual(readRotation(key), { counts: {}, recent: [] });
});

test("combo upgrades apply to subsequent puzzles, illegal drops are free and a miss resets the multiplier", () => {
  const fourth = reach(4);
  assert.equal(fourth.score, 300);
  assert.equal(fourth.round.points, 150);
  const seventh = reach(7, fourth);
  assert.equal(seventh.score, 750);
  assert.equal(seventh.round.points, 200);
  assert.equal(move(seventh, "a1a1"), seventh);
  const missed = miss(seventh);
  assert.equal(missed.combo, 0);
  assert.equal(missed.bestCombo, 6);
  assert.equal(missed.lives, 4);
  assert.equal(missed.score, seventh.score);
  assert.ok(missed.history.at(-1).missed.best);
  assert.equal(advance(missed).round.points, 100);
});

test("fifth puzzles start immediately, use combo points and cost one life per miss", () => {
  const fifth = reach(5);
  assert.equal(fifth.phase, "play");
  assert.equal(fifth.deadline, 180000);
  assert.equal(updateRun(fifth, { type: "tick" }, fifth.deadline).reason, "Time’s up");
  assert.equal(solve(fifth).score, fifth.score + 150);
  assert.equal(reach(15).round.points, 200);
  let next = fifth;
  for (const lives of [4, 3, 2, 1, 0]) {
    next = advance(miss(next));
    assert.equal(next.lives, lives);
  }
  assert.equal(next.reason, "Out of lives");
});

test("each tenth attempt adds 15 seconds once, triples points and rewards consecutive boss wins", () => {
  const ninth = reach(9);
  const boss = advance(solve(ninth));
  assert.equal(boss.round.kind, "boss");
  assert.equal(boss.deadline, ninth.deadline + 15000);
  assert.equal(boss.round.points, 600);
  assert.equal(advance(boss), boss);
  const first = move(boss, boss.round.solution[0]);
  assert.equal(first.phase, "reply");
  assert.equal(first.score, boss.score);
  assert.equal(first.deadline, boss.deadline);
  const won = solve(boss);
  assert.equal(won.score, boss.score + 600);
  assert.equal(won.bossStreak, 1);
  const eleventh = advance(won);
  const second = reach(20, advance(miss(eleventh)));
  assert.equal(second.round.kind, "boss");
  assert.equal(second.round.bonus, 100);
  const repeatWin = solve(second);
  assert.equal(repeatWin.score, second.score + 700);
  assert.equal(repeatWin.bossStreak, 2);
  const lost = miss(second);
  assert.equal(lost.bossStreak, 0);
  assert.equal(reach(30, advance(lost)).round.bonus, 0);
});

test("time expiry wins races with moves and automatic replies, and results cannot be changed", () => {
  for (const duration of [1, 3, 5]) {
    const run = startRun(duration, 100);
    assert.equal(run.deadline, 100 + duration * 60000);
    const late = move(run, run.round.solution[0], run.deadline);
    assert.equal(late.reason, "Time’s up");
    assert.equal(late.score, 0);
    assert.equal(advance(late), late);
    assert.equal(updateRun(run, { type: "tick" }, run.deadline + 500).phase, "over");
    assert.equal(updateRun(run, { type: "end" }, 110).reason, "Run ended");
  }
  const boss = reach(10);
  const waiting = move(boss, boss.round.solution[0], boss.deadline - 1);
  assert.equal(updateRun(waiting, { type: "reply" }, boss.deadline + 1).reason, "Time’s up");
});

test("a correct first move cannot bank points if a later move loses the puzzle", () => {
  const pack = require("../src/app/(main)/puzzles/guestPack.json");
  const run = startRun(1, 0);
  Object.assign(run.round, practicePuzzle(pack.find(row => row.id === "0vTXD")), { side: "white" });
  const first = move(run, run.round.solution[0]);
  const reply = updateRun(first, { type: "reply" }, 400);
  assert.equal(reply.round.side, run.round.side);
  assert.equal(reply.round.step, 2);
  assert.equal(reply.phase, "play");
  const lost = miss(reply, 500);
  assert.equal(lost.score, run.score);
  assert.equal(lost.history.at(-1).missed.fen, reply.round.fen);
  assert.equal(lost.lives, 4);
});

test("every equipped Buddy starts with five lives and applies its own automatic perk", () => {
  const start = buddy => startRun(3, 0, undefined, buddy);
  const { buddyNames } = require("../src/app/buddyChat.ts");
  for (const buddy of buddyNames) {
    const run = start(buddy);
    assert.equal(run.buddy, buddy);
    assert.equal(run.lives, 5);
    assert.equal(run.deadline, 180000);
    assert.equal(run.perkUsed, false);
  }

  const third = reach(3, start("ToT"));
  assert.equal(third.deadline, 180000);
  assert.equal(advance(solve(third)).deadline, 182000);
  assert.equal(advance(miss(third)).deadline, 180000);

  const fox = reach(4, start("Ember Fox"));
  assert.equal(fox.score, 300);
  const won = solve(fox);
  assert.equal(won.score, 475);
  assert.equal(solve(advance(won)).score, 650);

  const frost = advance(miss(start("Frostwing")));
  assert.equal(frost.deadline, 183000);
  assert.equal(advance(solve(frost)).deadline, 183000);

  const blocked = miss(start("Iron Rook"));
  assert.equal(blocked.lives, 5);
  assert.ok(blocked.history[0].missed);
  assert.equal(miss(advance(blocked)).lives, 4);
  assert.equal(miss(reach(5, start("Iron Rook"))).lives, 5);

  const saved = miss(reach(4, start("Jade Ronin")));
  assert.equal(saved.combo, 3);
  assert.equal(saved.lives, 4);
  const next = advance(saved);
  assert.equal(miss(next).combo, 0);

  const rescue = miss({ ...reach(5, start("The Eternal Pawn")), lives: 1 });
  assert.equal(rescue.lives, 1);
  assert.equal(rescue.history.at(-1).lifeCost, 0);
  assert.equal(advance(miss(advance(rescue))).reason, "Out of lives");

  const boss = reach(10, start("War Fan"));
  assert.equal(solve(boss).score, boss.score + 700);
  assert.equal(miss(boss).score, boss.score);
});

test("only the best score and its solve count are saved for each player and timer", t => {
  const storage = require("../src/app/playerStorage.ts").playerStorage;
  const data = new Map();
  t.mock.method(storage, "getItem", key => data.get(key) ?? null);
  t.mock.method(storage, "setItem", (key, value) => data.set(key, value));
  const key = "chessbuddy.rush.player.3";
  const first = summarize(updateRun(advance(miss(reach(4))), { type: "end" }, 130), 3);
  saveBest(key, first);
  assert.deepEqual(JSON.parse(data.get(key)), { score: 300, solved: 3 });
  saveBest(key, { ...first, score: 200, solved: 2 });
  assert.deepEqual(parseBest(readBest(key)), { score: 300, solved: 3 });
  saveBest(key, { ...first, score: 450, solved: 2 });
  assert.deepEqual(parseBest(readBest(key)), { score: 450, solved: 2 });
  saveBest(key, { ...first, score: 450, solved: 4 });
  assert.deepEqual(parseBest(readBest(key)), { score: 450, solved: 4 });
  assert.equal(readBest("chessbuddy.rush.player.1"), null);
  assert.equal(readBest("chessbuddy.rush.other.3"), null);
  saveBest("chessbuddy.rush.player.1", { ...first, minutes: 1, score: 100, solved: 1 });
  saveBest("chessbuddy.rush.player.5", { ...first, minutes: 5, score: 750, solved: 6 });
  assert.deepEqual([1, 3, 5].map(minutes => parseBest(readBest(`chessbuddy.rush.player.${minutes}`))), [
    { score: 100, solved: 1 }, { score: 450, solved: 4 }, { score: 750, solved: 6 },
  ]);
  data.set(key, "700");
  saveBest(key, first);
  assert.deepEqual(parseBest(readBest(key)), { score: 700 });
  assert.equal(parseBest("corrupt").score, 0);
});

test("Analysis Back restores just this player's results and misses on the original history entry", t => {
  const previous = global.window;
  const history = { state: { existing: true }, replaceState(value) { this.state = structuredClone(value); } };
  global.window = { history };
  t.after(() => { if (previous) global.window = previous; else delete global.window; });
  const run = updateRun(advance(miss(advance(miss(reach(3))))), { type: "end" }, 150);
  const summary = summarize(run, 1);
  keepReview("player.one", summary);
  const original = history.state;
  assert.equal(original.existing, true);
  assert.equal("deck" in original.rushReview.summary, false);
  assert.deepEqual(summary.misses.map(m => m.number), [3, 4]);
  history.state = {};
  assert.equal(readReview("player.one"), null);
  history.state = original;
  assert.deepEqual(readReview("player.one"), summary);
  assert.equal(readReview("player.two"), null);
  keepReview("player.one", null);
  assert.deepEqual(history.state, { existing: true });
});

test("mode taps start the glide before navigation and can reverse while the route is pending", t => {
  const { PuzzleModes } = require("../src/app/components/puzzles/PuzzleModes.tsx");
  const events = [];
  let selected = "daily";
  function onSelect(tab) {
    selected = tab;
    events.push(tab);
  }
  const location = new URL("https://local.test/puzzles?tab=daily");
  global.window = { location, history: { pushState(_state, _title, href) {
    events.push(href);
    location.href = new URL(href, location).href;
  } } };
  t.after(() => { delete global.window; });
  const render = () => PuzzleModes({ active: selected, level: null, onSelect }).props.children;
  function tap(index) {
    const preventDefault = t.mock.fn();
    render()[1][index].props.onNavigate({ preventDefault });
    assert.equal(preventDefault.mock.callCount(), 1);
    const [pill, links] = render();
    assert.equal(pill.props.style.transform, `translateX(${index * 100}%)`);
    assert.equal(links[index].props["aria-current"], "page");
    assert.equal(links.filter(link => link.props["aria-current"]).length, 1);
  }
  tap(2);
  tap(1);
  tap(2);
  tap(2);
  tap(0);
  assert.deepEqual(events, [
    "rush", "/puzzles?tab=rush", "practice", "/puzzles?tab=practice",
    "rush", "/puzzles?tab=rush", "daily", "/puzzles?tab=daily",
  ]);
});

test("puzzle handoffs expose loading status only while waiting and keep navigation outside", t => {
  const previous = require.extensions[".css"];
  require.extensions[".css"] = module => { module.exports = { card: "card", leaving: "leaving", entering: "entering" }; };
  t.after(() => {
    if (previous) require.extensions[".css"] = previous;
    else delete require.extensions[".css"];
  });
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { PuzzleHandoff } = require("../src/app/(main)/puzzles/PuzzleHandoff.tsx");
  for (const [view, text] of [["board", "Preparing the position"], ["guest", "Preparing the position"],
    ["village", "Loading Puzzle Village"], ["rush", "Loading Puzzle Rush"], ["results", "Loading Puzzle Rush"]]) {
    const render = pending => renderToStaticMarkup(createElement(PuzzleHandoff, { view, pending }, "Real content"));
    const waiting = render(true);
    assert.ok(waiting.includes(text));
    assert.match(waiting, /role="status"/);
    assert.match(waiting, /hidden="">Real content/);
    assert.doesNotMatch(waiting, /Puzzle modes|animate-spin/);
    const ready = render(false);
    assert.match(ready, /class="leaving" aria-hidden="true"/);
    assert.match(ready, /class="entering">Real content/);
  }
});

test("Rush shows the selected timer’s highest score, regular fifth puzzle and boss stakes", async t => {
  const navigation = require.resolve("next/navigation");
  const original = require(navigation);
  require.cache[navigation].exports = { ...original, useRouter: () => ({ push() {} }) };
  t.after(() => { require.cache[navigation].exports = original; });
  require.extensions[".css"] = module => { module.exports = {}; };
  // Match the ESM entry point Next uses for the chessboard.
  const path = require.resolve("react-chessboard");
  const previous = require.cache[path];
  require.cache[path] = { loaded: true, exports: await import("react-chessboard") };
  t.after(() => { if (previous) require.cache[path] = previous; else delete require.cache[path]; });
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { puzzleModes, PuzzleModes } = require("../src/app/components/puzzles/PuzzleModes.tsx");
  const { default: Rush, Results } = require("../src/app/(main)/puzzles/rush/PuzzleRush.tsx");
  const Board = require("../src/app/(main)/puzzles/rush/RushBoard.tsx").default;
  const render = run => renderToStaticMarkup(createElement(Board, { run, minutes: 3, send() {}, leave() {} }));
  assert.deepEqual(puzzleModes.map(mode => mode.label), ["Daily", "Practice", "Puzzle Rush"]);
  const lobby = renderToStaticMarkup(createElement(Rush));
  assert.doesNotMatch(lobby, /Puzzle modes/);
  const modes = renderToStaticMarkup(createElement(PuzzleModes, { active: "rush", level: "4" }));
  assert.match(modes, /href="\/puzzles\?tab=rush"/);
  assert.match(modes, /practice&amp;level=4/);
  assert.match(modes, /translateX\(200%\)/);
  assert.match(lobby, /Start rush/);
  assert.match(lobby, /Highest score/);
  assert.doesNotMatch(lobby, /Risk or Reward|Device best|Session best|Puzzles from Lichess|Rush scores are separate/);
  assert.match(lobby, /five lives/);
  assert.match(lobby, /2s every 3 solves/);
  const first = render(startRun(3, 0));
  assert.match(first, /role="timer">3:00/);
  assert.match(first, /Puzzle #1 · 400–599/);
  assert.match(first, /5 lives left/);
  assert.match(first, /data-playable="true"/);
  const fifth = render(reach(5));
  assert.match(fifth, /Puzzle #5 · 400–599/);
  assert.match(fifth, /150 pts/);
  assert.match(fifth, /data-playable="true"/);
  assert.doesNotMatch(fifth, /Clock paused|Risky|350 pts/);
  const tenth = reach(10);
  const boss = render(tenth);
  assert.match(boss, /data-boss="true"/);
  assert.match(boss, /Boss puzzle #10 · \+15s/);
  assert.ok(boss.includes(`Rating ${tenth.round.rating} (+${tenth.round.rating - tenth.history[8].rating})`));
  assert.match(render(solve(tenth)), /Triple points/);
  assert.match(boss, /\+600 pts/);
  const protectedMiss = miss(startRun(5, 0, undefined, "Iron Rook"));
  assert.match(render(protectedMiss), /Life protected/);
  assert.match(render(protectedMiss), /No life lost/);
  const summary = summarize(updateRun(advance(miss(advance(protectedMiss))), { type: "end" }, 300), 5);
  const results = renderToStaticMarkup(createElement(Results, { summary, player: "player.one" }));
  assert.match(results, /Review mistakes/);
  assert.equal((results.match(/Analyze puzzle/g) ?? []).length, 2);
  for (const { fen } of summary.misses) {
    const query = new URLSearchParams({ fen, side: fen.split(" ")[1] === "w" ? "white" : "black" });
    assert.ok(results.includes("/analysis?" + query.toString().replaceAll("&", "&amp;")));
  }

  await t.test("guests get just one minute, no record or review save, and no navigation guard", t => {
    const provider = require("../src/app/components/guest/GuestProvider.tsx");
    const guard = t.mock.method(require("../src/app/hooks/useGameExit.ts"), "useGameExit");
    t.mock.method(provider, "useGuest", () => ({ guest: true }));
    const guestLobby = renderToStaticMarkup(createElement(Rush));
    assert.match(guestLobby, /aria-pressed="true">1 min/);
    assert.match(guestLobby, /aria-label="3 min, sign in to unlock"/);
    assert.match(guestLobby, /aria-label="5 min, sign in to unlock"/);
    assert.doesNotMatch(guestLobby, /Highest score|Save score/);
    assert.doesNotMatch(lobby, /sign in to unlock/);
    assert.match(lobby, /aria-pressed="true">3 min/);
    const run = startRun(1, 0);
    const board = renderToStaticMarkup(createElement(Board, { run, minutes: 1, send() {}, leave() {} }));
    assert.match(board, /role="timer">1:00/);
    const [options] = guard.mock.calls[0].arguments;
    assert.equal(options.enabled, false);
    assert.equal(options.warnOnUnload, false);
    const finished = summarize(updateRun(advance(miss(run)), { type: "end" }, 300), 1);
    const reviews = Results({ summary: finished }).props.children.at(-1).props.children[1];
    assert.equal(reviews.length, 1);
    assert.equal(reviews[0].props.onNavigate, undefined);
  });
});
