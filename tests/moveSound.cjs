/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { Chess } = require("chess.js");
const { moveSound } = require("../src/app/hooks/chess/useMoveSound.ts");

function soundAfter(game, san) {
  const move = game.move(san);
  return moveSound(move.before, move.after);
}

test("ordinary moves and captures keep their sounds, including en passant", () => {
  const game = new Chess();
  assert.equal(soundAfter(game, "e4"), "move-self");
  game.move("d5");
  assert.equal(soundAfter(game, "exd5"), "capture");
  assert.equal(soundAfter(new Chess("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2"), "exd6"), "capture");
});

test("both sides can castle and a checking castle takes check priority", () => {
  const game = new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  assert.equal(soundAfter(game, "O-O"), "castle");
  assert.equal(soundAfter(game, "O-O-O"), "castle");
  assert.equal(soundAfter(new Chess("5k2/8/8/8/8/8/8/4K2R w K - 0 1"), "O-O+"), "move-check");
});

test("checkmate takes priority over captures", () => {
  const game = new Chess();
  for (const san of ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6"]) game.move(san);
  assert.equal(soundAfter(game, "Qxf7#"), "move-check");
});

test("promotions have their own sound even when giving check or capturing", () => {
  const fen = "7k/P7/8/8/8/8/8/4K3 w - - 0 1";
  assert.equal(soundAfter(new Chess(fen), "a8=Q+"), "promote");
  assert.equal(soundAfter(new Chess(fen), "a8=N"), "promote");
  assert.equal(soundAfter(new Chess("4k3/8/8/8/8/8/1p6/R6K b - - 0 1"), "bxa1=R+"), "promote");
});

test("loading, rewinding and jumping across moves stay silent", () => {
  const game = new Chess();
  const first = game.move("d4");
  assert.equal(moveSound(first.before, first.before), undefined);
  assert.equal(moveSound(first.after, first.before), undefined);
  game.move("d5");
  game.move("c4");
  assert.equal(moveSound(first.before, game.fen()), undefined);
});
