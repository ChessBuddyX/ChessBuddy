/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess, SQUARES } = require("chess.js");
const { validatePosition } = require("../src/app/components/chess/analysisPosition.ts");
const { visionDrills, visionSkills, visionLevels, visionStudy, visionSquare, passedVisualization } = require("../src/lib/visualization.ts");

test("all four skills have 24 drills across four levels, balanced between White and Black", () => {
  assert.equal(visionDrills.length, 96);
  assert.equal(new Set(visionDrills.map(d => d.id)).size, visionDrills.length);
  assert.equal(new Set(visionDrills.map(d => d.title)).size, visionDrills.length);
  assert.equal(visionLevels.length, 4);
  for (const { kind } of visionSkills) {
    const drills = visionDrills.filter(d => d.kind === kind);
    assert.equal(drills.length, 24);
    for (const level of visionLevels.keys()) {
      const group = drills.slice(level * 6, level * 6 + 6);
      assert.ok(group.every(d => d.level === level));
      assert.equal(group.filter(d => d.side === "white").length, 3);
    }
    const boards = drills.map(d => d.kind === "squares" ? d.targets.slice().sort().join(" ") : d.fen.split(" ")[0]);
    assert.equal(new Set(boards).size, drills.length);
  }
  for (const drill of visionDrills) {
    assert.ok(drill.id.startsWith("vis-") && drill.title && drill.tip);
    if ("fen" in drill) validatePosition(drill.fen);
    const { targets } = visionStudy(drill);
    if (drill.kind !== "mate") assert.ok(targets.length > 0 && targets.length <= 16);
    assert.ok(targets.every(t => SQUARES.includes(visionSquare(t))));
    assert.equal(new Set(targets.map(visionSquare)).size, targets.length);
  }
});

test("the original 24 IDs remain available to players with saved progress", () => {
  const saved = [
    "centre", "corners", "diagonal", "ranks", "knight", "far",
    "opposition", "escort", "rook", "wings", "chain", "outposts",
    "exchange", "intercept", "castle", "passing", "promotion", "switch",
    "escape", "diagonal-door", "two-attackers", "corner", "support", "smother",
  ];
  for (const id of saved) assert.ok(visionDrills.some(d => d.id === "vis-" + id), id);
});

test("every attack, shared target and safe destination matches the pieces on the board", () => {
  const boards = visionDrills.filter(d => d.kind === "squares" && d.coverage);
  assert.equal(boards.length, 18);
  for (const drill of boards) {
    const { pieces, rule } = drill.coverage;
    const us = drill.side[0];
    const them = us === "w" ? "b" : "w";
    const game = new Chess();
    game.clear();
    for (const code of pieces) {
      const square = visionSquare(code);
      assert.equal(game.get(square), undefined);
      assert.ok(game.put({ type: code[1].toLowerCase(), color: code[0] }, square));
    }
    assert.equal(pieces[0][0], us);
    assert.equal(rule, [null, "reach", "both", "safe"][drill.level]);
    const squares = SQUARES.filter(s => !game.get(s) && game.attackers(s, us).length === (rule === "both" ? 2 : 1));
    if (rule === "safe") {
      // Moving away can uncover an enemy attack through the starting square.
      game.remove(visionSquare(pieces[0]));
      assert.ok(squares.some(s => game.isAttacked(s, them)));
    }
    const expected = squares.filter(s => !game.isAttacked(s, them));
    assert.deepEqual(drill.targets.slice().sort(), expected.sort(), drill.id);
  }
});

test("square and piece answers may arrive in any order but must cover exactly the required board", () => {
  for (const drill of visionDrills.filter(d => d.kind !== "mate")) {
    const { targets } = visionStudy(drill);
    const check = answers => passedVisualization({ id: drill.id, answers });
    assert.equal(check(targets.slice().reverse()), true);
    assert.equal(check(targets.slice(1)), false);
    assert.equal(check([...targets, targets[0]]), false);
    assert.equal(check([targets[1], ...targets.slice(1)]), false);
    if (drill.kind !== "squares") {
      const swapped = (targets[0][0] === "w" ? "b" : "w") + targets[0].slice(1);
      assert.equal(check([swapped, ...targets.slice(1)]), false);
    }
  }
  assert.equal(passedVisualization({ id: "vis-unknown", answers: ["a1"] }), false);
});

test("mental lines replay legally, including opposite castling, promotion and en passant", () => {
  const replay = id => {
    const drill = visionDrills.find(d => d.id === "vis-" + id);
    const result = visionStudy(drill);
    const game = new Chess(drill.fen);
    for (const move of result.moves) {
      assert.equal(move.before, game.fen());
      assert.equal(game.move(move.lan).after, move.after);
    }
    assert.equal(game.fen(), result.fen);
    return result.targets;
  };
  assert.deepEqual(replay("passing").sort(), ["bKf7", "wKg1", "wPb2", "wPd7"]);
  assert.deepEqual(replay("promotion").sort(), ["bKh7", "wKh3", "wQe5"]);
  assert.deepEqual(replay("castle").sort(), ["bKb7", "bPf7", "bRd8", "bRh8", "wKg1", "wPf2", "wRa1", "wRc1"]);
  for (const drill of visionDrills.filter(d => d.kind === "track")) {
    const initial = new Chess(drill.fen).board().flat().filter(Boolean).map(p => p.color + p.type.toUpperCase() + p.square);
    assert.equal(passedVisualization({ id: drill.id, answers: initial }), false);
  }
});

test("blindfold drills have one mate for the learner after the line, and reject every other legal move", () => {
  for (const drill of visionDrills.filter(d => d.kind === "mate")) {
    const { moves, fen } = visionStudy(drill);
    const board = new Chess(fen);
    const legal = board.moves({ verbose: true });
    assert.equal(moves.length, drill.line.split(" ").length);
    assert.equal(board.turn(), drill.side[0]);
    assert.equal(legal.filter(m => m.san.endsWith("#")).length, 1);
    for (const move of legal) {
      assert.equal(passedVisualization({ id: drill.id, answers: [move.lan] }), move.san.endsWith("#"), move.san);
    }
    const mate = legal.find(m => m.san.endsWith("#"));
    assert.equal(mate.lan.length, 4, "the two-click mate input must work for " + drill.id);
    assert.equal(passedVisualization({ id: drill.id, answers: [mate.lan, mate.lan] }), false);
    assert.equal(passedVisualization({ id: drill.id, answers: [mate.san] }), false);
    assert.equal(passedVisualization({ id: drill.id, answers: ["h8h8"] }), false);
  }
});
