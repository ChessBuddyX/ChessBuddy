/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { Chess } = require("chess.js");
const { forest, forestPortrait } = require("../src/lib/forest/cast.ts");
const { scripts, situation, speak, examples } = require("../src/lib/forest/dialogue.ts");
const { reactions } = require("../src/lib/reef/portraits.ts");
const { bots } = require("../src/lib/bots.ts");
const { playerStorage } = require("../src/app/playerStorage.ts");

test("the forest preview has five separate fighters and eight downloadable expressions each", t => {
  t.mock.method(playerStorage, "getItem", () => null);
  t.mock.method(playerStorage, "setItem", () => {});
  assert.equal(forest.length, 5);
  assert.equal(new Set(forest.map(bot => bot.profile)).size, 5);
  assert.deepEqual(Object.keys(examples), reactions);
  for (const bot of forest) {
    assert.ok(bots[bot.profile]);
    assert.ok(!bots.some(live => live.id === bot.id));
    const source = readFileSync(resolve(__dirname, "../public/forest", bot.id + ".svg"), "utf8");
    const portraits = new Set();
    for (const mood of reactions) {
      assert.equal(speak(bot.id, examples[mood]).mood, mood);
      const url = forestPortrait(bot, source, mood);
      portraits.add(url);
      if (mood === "Neutral") {
        assert.equal(url, "/forest/" + bot.id + ".svg");
        continue;
      }
      const svg = decodeURIComponent(url.split(",")[1]);
      assert.ok(svg.includes(bot.name));
      assert.ok(svg.includes(mood));
      assert.ok(!svg.includes('<g id="expression"/>'));
      assert.match(svg, /@keyframes react/);
      assert.match(svg, /prefers-reduced-motion/);
    }
    assert.equal(portraits.size, reactions.length);
  }
});

test("every situation rotates a character's entire script before repeating across games", t => {
  const history = new Map();
  t.mock.method(playerStorage, "getItem", key => history.get(key) ?? null);
  t.mock.method(playerStorage, "setItem", (key, value) => history.set(key, value));
  t.mock.method(Math, "random", () => 0);
  for (const { id } of forest) {
    for (const [cue, pool] of Object.entries(scripts[id])) {
      assert.ok(pool.length >= 3);
      const first = pool.map(() => speak(id, cue).text);
      assert.equal(new Set(first).size, pool.length);
      assert.ok(first.every(line => line && !line.includes("@")));
      assert.notEqual(speak(id, cue).text, first.at(-1));
    }
  }
  assert.equal(history.size, forest.length * Object.keys(scripts.momi).length);
  assert.equal([...history.keys()].every(key => key.startsWith("forest.voice.")), true);
});

function cueAfter(sequence, fen) {
  const board = new Chess(fen);
  let cue;
  for (const san of sequence.split(" ")) {
    const escaped = board.inCheck();
    const move = board.move(san);
    cue = situation(board, move, escaped);
  }
  return cue;
}

test("real chess positions choose reactions from the bot's perspective", () => {
  assert.equal(cueAfter("e4"), "quiet");
  assert.equal(cueAfter("e4 e5"), null);
  assert.equal(cueAfter("e4 d5 exd5"), "capture");
  assert.equal(cueAfter("e4 d5 exd5 Qxd5"), "taken");
  assert.equal(cueAfter("e4 e5 Nf3 Nc6 Bc4 Bc5 O-O"), "castle");
  assert.equal(cueAfter("e4 Nf6 e5 d5 exd6"), "pass");
  assert.equal(cueAfter("e4 d6 Bb5+"), "check");
  assert.equal(cueAfter("f3 e5 g4 Qh4#"), "win");
  assert.equal(cueAfter("e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#"), "loss");
  assert.equal(cueAfter("f3 e5 e4 Qh4+"), "threat");
  assert.equal(cueAfter("f3 e5 e4 Qh4+ g3"), "escape");
  assert.equal(cueAfter("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8"), "draw");
  assert.equal(cueAfter("a8=Q+", "7k/P7/8/8/8/8/8/7K w - - 0 1"), "promotion");
});
