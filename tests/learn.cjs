/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { NextRequest } = require("next/server");
const { exercises, foundations, lessonProgress, isUnlocked } = require("../src/lib/learn.ts");
const { techniques } = require("../src/lib/techniques.ts");
const { tryId, passedAttempt, resultFor, replay, startingFen } = require("../src/lib/techniqueGame.ts");
const { nextPosition } = require("../src/app/components/learn/nextPosition.ts");
const { GET, POST } = require("../src/app/api/learn/progress/route.ts");
const Progress = require("../src/backend/models/LearnProgress.ts").default;

test("each exercise has a unique ID and a legal solution", () => {
  assert.equal(new Set(exercises.map(step => step.id)).size, exercises.length);
  assert.equal(new Set(foundations.map(lesson => lesson.id)).size, foundations.length);
  for (const { id, fen, move } of exercises) {
    const board = new Chess(fen);
    assert.equal(board.move(move).lan, move, id);
  }
});

test("a player resumes at the first unfinished position and can review completed lessons", () => {
  const completed = [];
  for (const [index, lesson] of foundations.entries()) {
    assert.ok(isUnlocked(lesson, completed));
    for (const [position, step] of lesson.exercises.entries()) {
      assert.equal(lessonProgress(lesson, completed), position);
      for (const later of foundations.slice(index + 1)) assert.equal(isUnlocked(later, completed), false);
      completed.push(step.id);
    }
    assert.equal(lessonProgress(lesson, completed), lesson.exercises.length);
    assert.ok(isUnlocked(lesson, completed));
  }
});

test("all technique diagrams and replies form legal lines with the stated outcomes", () => {
  const ids = new Set(exercises.map(step => step.id));
  assert.equal(techniques.filter(t => t.group === "checkmates").length, 6);
  for (const level of ["Basic", "Intermediate", "Advanced"]) {
    assert.deepEqual(techniques.filter(t => t.group === "endgames" && t.level === level)
      .map(t => t.goal).sort(), ["Draw", "Win"]);
  }
  for (const drill of techniques) {
    const starts = drill.group === "checkmates" ? drill.positions : [drill.challenge];
    assert.ok(!starts.includes(drill.fen));
    for (const fen of [drill.fen, ...starts]) {
      const game = new Chess(fen);
      const opponent = game.turn() === "w" ? "b" : "w";
      const king = game.findPiece({ type: "k", color: opponent })[0];
      assert.equal(game.isAttacked(king, game.turn()), false, drill.id);
      assert.equal(game.isGameOver(), false, drill.id);
    }
    const game = new Chess(drill.fen);
    const player = game.turn();
    for (const step of drill.exercises) {
      assert.equal(ids.has(step.id), false);
      ids.add(step.id);
      assert.equal(game.fen(), step.fen, step.id);
      assert.equal(game.turn(), player, step.id);
      assert.equal(game.move(step.move).lan, step.move);
      if (step.reply) game.move(step.reply);
    }
    assert.equal(ids.has(tryId(drill)), false);
    ids.add(tryId(drill));
    if (drill.goal === "Mate") assert.ok(game.isCheckmate(), drill.id);
    if (drill.goal === "Draw") assert.ok(game.isDraw(), drill.id);
    if (drill.goal === "Win") {
      assert.equal(game.history({verbose:true}).at(-1).promotion, "q");
      assert.equal(game.isGameOver(), false);
    }
    const moves = game.history({verbose:true}).map(m => m.lan);
    const attempt = { id: tryId(drill), setup: "lesson", moves };
    assert.equal(passedAttempt(drill, attempt), drill.goal === "Draw");
    assert.equal(passedAttempt(drill, { ...attempt, moves: [...moves, "a1a1"] }), false);
  }
});

test("each mating technique has at least 20 distinct starts with a stalemate trap and no mate in one", () => {
  const material = game => game.fen().split(" ")[0].replace(/[^a-z]/gi, "").split("").sort().join("");
  for (const drill of techniques.filter(item => item.group === "checkmates")) {
    assert.ok(drill.positions.length >= 20);
    assert.equal(new Set(drill.positions).size, drill.positions.length);
    const pieces = material(new Chess(drill.fen));
    for (const [setup, fen] of drill.positions.entries()) {
      assert.equal(startingFen(drill, setup), fen);
      const game = new Chess(fen);
      assert.equal(material(game), pieces, fen);
      assert.equal(game.turn(), "w");
      const moves = game.moves({ verbose: true });
      assert.equal(moves.some(move => move.san.endsWith("#")), false, fen);
      const trap = moves.find(move => new Chess(move.after).isStalemate());
      assert.ok(trap, fen);
      assert.equal(passedAttempt(drill, { id: tryId(drill), setup, moves: [trap.lan] }), false);
    }
  }
});

