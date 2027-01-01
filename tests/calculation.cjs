/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { calculationCards, calculationLevels, calculationStudy, passedCalculation, tryMove } = require("../src/lib/calculation.ts");
const { libraryById } = require("../src/backend/lib/puzzles/woodpecker.ts");

test("four levels contain distinct, playable calculations with two to five player moves", () => {
  assert.equal(calculationCards.length, 24);
  assert.equal(new Set(calculationCards.map(item => item.id)).size, calculationCards.length);
  assert.equal(new Set(calculationCards.map(item => item.fen)).size, calculationCards.length);
  const lengths = new Set();
  for (const level of calculationLevels.keys()) {
    const cards = calculationCards.filter(card => card.level === level);
    assert.equal(cards.length, 6);
    assert.equal(new Set(cards.map(card => new Chess(card.fen).turn())).size, 2);
    for (const card of cards) {
      const puzzle = libraryById.get(card.id.slice(5)).resolve();
      assert.equal(card.initialFen, puzzle.initialFen);
      assert.deepEqual(card.lastMove, puzzle.lastMove);
      assert.equal(card.fen, puzzle.fen);
      const { main } = calculationStudy(card);
      assert.deepEqual(main.map(m => m.lan), puzzle.solution);
      assert.equal(main.length % 2, 1);
      lengths.add(Math.ceil(main.length / 2));
      assert.ok(card.prompt && card.explanation && card.hint);
      if (card.choices[0].score.startsWith("M")) {
        assert.equal(new Chess(main.at(-1).after).isCheckmate(), true);
        assert.equal(Number(card.choices[0].score.slice(1)), Math.ceil(main.length / 2));
      }
    }
  }
  assert.deepEqual([...lengths].sort(), [2, 3, 4, 5]);
});

test("every candidate and defence replays from its own board and preserves legal promotions and move order", () => {
  for (const card of calculationCards) {
    const { main, branch, candidates } = calculationStudy(card);
    assert.equal(new Set(candidates.map(c => c.first.lan)).size, 3);
    assert.equal(branch[0].lan, main[0].lan);
    assert.notEqual(branch[1].lan, main[1].lan);
    for (const line of [...candidates.map(c => c.moves), branch]) {
      assert.ok(line.length >= 2);
      let fen = card.fen;
      for (const move of line) {
        assert.equal(move.before, fen);
        assert.equal(tryMove(fen, move.lan).after, move.after);
        fen = move.after;
      }
    }
  }
  assert.equal(calculationStudy(calculationCards.at(-1)).main.at(-1).promotion, "q");
});

test("two legal forecasts and a complete solution earn credit, including different defensive predictions", () => {
  for (const card of calculationCards) {
    const { main, branch, choices } = calculationStudy(card);
    const candidates = choices.map(({ moves }) => ({ move: moves[0].lan, reply: moves[1].lan }));
    const answer = { id: card.id, line: main.map(move => move.lan), candidates };
    assert.equal(passedCalculation(answer), true);
    candidates[0].reply = branch[1].lan;
    assert.equal(passedCalculation({ ...answer, candidates: candidates.slice(0, 2) }), true);
    for (const invalid of [
      { line: answer.line.slice(0, -1) }, { line: branch.map(move => move.lan) },
      { line: [...answer.line, "e1e2"] }, { id: "white-e4" },
      { candidates: [candidates[0]] }, { candidates: [candidates[0], candidates[0]] },
      { candidates: [candidates[0], { ...candidates[1], reply: "a1a1" }] },
      { candidates: [candidates[0], { move: "b7b6", reply: "b7b6" }] },
    ]) assert.equal(passedCalculation({ ...answer, ...invalid }), false);
  }
});
