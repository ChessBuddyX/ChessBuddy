/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { namedMates, namedAnswer } = require("../src/lib/namedMates.ts");
const { NextRequest } = require("next/server");
const { exercises, foundations, lessonProgress, isUnlocked } = require("../src/lib/learn.ts");
const { techniques, mirroredPosition, mirrorEndgame } = require("../src/lib/techniques.ts");
const { endgameLevels, endgameTracks, endgameStudies } = require("../src/lib/endgames.ts");
const { analysisQuery, validatePosition } = require("../src/app/components/chess/analysisPosition.ts");
const { strategyCourses } = require("../src/lib/strategy.ts");
const { tryId, passedAttempt, resultFor, replay, practicePosition } = require("../src/lib/techniqueGame.ts");
const { nextPosition } = require("../src/app/components/learn/nextPosition.ts");
const { analyzePlayedMove, analyzeLessonMoves } = require("../src/app/components/learn/analyzePlayedMove.ts");
const { compareLessonMoves, lessonHeading } = require("../src/app/components/learn/compareLessonMoves.ts");
const { calculateMoveAccuracy } = require("../src/backend/lib/game-review/engine/accuracy.ts");
const { GET, POST } = require("../src/app/api/learn/progress/route.ts");
const Progress = require("../src/backend/models/LearnProgress.ts").default;