test("random draws exhaust each technique independently and avoid a repeat between rounds", t => {
  const rows = new Map();
  const storage = { getItem: key => rows.get(key), setItem: (key, value) => rows.set(key, value) };
  const drills = techniques.filter(item => item.group === "checkmates");
  const history = new Map(drills.map(drill => [drill, []]));
  t.mock.method(Math, "random", () => 0.5);
  for (const drill of drills) {
    const first = nextPosition(drill, storage);
    assert.equal(first, Math.floor(drill.positions.length / 2));
    history.get(drill).push(first);
  }
  for (const drill of drills) {
    const draws = history.get(drill);
    while (draws.length < 2 * drill.positions.length) draws.push(nextPosition(drill, storage));
    const n = drill.positions.length;
    assert.equal(new Set(draws.slice(0, n)).size, n);
    assert.notEqual(draws[n - 1], draws[n]);
    assert.equal(new Set(draws.slice(n)).size, n);
    assert.ok(draws.every(index => drill.positions[index]));
  }
});

test("a blocked storage API still allows a full round of random positions", () => {
  const blocked = () => { throw new Error("Storage unavailable"); };
  const storage = { getItem: blocked, setItem: blocked };
  const drill = techniques.find(item => item.id === "rook");
  const round = drill.positions.map(() => nextPosition(drill, storage));
  assert.equal(new Set(round).size, drill.positions.length);
});

test("Try distinguishes drawn positions from wins and preserves repetition history", () => {
  const mate = techniques.find(item => item.id === "queen");
  const hold = techniques.find(item => item.id === "rook-pawn");
  const stalemate = new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  assert.equal(resultFor(stalemate, mate).passed, false);
  assert.equal(resultFor(stalemate, hold).passed, true);
  const fifty = new Chess("8/7k/8/4K1Q1/8/8/8/8 w - - 100 51");
  assert.equal(resultFor(fifty, mate).reason, "Fifty-move rule");
  const sequence = ["a6b6", "b8a8", "b6a6", "a8b8"];
  const fen = "1k6/8/K7/P7/8/8/8/8 w - - 0 1";
  assert.equal(resultFor(replay(fen, sequence), hold), null);
  const repeated = replay(fen, [...sequence, ...sequence]);
  assert.equal(resultFor(repeated, hold).reason, "Threefold repetition");
  assert.throws(() => replay(fen, [...sequence, ...sequence, "a6b6"]));
  const blackWins = new Chess("8/8/8/8/8/5k2/6q1/7K w - - 0 1");
  assert.equal(resultFor(blackWins, mate).passed, false);
  assert.equal(resultFor(blackWins, hold).passed, true);
});

test("progress is scoped to the player, ordered and idempotent", async t => {
  t.mock.method(require("next/server"), "connection", async () => {});
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const owner = { userId: "player-1" };
  t.mock.method(require("../src/backend/lib/auth/getAuthUser.ts"), "getAuthUser", async () => owner);
  const rows = new Map();
  t.mock.method(Progress, "findById", id => ({ lean: async () => rows.get(id) }));
  t.mock.method(Progress, "findOneAndUpdate", (filter, update, options) => ({
    lean: async () => {
      assert.equal(options.returnDocument, "after");
      const row = rows.get(filter._id) ?? (options.upsert ? { completed: [] } : null);
      if (!row || !((filter.completed?.$all ?? []).every(id => row.completed.includes(id)))) return null;
      const id = update.$addToSet.completed;
      if (!row.completed.includes(id)) row.completed.push(id);
      rows.set(filter._id, row);
      return row;
    },
  }));
  const url = "https://local.test/api/learn/progress";
  const read = () => GET(new NextRequest(url)).then(response => response.json());
  const submit = ({ id, move }, headers) => POST(new NextRequest(url, {
    method: "POST", headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ id, move }),
  }));
  assert.deepEqual(await read(), { completed: [] });
  assert.equal((await submit(exercises[0], { cookie: "cb-guest=1" })).status, 401);
  assert.equal((await submit(exercises[0], { "sec-fetch-site": "cross-site" })).status, 400);
  assert.equal((await submit({ id: exercises[0].id, move: "a2a3" })).status, 422);
  assert.equal((await submit(exercises[1])).status, 409);
  for (const step of exercises) assert.equal((await submit(step)).status, 200);
  assert.equal((await submit(exercises[0])).status, 200);
  assert.deepEqual((await read()).completed, exercises.map(step => step.id));
  owner.userId = "player-2";
  assert.deepEqual(await read(), { completed: [] });
  const first = techniques[0].exercises;
  assert.equal((await submit(first[1])).status, 409);
  assert.equal((await submit(first[0])).status, 200);
  assert.equal((await submit(first[1])).status, 200);
  const attempt = (setup, moves) => POST(new NextRequest(url, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "two-rooks-try", setup, moves }),
  }));
  const win = ["g5f5", "h8g8", "f5f1", "g8h8", "f1f8"];
  assert.equal((await attempt(0, ["g5f5"])).status, 422);
  assert.equal((await attempt(0, ["g5g1"])).status, 422);
  assert.equal((await attempt(-1, win)).status, 400);
  assert.equal((await attempt(999, win)).status, 422);
  assert.equal((await attempt("lesson", win)).status, 422);
  assert.equal((await attempt(1, win)).status, 422);
  assert.equal((await attempt(0, win)).status, 200);
  assert.equal((await attempt(0, win)).status, 200);
  assert.deepEqual((await read()).completed, [first[0].id, first[1].id, "two-rooks-try"]);
});
