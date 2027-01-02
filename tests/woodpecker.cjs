/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { randomUUID } = require("node:crypto");
const { Chess } = require("chess.js");
const { NextRequest } = require("next/server");
const { practicePuzzle } = require("../src/lib/tactics.ts");
const {
  currentCycle, cycleHistory, cycleRecord, cycleStats, cycles, duration, makeSet, pageSize, replayTurns, scoreAttempt, ratingBands,
} = require("../src/lib/woodpecker.ts");
const catalog = require("../src/backend/lib/puzzles/village.json");
const rush = require("../src/backend/lib/puzzles/rush/puzzles.json");
const retired = require("../src/backend/lib/puzzles/retired/woodpecker.json");
const guest = require("../src/app/(main)/puzzles/guestPack.json");
const { GET, POST } = require("../src/app/api/learn/woodpecker/route.ts");
const Stored = require("../src/backend/models/WoodpeckerSet.ts").default;
const Puzzle = require("../src/backend/models/Puzzle.ts").default;
const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
const bank = require("../src/backend/lib/puzzles/woodpecker.ts");
const { boardReaction } = require("../src/app/components/useToTReaction.ts");
const { buddyNames, woodpeckerPraise } = require("../src/app/buddyChat.ts");
const { createOpponentAnalysis } = require("../src/app/(main)/learn/woodpecker/opponentAccuracy.ts");
const Engine = require("../src/app/stockfish/engine.ts").default;

const library = guest.map(row => ({
  id: row.id, source: "library", themes: [row.theme], ...practicePuzzle(row),
}));
const create = { action: "create", name: "  Mate sprint  ", ids: ["1aq1P", "0vTXD"], key: randomUUID() };
const attempt = (offset, turns) => ({ action: "solve", key: create.key, offset, turns, ms: 2300 });

test("25,500 playable puzzles exclude retired, Rush and Practice IDs, setup boards and solving boards", () => {
  const excluded = [...catalog, ...guest, ...rush, ...retired];
  const ids = new Set(excluded.map(item => item.id));
  const boards = new Set(excluded.flatMap(item => [item.initialFen, practicePuzzle(item).fen])
    .map(fen => fen.split(" ")[0]));
  const sizes = { beginner: 1500, intermediate: 4000, advanced: 10000, expert: 10000 };
  assert.equal(bank.library.length, 25500);
  assert.equal(bank.libraryById.size, 25500);
  for (const band of ratingBands) {
    const rows = require("../src/backend/lib/puzzles/woodpecker/" + band.key + ".json");
    assert.equal(rows.length, sizes[band.key]);
    for (const row of rows) {
      assert.ok(row.rating >= band.min && row.rating <= band.max, row.id);
      assert.equal(ids.has(row.id), false, row.id);
      ids.add(row.id);
      const puzzle = bank.libraryById.get(row.id).resolve();
      assert.equal(puzzle.initialFen, row.initialFen, row.id);
      for (const fen of [row.initialFen, puzzle.fen]) {
        const board = fen.split(" ")[0];
        assert.equal(boards.has(board), false, row.id);
        boards.add(board);
      }
      const played = replayTurns(puzzle, puzzle.solution.filter((_, i) => i % 2 === 0));
      assert.equal(played.step, puzzle.solution.length, row.id);
      assert.equal(played.mistakes, 0, row.id);
    }
  }
  assert.equal(new Set(bank.guestPack().map(p => p.id)).size, 16);
  assert.ok(bank.guestPack().every(p => bank.libraryById.has(p.id)));
  assert.deepEqual(bank.guestPack().slice(0, 8).map(p => p.id), bank.starter.ids);
});

test("retired beginner lines remain playable by ID without entering new sets", () => {
  assert.equal(retired.length, 250);
  for (const row of retired) {
    assert.ok(!bank.libraryById.has(row.id));
    const puzzle = bank.savedLibraryEntry(row.id).resolve();
    assert.equal(puzzle.initialFen, row.initialFen);
    assert.deepEqual(puzzle.solution, row.moves.split(" ").slice(1));
    const played = replayTurns(puzzle, puzzle.solution.filter((_, i) => i % 2 === 0));
    assert.equal(played.step, puzzle.solution.length, row.id);
    assert.equal(played.mistakes, 0, row.id);
  }
});

