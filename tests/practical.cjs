/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { practicalSkills, practicalLevels, practicalDrills, practicalStudy, clockRound } = require("../src/lib/practical.ts");
const { analysisQuery, validatePosition } = require("../src/app/components/chess/analysisPosition.ts");
const { libraryById } = require("../src/backend/lib/puzzles/woodpecker.ts");

test("96 unique practical decisions cover each skill, level and colour", () => {
  assert.equal(practicalDrills.length, 96);
  assert.equal(new Set(practicalDrills.map(d => d.id)).size, 96);
  assert.equal(new Set(practicalDrills.map(d => practicalStudy(d).position.fen.split(" ")[0])).size, 96);
  for (const { kind } of practicalSkills) {
    for (const level of practicalLevels.keys()) {
      const cards = practicalDrills.filter(d => d.level === level && d.kind === kind);
      assert.equal(cards.length, 6);
      assert.equal(cards.filter(d => d.side === "white").length, 3);
      assert.equal(cards.filter(d => d.side === "black").length, 3);
    }
  }
});

test("both choices replay legally and Analysis preserves the original board and side", () => {
  for (const drill of practicalDrills) {
    const row = libraryById.get(drill.id.slice("practical-".length)).resolve();
    const { position, best, other } = practicalStudy(drill);
    const query = analysisQuery(position, drill.side);
    assert.equal(validatePosition(query.fen), row.initialFen);
    assert.equal(query.side, drill.side);
    const game = new Chess(query.fen);
    if (drill.setup) {
      assert.equal(query.move, drill.setup);
      assert.equal(game.move(query.move).after, row.fen);
      assert.equal(best.moves[0].lan, row.solution[0]);
    } else {
      assert.equal(query.move, undefined);
      assert.equal(game.move(other.moves[0].lan).after, row.fen);
      game.undo();
    }
    assert.equal(position.fen, game.fen());
    assert.equal(game.turn(), drill.side[0]);
    assert.notEqual(best.moves[0].lan, other.moves[0].lan);
    assert.ok(drill.title && drill.explanation);
    for (const branch of [best, other]) {
      assert.ok(branch.moves.length >= 2 && branch.moves.length <= 7);
      const line = new Chess(position.fen);
      for (const move of branch.moves) {
        assert.equal(line.isGameOver(), false);
        assert.equal(line.move(move.lan).after, move.after);
      }
    }
    const score = text => text.startsWith("−M") ? -1000 : Number(text.replace("−", "-"));
    assert.ok(score(best.score) - score(other.score) > 1.5, drill.id);
    if (drill.kind === "blunder") assert.ok(other.moves.at(-1).san.endsWith("#"), drill.id);
  }
});

test("clock rounds draw eight distinct decisions at the requested level and prefer unsolved positions", () => {
  for (const level of practicalLevels.keys()) {
    const all = practicalDrills.filter(d => d.level === level);
    const completed = [];
    for (let i = 0; i < 4; i++) {
      const round = clockRound(level, completed);
      assert.equal(round.length, 8);
      assert.ok(round.every(d => all.includes(d)));
      assert.equal(new Set(round.map(d => d.kind + d.side)).size, 8);
      if (i < 3) assert.ok(round.every(d => !completed.includes(d.id)));
      completed.push(...round.map(d => d.id));
    }
    assert.equal(new Set(completed).size, all.length);
  }
});