test("the lesson compares threats, prevented mates and square control in the active style", () => {
  for (const [tab, id, heading, explanation] of [
    ["attacking-chess", "aim-at-h7", "Why Qh5 fits the attack", /threatens Qxh7#/],
    ["defensive-chess", "shield-f7", "Why g6 helps your defence", /Nf6 allows Qxf7#/],
    ["positional-chess", "knight-outpost", "Why Nc3 improves your position", /d5 from .*c3.*After Nd2/],
  ]) {
    const { lessons, playstyle } = strategyCourses[tab];
    const [step] = lessons.find(item => item.id === id).exercises;
    const intended = new Chess(step.fen).move(step.move);
    const played = new Chess(step.fen).move(step.mistake.move);
    assert.equal(lessonHeading(intended, playstyle), heading);
    assert.match(compareLessonMoves(played, intended, playstyle, step.explanation), explanation);
  }
});

test("lesson accuracy uses the mover’s score, including alternatives outside the engine shortlist", async () => {
  const black = new Chess("4r1k1/5ppp/8/8/8/8/1R3PPP/6K1 b - - 0 1");
  const options = black.moves({ verbose: true });
  const signal = new AbortController().signal;
  const engine = {
    async analyzePosition(fen, depth, count) {
      return new Chess(fen).moves({ verbose: true }).slice(0, count).map((move, index) => ({
        depth, pv: move.lan, multipv: index + 1,
        positionEvaluation: count === 1 ? "450" : String(220 - index * 60),
      }));
    },
  };
  const ranked = await analyzePlayedMove(engine, options[1], signal);
  assert.equal(ranked.accuracy, calculateMoveAccuracy(220, null, 160, null));
  const other = await analyzePlayedMove(engine, options[5], signal);
  assert.equal(other.accuracy, calculateMoveAccuracy(220, null, -450, null));
  assert.equal(other.grade, "Blunder");
  assert.equal(other.best.uci, options[0].lan);
  assert.ok(new Chess(options[5].after).move(other.reply.uci));
});

test("You, Lesson and Stockfish have separate ratings from one search of the starting board", async () => {
  const [step] = strategyCourses["attacking-chess"].lessons.find(item => item.id === "aim-at-h7").exercises;
  const played = new Chess(step.fen).move("Bxh7+");
  const best = new Chess(step.fen).move("Bf4");
  const solution = new Chess(step.fen).move(step.move);
  const searches = [];
  const engine = {
    async analyzePosition(fen, depth, count) {
      searches.push(fen);
      if (count === 5) {
        return [best.lan, solution.lan, "d3e2", "c1e3", "d1e2"].map((pv, i) => ({
          depth, pv, multipv: i + 1, positionEvaluation: String(50 - i * 20),
        }));
      }
      const score = fen === played.after ? 450 : fen === solution.after ? -30 : -50;
      return [{ depth, pv: new Chess(fen).moves({ verbose: true })[0].lan, multipv: 1, positionEvaluation: String(score) }];
    },
  };
  const results = {};
  const signal = new AbortController().signal;
  await analyzeLessonMoves(engine, played, solution.lan, signal, (uci, result) => { results[uci] = result; });
  assert.deepEqual(searches, [step.fen, played.after, solution.after, best.after]);
  assert.deepEqual(Object.values(results).map(r => [r.accuracy, r.grade]), [
    [calculateMoveAccuracy(50, null, -450, null), "Blunder"],
    [calculateMoveAccuracy(50, null, 30, null), "Good"],
    [100, "Best"],
  ]);

  searches.length = 0;
  await analyzeLessonMoves(engine, played, best.lan, signal, () => {});
  assert.deepEqual(searches, [step.fen, played.after, best.after]);
});

test("a game-ending lesson attempt needs no reply search and uses the actual result", async () => {
  const position = "7k/8/4K1Q1/8/8/8/8/8 w - - 0 1";
  const engine = {
    async analyzePosition(fen, depth, count) {
      assert.equal(fen, position);
      return new Chess(fen).moves({ verbose: true }).slice(0, count).map((move, index) => ({
        depth, pv: move.lan, multipv: index + 1, positionEvaluation: "900",
      }));
    },
  };
  const stalemate = new Chess(position).move("Kf7");
  assert.ok(new Chess(stalemate.after).isStalemate());
  const result = await analyzePlayedMove(engine, stalemate, new AbortController().signal);
  assert.equal(result.accuracy, calculateMoveAccuracy(900, null, 0, null));
  assert.equal(result.reply, null);
});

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

test("strategy lessons have legal continuations, distinct reply previews and stable progress", () => {
  const ids = new Set(exercises.map(step => step.id));
  for (const drill of techniques) {
    ids.add(tryId(drill));
    for (const step of drill.exercises) ids.add(step.id);
  }
  const lessonIds = new Set([...techniques, ...foundations].map(item => item.id));
  const boards = new Set();
  function unique(step) {
    const board = step.fen.split(" ").slice(0, 2).join(" ");
    assert.ok(!boards.has(board), step.id);
    boards.add(board);
    assert.ok(!ids.has(step.id) && step.id.length <= 64, step.id);
    ids.add(step.id);
    assert.ok(step.explanation.length > 20, step.id);
  }
  for (const { lessons, tiers } of Object.values(strategyCourses)) {
    assert.equal(lessons.length, 28);
    assert.deepEqual(tiers.map(t => t.name), ["Beginner", "Intermediate", "Intermediate+", "Advanced", "Advanced+", "Expert", "Expert+"]);
    for (const [index, tier] of tiers.entries()) {
      assert.deepEqual(tier.lessons, lessons.slice(index * 4, index * 4 + 4));
      assert.equal(tier.prerequisites.length, 20);
      const [plan] = tier.assessment.exercises;
      unique(plan);
      assert.equal(plan.assessment.choices.length, 3);
      assert.equal(plan.assessment.choices[plan.assessment.correct][1], plan.explanation);
      assert.equal(new Chess(plan.fen).move(plan.move).lan, plan.move);
    }
    for (const lesson of lessons) {
      assert.ok(!lessonIds.has(lesson.id));
      lessonIds.add(lesson.id);
      const steps = lesson.exercises;
      assert.equal(steps.length, 5);
      let game = new Chess(steps[0].fen);
      assert.equal(steps[0].strategy.stage, "Study");
      assert.equal(steps[4].strategy.stage, "Test");
      assert.equal(steps.filter(step => step.strategy.stage === "Adapt").length, 1);
      const completed = [];
      assert.ok(steps[0].comparison);
      for (const [index, step] of steps.entries()) {
        unique(step);
        if (step.strategy.stage === "Adapt") {
          game = new Chess(steps[0].fen);
          game.move(steps[0].move);
          const reply = game.move(steps[0].comparison.alternative);
          assert.deepEqual(step.lastMove, { from: reply.from, to: reply.to });
        } else if (step.strategy.stage === "Test") {
          game = new Chess(step.fen);
          assert.equal(step.lastMove, undefined);
        }
        const side = game.turn();
        assert.equal(lessonProgress(lesson, completed), index);
        assert.equal(game.fen(), step.fen);
        assert.ok(!game.isGameOver(), step.id);
        const opposite = side === "w" ? "b" : "w";
        assert.ok(!game.isAttacked(game.findPiece({ type: "k", color: opposite })[0], side));
        if (step.mistake) {
          const mistake = new Chess(step.fen).move(step.mistake.move, { strict: true });
          assert.notEqual(mistake.lan, step.move);
        }
        const solution = game.move(step.move);
        assert.equal(solution.lan, step.move);
        if (step.strategy.candidates) assert.ok(step.strategy.candidates.includes(solution.san));
        if (step.comparison) {
          const preview = new Chess(game.fen()).move(step.comparison.alternative, { strict: true });
          assert.equal(preview.san, step.comparison.alternative);
          assert.notEqual(preview.san, step.reply);
        }
        if (steps[index + 1]?.strategy.stage === "Continue") {
          const reply = game.move(step.reply, { strict: true });
          assert.equal(reply.san, step.reply);
          assert.deepEqual(steps[index + 1].lastMove, { from: reply.from, to: reply.to });
        } else {
          assert.equal(step.reply, undefined);
        }
        completed.push(step.id);
      }
      assert.equal(lessonProgress(lesson, completed), steps.length);
    }
  }
  assert.equal(boards.size, 441);
});

test("the original strategy answers still count towards the expanded lessons", () => {
  const answers = {
    "aim-at-h7": "d1h5 h5h7", "set-up-a-fork": "f6e4 d7d5 d5e4",
    "trap-the-bishop": "c7c5 c5c4", "break-the-pin": "f3e5 c4f7 c3d5",
    "shield-f7": "g7g6 g8f6", "back-rank": "h2h3 g1h2",
    "defend-with-tempo": "e1f3 f1e1", "disrupt-the-attack": "d7d5 c6a5",
    "knight-outpost": "b1c3 c3d5", "open-file": "a1d1 d1d7",
    "free-the-bishop": "b7b6 c8b7", "pawn-chain": "c7c5 b8c6 d8b6",
  };
  const lessons = Object.values(strategyCourses).flatMap(course => course.lessons);
  for (const [id, moves] of Object.entries(answers)) {
    const lesson = lessons.find(item => item.id === id);
    const saved = moves.split(" ").map((move, index) => {
      assert.equal(lesson.exercises[index].move, move);
      return id + "-" + (index + 1);
    });
    assert.equal(lessonProgress(lesson, saved), saved.length);
    assert.equal(lesson.exercises[saved.length].strategy.stage, id === "open-file" ? "Continue" : "Adapt");
  }
});

test("each named mate has a guided finish and five distinct single-solution puzzles", () => {
  assert.equal(new Set(namedMates.map(item => item.id)).size, 40);
  for (const mate of namedMates) {
    const boards = [mate.lesson, ...mate.positions];
    assert.equal(new Set(boards.map(([fen]) => fen.split(" ")[0])).size, 6, mate.id);
    assert.ok(mate.plan && mate.mistake);
    for (const [index, [fen, move]] of boards.entries()) {
      const game = new Chess(validatePosition(fen));
      const mates = game.moves({ verbose: true }).filter(m => m.san.endsWith("#"));
      assert.deepEqual(mates.map(m => m.lan), [move], mate.id);
      assert.equal(namedAnswer("named-" + mate.id + "-" + index).move, move);
    }
  }
});

test("all technique diagrams and replies form legal lines with the stated outcomes", () => {
  const ids = new Set(exercises.map(step => step.id));
  assert.equal(techniques.filter(t => t.group === "checkmates").length, 6);
  assert.equal(techniques.filter(t => t.group === "endgames").length, 48);
  for (const track of endgameTracks) for (const level of endgameLevels) {
    assert.deepEqual(techniques.filter(t => t.group === "endgames" && t.track === track && t.level === level)
      .map(t => t.goal).sort(), ["Draw", "Win"], track + " " + level);
  }
  for (const drill of techniques) {
    const starts = drill.positions.map((_, index) => practicePosition(drill, index).fen);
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
    if (drill.goal === "Win" && !game.isCheckmate()) {
      assert.equal(game.history({verbose:true}).at(-1).promotion, drill.id === "knight-unblock" ? "r" : "q");
      assert.equal(game.isGameOver(), false);
    }
    const moves = game.history({verbose:true}).map(m => m.lan);
    const attempt = { id: tryId(drill), setup: "lesson", moves };
    assert.equal(passedAttempt(drill, attempt), false, drill.id);
  }
});

test("guided Analysis and mirrored training exercises start before the recorded reply", () => {
  const mirror = move => move.replace(/[a-h]/g, file => "hgfedcba"["abcdefgh".indexOf(file)]);
  assert.equal(endgameStudies.length, 42);
  const starts = new Set();
  for (const study of endgameStudies) {
    const drill = techniques.find(item => item.id === study.id);
    assert.ok(drill.exercises.length >= 2);
    const moves = study.steps.flatMap(([move, reply]) => reply ? [move, reply] : [move]);
    for (const setup of ["lesson", "challenge"]) {
      const original = setup === "lesson";
      const first = drill.exercises[0];
      const { fen, initialFen, lastMove } = original ? first : mirroredPosition(first);
      const query = analysisQuery({ fen, initialFen, lastMove }, fen.includes(" w ") ? "white" : "black");
      assert.equal(query.move, original ? study.opening : mirror(study.opening));
      const start = new Chess(validatePosition(query.fen));
      assert.equal(start.move(query.move).after, fen);
      assert.equal(starts.has(fen), false, study.id);
      starts.add(fen);
      const line = original ? moves : moves.map(mirror);
      const game = replay(fen, line);
      if (drill.goal === "Draw") assert.equal(game.isDraw(), true, study.id);
      if (game.isCheckmate()) assert.notEqual(game.turn(), fen.split(" ")[1]);
      assert.equal(passedAttempt(drill, { id: tryId(drill), setup, moves: line }), false, study.id);
      if (original) {
        const history = [start.history({ verbose: true })[0], ...game.history({ verbose: true })];
        for (const [i, step] of drill.exercises.entries()) {
          const expected = history[i * 2];
          const link = analysisQuery(step, query.side);
          assert.equal(link.fen, expected.before, step.id);
          assert.equal(link.move, expected.lan, step.id);
          assert.equal(step.fen, expected.after);
        }
      }
    }
  }
  const study = techniques.find(t => t.id === "rook-underpromotion");
  assert.ok(replay(study.fen, ["c7c8q"]).isStalemate());
  assert.ok(replay(study.fen, ["c7c8r", "a7a6", "c8a8"]).isCheckmate());
});

test("each endgame has five independent Try boards with a legal opening and a matching Analysis link", () => {
  const drills = techniques.filter(item => item.group === "endgames");
  const seen = new Set();
  // Ignore clocks, file reflections and colour swaps when looking for duplicates.
  const key = fen => {
    const [board, side] = fen.split(" ");
    const white = side === "w" ? board : board.split("/").reverse().join("/")
      .replace(/[a-z]/gi, man => man === man.toUpperCase() ? man.toLowerCase() : man.toUpperCase());
    return [white, mirrorEndgame(white)].sort()[0];
  };
  for (const drill of drills) for (const step of drill.exercises) {
    seen.add(key(step.fen));
    if (step.initialFen) seen.add(key(step.initialFen));
  }
  for (const drill of drills) {
    assert.equal(drill.positions.length, 5, drill.id);
    assert.ok(drill.tryNotes.plan && drill.tryNotes.mistake);
    for (const bad of [-1, 0.5, 5, "0", "lesson", "challenge"]) {
      assert.throws(() => practicePosition(drill, bad), /Unknown practice position/);
    }
    for (const [index, [start, opening]] of drill.positions.entries()) {
      const position = practicePosition(drill, index);
      const side = drill.fen.includes(" w ") ? "white" : "black";
      assert.deepEqual(analysisQuery(position, side), { fen: start, move: opening, side });
      const game = new Chess(validatePosition(start));
      assert.equal(game.move(opening).after, position.fen);
      assert.equal(game.turn(), side[0], drill.id);
      for (const fen of [start, position.fen]) {
        assert.ok(!seen.has(key(fen)), drill.id + " repeated " + fen);
        seen.add(key(fen));
      }
      const moves = game.moves({ verbose: true });
      assert.ok(moves.length >= 3, drill.id);
      assert.ok(!moves.some(m => m.san.endsWith("#")), drill.id);
      if (drill.id === "rook-underpromotion") {
        const queen = moves.find(m => m.promotion === "q");
        const rook = moves.find(m => m.promotion === "r");
        assert.ok(new Chess(queen.after).isStalemate());
        assert.ok(!new Chess(rook.after).isGameOver());
      }
    }
  }
});

test("each mating technique has at least 20 distinct starts with a stalemate trap and no mate in one", () => {
  const material = game => game.fen().split(" ")[0].replace(/[^a-z]/gi, "").split("").sort().join("");
  for (const drill of techniques.filter(item => item.group === "checkmates")) {
    assert.ok(drill.positions.length >= 20);
    assert.equal(new Set(drill.positions).size, drill.positions.length);
    const pieces = material(new Chess(drill.fen));
    for (const [setup, fen] of drill.positions.entries()) {
      assert.equal(practicePosition(drill, setup).fen, fen);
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
  const drills = techniques;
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
  const submit = ({ id, move, plan }, headers) => POST(new NextRequest(url, {
    method: "POST", headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ id, move, plan }),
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
  const attempt = (setup, moves, id = "two-rooks-try") => POST(new NextRequest(url, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, setup, moves }),
  }));
  const win = ["g5f5", "h8g8", "f5f1", "g8h8", "f1f8"];
  assert.equal((await attempt(0, ["g5f5"])).status, 422);
  assert.equal((await attempt(0, ["g5g1"])).status, 422);
  assert.equal((await attempt(-1, win)).status, 400);
  assert.equal((await attempt(999, win)).status, 422);
  assert.equal((await attempt("lesson", win)).status, 400);
  assert.equal((await attempt(1, win)).status, 422);
  assert.equal((await attempt(0, win)).status, 200);
  assert.equal((await attempt(0, win)).status, 200);
  assert.deepEqual((await read()).completed, [first[0].id, first[1].id, "two-rooks-try"]);

  owner.userId = "endgames-player";
  const promotion = techniques.find(item => item.id === "rook-underpromotion");
  const [promote, mate] = promotion.exercises;
  assert.equal((await submit(mate)).status, 409);
  assert.equal((await submit({ ...promote, move: "c7c8q" })).status, 422);
  assert.equal((await submit(promote)).status, 200);
  assert.equal((await submit(mate)).status, 200);
  const winningLine = ["b7b8r", "a6a7", "b8h8", "a7a6", "b4c5", "a6a5", "h8a8"];
  assert.equal((await attempt("lesson", ["c7c8q"], tryId(promotion))).status, 400);
  assert.equal((await attempt("challenge", ["f7f8r", "h7h6", "f8h8"], tryId(promotion))).status, 400);
  assert.equal((await attempt(0, ["b7b8q"], tryId(promotion))).status, 422);
  assert.equal((await attempt(1, winningLine, tryId(promotion))).status, 422);
  assert.equal((await attempt(5, winningLine, tryId(promotion))).status, 422);
  assert.equal((await attempt(0, [...winningLine, "a5a4"], tryId(promotion))).status, 422);
  assert.equal((await attempt(0, winningLine, tryId(promotion))).status, 200);
  const cycle = ["h5h6", "g2g1", "h6h5", "g1g2"];
  assert.equal((await attempt(0, cycle, "philidor-try")).status, 422);
  assert.equal((await attempt(0, [...cycle, ...cycle], "philidor-try")).status, 200);
  assert.deepEqual((await read()).completed, [promote.id, mate.id, tryId(promotion), "philidor-try"]);

  owner.userId = "named-player";
  const id = "named-back-rank-mate-1";
  assert.equal((await submit({ id, move: "a1a2" })).status, 422);
  assert.equal((await submit(namedAnswer(id))).status, 200);
  owner.userId = "strategy-player";
  const expected = [];
  for (const { lessons, tiers } of Object.values(strategyCourses)) {
    for (const tier of tiers) {
      const [step] = tier.assessment.exercises;
      assert.equal((await submit(step)).status, 422);
      assert.equal((await submit({ ...step, plan: step.assessment.correct })).status, 409);
    }
    // Each lesson can be started directly. Only moves within it have prerequisites.
    for (const lesson of lessons.slice().reverse()) {
      const [start, second] = lesson.exercises;
      assert.equal((await submit(second)).status, 409);
      assert.equal((await submit({ id: start.id, move: second.move })).status, 422);
      for (const step of lesson.exercises) {
        assert.equal((await submit(step)).status, 200);
        expected.push(step.id);
      }
      assert.equal((await submit(start)).status, 200);
    }
    for (const tier of tiers) {
      const [step] = tier.assessment.exercises;
      const plan = step.assessment.correct;
      assert.equal((await submit({ ...step, plan: (plan + 1) % 3 })).status, 422);
      assert.equal((await submit({ ...step, plan, move: "a1a1" })).status, 422);
      assert.equal((await submit({ ...step, plan })).status, 200);
      expected.push(step.id);
    }
  }
  assert.deepEqual((await read()).completed, expected);
  assert.equal((await submit(exercises[1])).status, 409);

  owner.userId = "calculation-player";
  const { calculationCards } = require("../src/lib/calculation.ts");
  const card = calculationCards[0];
  const candidates = card.choices.slice(0, 2).map(choice => {
    const [move, reply] = choice.line.split(" ");
    return { move, reply };
  });
  const calculation = { id: card.id, candidates, line: card.choices[0].line.split(" ") };
  const post = patch => POST(new NextRequest(url, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...calculation, ...patch }),
  }));
  assert.equal((await submit({ id: card.id, move: candidates[0].move })).status, 422);
  assert.equal((await post({ candidates: candidates.slice(0, 1) })).status, 400);
  assert.equal((await post({ candidates: [candidates[0], candidates[0]] })).status, 422);
  assert.equal((await post({ line: calculation.line.slice(0, 1) })).status, 400);
  assert.equal((await post({ id: calculationCards[1].id })).status, 422);
  assert.equal((await post({ line: [...calculation.line, "g1h1"] })).status, 422);
  assert.deepEqual(await read(), { completed: [] });
  assert.equal((await post({})).status, 200);
  assert.equal((await post({})).status, 200);
  assert.deepEqual((await read()).completed, [card.id]);
  owner.userId = "visualization-player";
  const { visionDrills, visionStudy } = require("../src/lib/visualization.ts");
  const visual = (id, answers) => POST(new NextRequest(url, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, answers }),
  }));
  const squares = visionDrills[0];
  assert.equal((await visual(squares.id, ["a9"])).status, 400);
  assert.equal((await visual(squares.id, squares.targets.slice(1))).status, 422);
  assert.equal((await visual("vis-escape", ["d1d2"])).status, 422);
  assert.equal((await visual("vis-fake", ["a1"])).status, 422);
  assert.deepEqual((await read()).completed, []);
  assert.equal((await visual(squares.id, squares.targets)).status, 200);
  assert.equal((await visual(squares.id, squares.targets.slice().reverse())).status, 200);
  assert.equal((await visual("vis-opposition", ["wPd4", "wKd5", "bKd7"])).status, 200);
  assert.equal((await visual("vis-escape", ["d1d8"])).status, 200);
  assert.deepEqual((await read()).completed, [squares.id, "vis-opposition", "vis-escape"]);
  const largest = visionStudy(visionDrills.find(d => d.id === "vis-symmetry")).targets;
  assert.equal(largest.length, 16);
  assert.equal((await visual("vis-symmetry", [...largest, "wKa4"])).status, 400);
  assert.equal((await visual("vis-symmetry", largest)).status, 200);
  assert.equal((await visual("vis-meet-rooks", ["c7", "c2"])).status, 422);
  assert.equal((await visual("vis-meet-rooks", ["f2", "c7"])).status, 200);
  assert.equal((await visual("vis-pursuit", ["f8a8"])).status, 200);
  assert.deepEqual((await read()).completed.slice(-3), ["vis-symmetry", "vis-meet-rooks", "vis-pursuit"]);
  owner.userId = "practical-player";
  const { practicalDrills } = require("../src/lib/practical.ts");
  for (const drill of practicalDrills.filter((_, i) => i % 6 === 0)) {
    const correct = { id: drill.id, move: drill.best.line.split(" ")[0] };
    assert.equal((await submit({ id: drill.id, move: drill.other.line.split(" ")[0] })).status, 422);
    assert.equal((await submit({ ...correct, plan: 1 })).status, 422);
    assert.equal((await submit(correct)).status, 200);
    assert.equal((await submit(correct)).status, 200);
  }
  assert.equal((await submit({ id: "practical-missing", move: "a2a3" })).status, 422);
  assert.deepEqual((await read()).completed, practicalDrills.filter((_, i) => i % 6 === 0).map(d => d.id));
  owner.userId = "strategy-player";
  assert.deepEqual((await read()).completed, expected);
});
