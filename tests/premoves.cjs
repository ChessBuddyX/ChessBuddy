/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { Chess } = require("chess.js");
const { premoveTargets, previewPremoves, validatePremove } = require("../src/lib/premoves.ts");

function pieces(board) {
  return Object.fromEntries(board.board().flat().filter(Boolean).map(p =>
    [p.square, { pieceType: p.color + p.type.toUpperCase() }]));
}
const move = (from, to, piece) => ({ from, to, piece });
const targets = (board, from) => premoveTargets(board.fen(), pieces(board), from).map(m => m.to);

test("a premove line previews independently, then executes one legal move per real reply", () => {
  const game = new Chess();
  const start = game.fen();
  const queue = [move("g8", "f6", "bN"), move("f6", "g4", "bN")];
  const actual = pieces(game);
  const preview = previewPremoves(actual, queue, "-");
  assert.equal(preview.g8, undefined);
  assert.equal(preview.f6, undefined);
  assert.equal(preview.g4.pieceType, "bN");
  assert.equal(actual.g8.pieceType, "bN");
  assert.equal(game.fen(), start);
  assert.equal(validatePremove(start, start, "b", queue[0]), null);
  const reply = game.move("e4").after;
  assert.equal(validatePremove(start, reply, "b", queue[0]), game.move("Nf6").after);
  const next = game.fen();
  game.move("d4");
  assert.equal(validatePremove(start, game.fen(), "b", queue[1]), null);
  assert.equal(validatePremove(next, game.fen(), "b", queue[1]), game.move("Ng4").after);
});

test("rejects illegal geometry, a captured mover, a blocked move, an unanswered check and game over", () => {
  const game = new Chess();
  assert.deepEqual(targets(game, "g8").sort(), ["f6", "h6"]);
  assert.deepEqual(targets(game, "a8"), []);
  assert.ok(!targets(game, "b7").includes("b4"));
  const before = game.move("e4").after;
  const after = game.move("d5").after;
  assert.equal(validatePremove(before, after, "w", move("e4", "f5", "wP")), null);
  assert.equal(validatePremove(before, after, "w", move("e4", "e5", "wN")), null);
  assert.ok(targets(game, "d8").includes("d5"));
  const capture = game.move("exd5").after;
  assert.equal(validatePremove(after, capture, "b", move("d5", "d4", "bP")), null);
  assert.equal(validatePremove(after, capture, "b", move("d8", "d5", "bQ")), game.move("Qxd5").after);
  const check = game.move("Bb5+").after;
  assert.equal(validatePremove(game.history({ verbose: true }).at(-1).before, check, "b", move("e7", "e5", "bP")), null);
  const mate = new Chess();
  for (const san of ["f3", "e5", "g4"]) mate.move(san);
  const final = mate.move("Qh4#");
  assert.equal(validatePremove(final.before, final.after, "w", move("e2", "e4", "wP")), null);
});

test("castling, en passant and automatic queen promotion preview and commit consistently", () => {
  for (const [fen, reply, planned] of [
    ["4k3/8/8/8/8/8/8/4K2R b K - 0 1", "Kd7", move("e1", "g1", "wK")],
    ["r3k3/8/8/8/8/8/8/4K3 w q - 0 1", "Kd2", move("e8", "c8", "bK")],
    ["4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1", "d5", move("e5", "d6", "wP")],
    ["4k3/P7/8/8/8/8/8/4K3 b - - 0 1", "Kd7", { ...move("a7", "a8", "wP"), promotion: "q" }],
  ]) {
    const game = new Chess(fen);
    assert.ok(targets(game, planned.from).includes(planned.to));
    game.move(reply);
    const preview = previewPremoves(pieces(game), [planned], game.fen().split(" ")[3]);
    const committed = validatePremove(fen, game.fen(), game.turn(), planned);
    assert.equal(committed, game.move(planned).after);
    assert.deepEqual(preview, pieces(game));
  }
});