test("each Woodpecker expansion uses theme combinations absent from earlier batches", () => {
  const first = { beginner: 1500, intermediate: 1750, advanced: 3250, expert: 3250 };
  const second = { beginner: 1500, intermediate: 3750, advanced: 7250, expert: 7250 };
  const batches = [[], [...retired], [], []];
  for (const { key } of ratingBands) {
    const rows = require("../src/backend/lib/puzzles/woodpecker/" + key + ".json");
    batches[0].push(...rows.slice(0, 1250));
    batches[1].push(...rows.slice(1250, first[key]));
    batches[2].push(...rows.slice(first[key], second[key]));
    batches[3].push(...rows.slice(second[key]));
  }
  assert.deepEqual(batches.map(rows => rows.length), [5000, 5000, 10000, 5750]);
  const combination = row => row.themes.split(" ").sort().join(" ");
  const prior = new Set();
  for (const batch of batches) {
    for (const row of batch) assert.ok(!prior.has(combination(row)), row.id);
    for (const row of batch) prior.add(combination(row));
  }
});

test("Woodpecker finishes use Great except for actual mate, with five lines per buddy", () => {
  const [mate, fork] = bank.guestPack();
  assert.equal(boardReaction(undefined, replayTurns(mate, ["h2f2"]).fen, "woodpecker"), "checkmate");
  assert.equal(boardReaction(undefined, replayTurns(fork, ["e4c5", "c5d7"]).fen, "woodpecker"), "great");
  assert.equal(boardReaction(undefined, fork.fen, true), "celebration");
  assert.equal(boardReaction("Wrong"), "alert");
  for (const name of buddyNames) {
    const lines = woodpeckerPraise[name];
    assert.equal(lines.length, 5, name);
    assert.equal(new Set(lines).size, 5, name);
    assert.ok(lines.every(line => line.trim() && !/checkmate/i.test(line)), name);
  }
});

test("the opening, player move and opponent reply have distinct playable boards", () => {
  const puzzle = bank.guestPack()[1];
  const board = new Chess(puzzle.initialFen);
  assert.equal(replayTurns(puzzle, []).beforeOpponent, puzzle.initialFen);
  board.move(puzzle.lastMove);
  assert.equal(board.fen(), puzzle.fen);
  const turn = replayTurns(puzzle, ["e4c5"]);
  assert.equal(turn.played.after, board.move("e4c5").after);
  assert.equal(turn.beforeOpponent, turn.played.after);
  assert.equal(turn.fen, board.move("b7c8").after);
  assert.deepEqual(turn.lastMove, { from: "b7", to: "c8" });
  assert.equal(turn.step, 2);
});

test("opponent grades use Stockfish on both sides of the move and reuse the grade across cycles", async t => {
  const [forced, fork] = bank.guestPack();
  const calls = [];
  t.mock.method(Engine.prototype, "analyzePosition", async (fen, depth, count) => {
    calls.push(fen);
    return new Chess(fen).moves({ verbose: true }).slice(0, count).map((move, index) => ({
      depth, multipv: index + 1, pv: move.lan,
      positionEvaluation: fen === fork.fen ? "750" : "0",
    }));
  });
  const analysis = createOpponentAnalysis();
  const signal = new AbortController().signal;
  const grade = p => analysis.grade(p.initialFen, p.fen, p.lastMove, signal);
  assert.equal(await grade(forced), "Best");
  assert.equal(await grade(fork), "Blunder");
  analysis.close();
  assert.equal(await grade(fork), "Blunder");
  assert.deepEqual(calls, [forced.initialFen, forced.fen, fork.initialFen, fork.fen]);
  assert.equal(await analysis.grade(fork.initialFen, forced.fen, fork.lastMove, signal), undefined);
  assert.equal(calls.length, 4);
});

test("wrong moves remain visible without changing the retry position or losing mistakes", () => {
  const puzzle = bank.guestPack()[1];
  const start = replayTurns(puzzle, ["e4c5"]);
  const turns = ["e4c5", "c5e4"];
  const wrong = replayTurns(puzzle, turns);
  assert.equal(wrong.wrong, true);
  assert.equal(wrong.played.after, new Chess(start.fen).move("c5e4").after);
  assert.equal(wrong.fen, start.fen);
  assert.equal(wrong.beforeOpponent, start.beforeOpponent);
  assert.equal(wrong.step, start.step);
  assert.equal(wrong.mistakes, 1);
  const hint = replayTurns(puzzle, [...turns, "hint"]);
  assert.equal(hint.played, null);
  assert.equal(hint.wrong, false);
  assert.equal(hint.hint, 1);
  assert.equal(hint.fen, start.fen);
  assert.equal(hint.beforeOpponent, start.beforeOpponent);
  const solved = replayTurns(puzzle, [...turns, "c5d7"]);
  assert.equal(solved.step, puzzle.solution.length);
  assert.equal(solved.beforeOpponent, undefined);
  assert.equal(solved.mistakes, 1);
  assert.equal(solved.hinted, false);
});

