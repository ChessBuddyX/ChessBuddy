/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { moveCommentary, allowedCommentary } = require("../src/lib/botCommentary.ts");
const { createVoice } = require("../src/app/(main)/play/computer/reactions.ts");
const { LiveGame } = require("../src/app/(main)/play/computer/liveGame.ts");
const { initialBot } = require("../src/lib/customBots.ts");

function play(sequence, fen) {
  const board = new Chess(fen);
  const move = sequence.split(" ").map(san => board.move(san)).at(-1);
  return { board, move };
}

test("the same move produces different observations when its targets change", () => {
  const custom = { ...initialBot, id:"012345678901234567890123", avatar:3 };
  for (const voice of [createVoice(2),createVoice(3,undefined,custom)]) {
    for (const [sequence,fact] of [
      ["Nf3", /center/],
      ["e4 e5 Nf3", /pawn/],
      ["e4 d5 exd5 Qxd5 Nc3", /queen/],
      ["e4 e5 Nc3", /center/],
      ["d4 d5 c4", /pawn/],
      ["Nf3 d5 e4", /pawn/],
    ]) {
      const { board, move } = play(sequence);
      for (let i=0; i<10; i++) {
        const {text,position,san} = voice.respond(move,board);
        assert.match(text,fact);
        assert.doesNotMatch(text,/from [a-h][1-8] to [a-h][1-8]/);
        assert.equal(san,move.san);
        assert.ok(allowedCommentary(text,position));
      }
    }
  }
});

test("every wording matches the tactic, side, squares and pieces of the legal move", () => {
  for (const [sequence,fen,cue,fact] of [
    ["e4 e5",undefined,"centerPawn",/center|middle|central/],
    ["e4 d5 exd5",undefined,"capture",/pawn/],
    ["e4 c5 Nf3 d6 Bb5+",undefined,"check",/check|king/i],
    ["e4 e5 Nf3 Nc6 Bc4 Bc5 O-O",undefined,"castle",/castl|king/i],
    ["O-O-O","r3k3/8/8/8/8/8/8/6K1 b q - 0 1","castle",/castl|king/i],
    ["e4 a6 e5 d5 exd6",undefined,"pass",/en passant/i],
    ["f3 e5 e4 Qh4+ g3",undefined,"block",/check|block/],
    ["Nb6+","k1r5/8/8/3N4/8/8/8/7K w - - 0 1","checkFork",/rook/],
    ["Bb5+","4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1","doubleCheck",/double check|two checks/i],
    ["Bd3+","4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1","discoveredCheck",/rook/],
    ["Bd3","k3q3/8/8/8/8/8/4B3/4R1K1 w - - 0 1","discovery",/queen/],
    ["a8=Q+","7k/P7/8/8/8/8/8/7K w - - 0 1","promotion",/queen.*check/],
    ["axb8=N","1r5k/P7/8/8/8/8/8/7K w - - 0 1","capturePromotion",/knight.*rook|rook.*knight/],
    ["Re1","7k/8/8/8/8/8/8/R5K1 w - - 0 1","openFile",/open.*file|No pawns on the e-file/],
  ]) {
    const {board,move} = play(sequence,fen);
    const result = moveCommentary(move,board);
    assert.equal(result.cue,cue,sequence);
    const detailed = result.lines.filter(line => /\b[a-h][1-8]\b/.test(line));
    assert.ok(detailed.length <= result.lines.length / 4,sequence);
    for (const text of result.lines) {
      assert.match(text,fact,sequence);
      assert.ok(text.length <= 75 && !text.includes("undefined"),text);
      assert.ok(allowedCommentary(text,move),text);
    }
  }
});

test("short reactions keep the emotion tied to the move, with occasional coordinates", () => {
  const voice = createVoice(0);
  for (const [sequence, mood, fact] of [
    ["Nf3 d5 e4", "sly", /pawn/],
    ["e4 d5 exd5", "angry", /pawn/],
    ["e4 d6 Bb5+", "startled", /check|king/i],
    ["f3 e5 e4 Qh4+ g3", "happy", /block|check/],
  ]) {
    const {board,move} = play(sequence);
    const pool = moveCommentary(move,board).lines;
    const lines = pool.map(() => {
      const line = voice.respond(move,board);
      assert.equal(line.mood,mood);
      assert.match(line.text,fact);
      return line.text;
    });
    assert.equal(new Set(lines).size,pool.length);
    assert.equal(lines.filter(text => /\b[a-h][1-8]\b/.test(text)).length,1);
  }
});

test("speech is tied to the exact move even when the same piece lands on the same square", () => {
  const attack = play("e4 e5 Nf3").move;
  const quiet = play("Nf3").move;
  for (const text of moveCommentary(attack).lines) {
    assert.ok(allowedCommentary(text,attack));
    assert.equal(allowedCommentary(text,quiet),false);
    assert.equal(allowedCommentary(text.replace("pawn","queen"),attack),false);
  }
});

test("endings distinguish resignation, timeout, repetition and mate", () => {
  const setup = { bot:1, side:"white", format:"bullet", id:"game" };
  function ended(sequence, action) {
    const game = new LiveGame(setup,0);
    sequence.forEach((lan,i)=>game.act({lan,human:i%2===0},i+1));
    if (action) game.act(action,61000);
    const {reaction} = game.snapshot();
    assert.ok(allowedCommentary(reaction.text));
    return reaction.text;
  }
  assert.match(ended([], "timeout"), /time|clock/);
  assert.match(ended(["e2e4"], "timeout"), /time|clock/);
  const game = new LiveGame(setup,0);
  game.act("resign",1);
  assert.match(game.snapshot().reaction.text,/resign/);
  assert.match(ended(["f2f3","e7e5","g2g4","d8h4"]),/mate/);
  const loop = ["g1f3","g8f6","f3g1","f6g8"];
  assert.match(ended([...loop,...loop]), /three/i);
});