test("every library and guest line replays through automatic replies", () => {
  for (const row of [...catalog, ...guest]) {
    const puzzle = practicePuzzle(row);
    const turns = puzzle.solution.filter((_, i) => i % 2 === 0);
    const played = replayTurns(puzzle, turns);
    assert.equal(played.step, puzzle.solution.length, row.id);
    assert.equal(played.mistakes, 0, row.id);
    assert.equal(played.hinted, false, row.id);
  }
});

test("seven cycles preserve order and separate hints, mistakes, time and first-try accuracy", () => {
  const set = makeSet(create, library);
  assert.equal(set.name, "Mate sprint");
  assert.deepEqual(set.puzzles.map(p => p.id), create.ids);
  for (const ids of [[], ["1aq1P", "1aq1P"], ["foreign"]]) {
    assert.equal(makeSet({ ...create, ids }, library), null);
  }
  assert.equal(cycleStats(set, 0).accuracy, null);
  assert.equal(scoreAttempt(set, attempt(0, ["d1d2"])), null);
  assert.equal(scoreAttempt(set, attempt(0, ["a1a1"])), null);
  assert.equal(scoreAttempt(set, attempt(0, ["d1d8", "hint"])), null);
  assert.equal(scoreAttempt(set, attempt(1, ["g4c8", "c8e8"])), null);
  for (let cycle = 0; cycle < cycles; cycle++) {
    assert.equal(currentCycle(set), cycle);
    const offset = cycle * 2;
    const turns = cycle === 0 ? ["d1d2", "hint", "d1d8"] : ["d1d8"];
    const first = scoreAttempt(set, attempt(offset, turns));
    assert.deepEqual(first, { ms: 2300, mistakes: Number(cycle === 0), hinted: cycle === 0 });
    set.results.push(first);
    assert.equal(scoreAttempt(set, attempt(offset, turns)), null);
    assert.equal(scoreAttempt(set, attempt(offset + 1, ["g4c8"])), null);
    set.results.push(scoreAttempt(set, attempt(offset + 1, ["g4c8", "c8e8"])));
    const stats = cycleStats(set, cycle);
    assert.equal(stats.accuracy, cycle === 0 ? 50 : 100);
    assert.deepEqual(stats.missedIds, cycle === 0 ? ["1aq1P"] : []);
    assert.equal(stats.ms, 4600);
    assert.equal(stats.average, 2300);
    assert.equal(stats.complete, true);
  }
  assert.equal(currentCycle(set), 6);
  assert.equal(scoreAttempt(set, attempt(14, ["d1d8"])), null);
  assert.equal(duration(430), "0.4s");
  assert.equal(duration(65000), "1:05");
});

test("cycle history ranks completed cycles by total seconds minus twice the accuracy percentage", () => {
  const set = { puzzles: library.slice(0, 5), results: [] };
  const cycle = (seconds, correct) => Array.from({ length: 5 }, (_, i) => ({
    ms: seconds * 1000 / 5, mistakes: Number(i >= correct), hinted: false,
  }));
  const numbers = rows => rows.map(row => row.cycle);
  assert.equal(cycleHistory(set).bestCycle, undefined);
  set.results.push(...cycle(60, 4), ...cycle(90, 5));
  const example = cycleHistory(set);
  assert.deepEqual(example.finished.map(row => row.accuracy), [80, 100]);
  assert.equal(example.bestCycle, 2);
  assert.deepEqual(numbers(example.byCycle), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(numbers(example.byBest), [2, 1, 3, 4, 5, 6, 7]);

  // A faster cycle can win with lower accuracy. Ties stay chronological.
  set.results.push(...cycle(49, 4), ...cycle(89, 5), { ms: 500, mistakes: 0, hinted: false });
  const history = cycleHistory(set);
  assert.equal(history.bestCycle, 3);
  assert.deepEqual(numbers(history.byBest), [3, 4, 2, 1, 5, 6, 7]);
  assert.deepEqual(numbers(history.finished), [1, 2, 3, 4]);
  assert.equal(history.byBest[4].accuracy, 100);
  assert.equal(history.byBest[4].complete, false);
});

test("celebrations compare only improved stats with the previous record, skipping ties and partial cycles", () => {
  const set = { puzzles: library.slice(0, 5), results: [] };
  const finish = (seconds, correct) => {
    for (let i = 0; i < 5; i++) set.results.push({ ms: seconds * 200, mistakes: 0, hinted: i >= correct });
    return cycleRecord(set);
  };
  assert.equal(cycleRecord(set), null);
  assert.deepEqual(finish(60, 4), {
    cycle: 1, ms: 60000, accuracy: 80, previousCycle: undefined, fasterMs: 0, accuracyGain: 0,
  });
  assert.deepEqual(finish(90, 5), {
    cycle: 2, ms: 90000, accuracy: 100, previousCycle: 1, fasterMs: 0, accuracyGain: 20,
  });
  assert.equal(finish(50, 4), null);
  assert.equal(finish(75, 3), null);
  assert.deepEqual(finish(49, 4), {
    cycle: 5, ms: 49000, accuracy: 80, previousCycle: 2, fasterMs: 41000, accuracyGain: 0,
  });
  assert.deepEqual(finish(40, 5), {
    cycle: 6, ms: 40000, accuracy: 100, previousCycle: 5, fasterMs: 9000, accuracyGain: 20,
  });
  set.results.push({ ms: 30, mistakes: 0, hinted: false });
  assert.equal(cycleRecord(set), null);
});

test("only the owner can train verified mistakes, replay a save or delete their set", async t => {
  const user = { userId: "a".repeat(24) };
  const original = user.userId;
  const privateId = "c".repeat(24);
  t.mock.method(require("next/server"), "connection", async () => {});
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  t.mock.method(require("../src/backend/lib/auth/getAuthUser.ts"), "getAuthUser", async () => user);
  const rows = new Map();
  const query = value => ({
    sort() { return this; }, limit() { return this; }, select() { return this; }, lean: async () => value,
  });
  const missedId = "d".repeat(24);
  t.mock.method(Progress, "findOne", filter => {
    assert.equal(filter.userId, user.userId);
    return query(filter.userId === original ? { repetitions: { [missedId]: {} } } : null);
  });
  t.mock.method(Puzzle, "find", filter => {
    if (filter.source === "library") {
      assert.deepEqual(filter, { _id: { $in: [missedId] }, source: "library", isActive: true });
      return query([{ externalId: "1aq1P" }]);
    }
    assert.equal(filter.userId, user.userId);
    assert.equal(filter.source, "mistake");
    assert.ok(filter.verified);
    if (!filter.isActive) assert.deepEqual(filter._id, { $in: [privateId] });
    return query(filter.userId === original
      ? [{ ...library[0], _id: privateId, solutionMoves: library[0].solution, personal: { white: "Private" } }] : []);
  });
  const id = filter => filter.userId + "/" + filter.key;
  t.mock.method(Stored, "find", filter => query([...rows.values()].filter(row => row.userId === filter.userId)));
  t.mock.method(Stored, "findOne", filter => query(rows.get(id(filter))));
  t.mock.method(Stored, "findOneAndUpdate", (filter, update, options) => {
    const k = id(filter);
    if (options.upsert) {
      if (!rows.has(k)) rows.set(k, { ...filter, results: [], ...update.$setOnInsert });
    } else {
      const set = rows.get(k);
      if (!set || set.results.length !== filter.results.$size) return query(null);
      set.results.push(update.$push.results);
    }
    return query(rows.get(k));
  });
  t.mock.method(Stored, "deleteMany", async filter => {
    assert.equal(filter.userId, user.userId);
    assert.ok(filter.key.$in.length);
    for (const key of filter.key.$in) rows.delete(id({ userId: filter.userId, key }));
  });

  const url = "https://local.test/api/learn/woodpecker";
  const read = (params = "") => GET(new NextRequest(url + params)).then(res => res.json());
  const post = (body, extra) => POST(new NextRequest(url, {
    method: "POST", headers: { "content-type": "application/json", ...extra }, body: JSON.stringify(body),
  }));
  const custom = { ...create, source: "mistake", ids: [privateId] };
  assert.equal((await post(custom, { cookie: "cb-guest=1" })).status, 401);
  assert.equal((await post(custom, { "sec-fetch-site": "cross-site" })).status, 400);
  const initial = await read();
  assert.equal(initial.librarySize, 25500);
  assert.ok(JSON.stringify(initial).length < 1024);
  const page = await read("?view=browse&seed=123");
  assert.equal(page.matches, 25500);
  assert.equal(page.items.length, 20);
  assert.ok(page.items.every(p => !p.solution && !p.moves && p.fen));
  const next = await read("?view=browse&seed=123&page=1");
  assert.deepEqual(next.items.map(p => p.id), page.suggested.slice(20, 40));
  for (const { key } of ratingBands) {
    const rows = require("../src/backend/lib/puzzles/woodpecker/" + key + ".json");
    const lastPage = Math.floor((rows.length - 1) / pageSize);
    const result = await read(`?view=browse&band=${key}&page=${lastPage}`);
    assert.equal(result.matches, rows.length);
    assert.deepEqual(result.items.map(p => p.id), rows.slice(lastPage * pageSize).map(p => p.id));
  }
  const pins = await read("?view=browse&theme=pin&band=advanced");
  assert.ok(pins.items.length && pins.items.every(p => p.themes.includes("pin") && p.rating >= 1500 && p.rating < 2000));
  const first100 = { ...create, ids: page.suggested.slice(0, 100), key: randomUUID() };
  const { set } = await (await post(first100)).json();
  assert.deepEqual(set.puzzles.map(p => p.id), first100.ids);
  const raw = [...rows.values()][0];
  assert.deepEqual(raw.puzzleIds, first100.ids);
  assert.equal(new Stored(raw).toObject().puzzles, undefined);
  const missed = { ...create, ids: ["1aq1P"], key: randomUUID() };
  assert.equal((await post(missed)).status, 422);
  assert.equal((await post({ ...missed, source: "practice" })).status, 200);
  const legacy = { ...makeSet(create, library), key: randomUUID(), userId: original };
  const snapshots = legacy.puzzles;
  legacy.puzzles = snapshots.map(p => ({ ...p, initialFen: undefined }));
  rows.set(id(legacy), legacy);
  const dashboard = await read("?set=" + legacy.key);
  assert.deepEqual(dashboard.active.puzzles, snapshots);
  assert.ok(dashboard.sets.every(row => !row.puzzles && !row.results));
  assert.equal((await read("?set=" + first100.key)).active.puzzles.length, 100);
  const oldSet = { key: randomUUID(), userId: original, name: "Old beginner set", puzzleIds: [retired[0].id], results: [] };
  rows.set(id(oldSet), oldSet);
  const saved = await read("?set=" + oldSet.key);
  assert.equal(saved.active.puzzles[0].id, retired[0].id);
  assert.equal((await post({ ...create, key: randomUUID(), ids: oldSet.puzzleIds })).status, 422);
  rows.clear();
  const available = (await read("?view=browse&source=mistake")).items;
  assert.equal(available.length, 1);
  assert.equal(available.at(-1).personal, undefined);
  assert.equal((await post(custom)).status, 200);
  assert.equal((await read("?set=" + custom.key)).active.puzzles[0].initialFen, library[0].initialFen);
  await new Stored([...rows.values()][0]).validate();
  const solve = attempt(0, ["hint", "d1d8"]);
  assert.equal((await post({ ...solve, ms: -1 })).status, 400);
  assert.equal((await post(attempt(0, ["d1d2"]))).status, 422);
  assert.deepEqual(await (await post(solve)).json(), { score: { ms: 2300, hinted: true, mistakes: 0 } });
  assert.equal((await post(solve)).status, 200);
  const remove = { action: "remove", key: custom.key };
  const copy = { ...custom, sourceKey: custom.key, key: randomUUID() };
  assert.equal((await post(copy)).status, 200);
  assert.deepEqual((await read("?set=" + copy.key)).active.results, []);
  const extra = { ...copy, key: randomUUID() };
  assert.equal((await post(extra)).status, 200);
  const bulk = { action: "remove", keys: [copy.key, extra.key] };
  assert.equal((await post({ ...bulk, keys: [] })).status, 400);
  assert.equal((await post({ ...bulk, keys: [copy.key, "invalid"] })).status, 400);
  assert.equal((await read()).sets.length, 3);
  assert.equal((await post(bulk)).status, 200);
  assert.deepEqual((await read()).sets.map(set => set.key), [custom.key]);
  user.userId = "b".repeat(24);
  assert.equal((await read()).sets.length, 0);
  assert.equal((await post({ ...missed, source: "practice" })).status, 422);
  assert.equal((await post(custom)).status, 422);
  assert.equal((await post(copy)).status, 422);
  assert.equal((await post(solve)).status, 404);
  await post({ action: "remove", keys: [custom.key, copy.key] });
  await post(remove);
  user.userId = original;
  assert.deepEqual((await read()).active.results, [{ ms: 2300, hinted: true, mistakes: 0 }]);
  await post(remove);
  assert.deepEqual((await read()).sets, []);
});
