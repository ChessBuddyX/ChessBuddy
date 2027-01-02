/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const {
  positionFacts, planFor, pieceAdvice, replayLine, practicalChance, outcome,
} = require("../src/app/(main)/learn/position-coach/positionPlan.ts");

const defence = "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3";
const attack = "r1bq1rk1/ppp2ppp/2n1p3/3p4/3P4/2PB4/PP3PPP/R1BQ1RK1 w - - 0 1";
const candidate = (pv, score = 0, mate = null) => ({ uci: pv[0], pv, score, mate });

test("a defensive plan for Black identifies and stops the actual mate threat", () => {
  const facts = positionFacts(defence);
  assert.equal(facts.us, "b");
  assert.equal(facts.phase, "Opening");
  assert.equal(facts.mateThreat.san, "Qxf7#");
  assert.equal(facts.theirs.key.square, "h5");
  const pawn = facts.ours.exposed.find(p => p.square === "f7");
  assert.deepEqual(pawn.attackers.sort(), ["c4", "h5"]);
  assert.deepEqual(pawn.defenders, ["e8"]);
  const plan = planFor(facts, candidate(["g7g6", "h5f3"]));
  assert.equal(plan.priority, "Defend");
  assert.match(plan.reason, /Qxf7#/);
  assert.match(plan.reason, /queen on h5/);
  assert.equal(positionFacts(plan.line[0].after).mateThreat, undefined);
  assert.equal(facts.fen, defence);
});

test("development, attacks and legal replies are specific to the chosen move", () => {
  const facts = positionFacts(new Chess().fen());
  const knight = planFor(facts, candidate(["g1f3", "d7d5", "d2d4"]));
  assert.equal(knight.priority, "Develop");
  assert.match(knight.next, /d5.+d4/);
  assert.doesNotMatch(knight.later, /g1/);
  const plan = planFor(positionFacts(attack), candidate(["d1h5", "a7a6", "h5h7"]));
  assert.equal(plan.priority, "Attack");
  assert.match(plan.reason, /Qxh7#/);
  assert.deepEqual(plan.line.map(m => m.san), ["Qh5", "a6", "Qxh7#"]);
  assert.equal(replayLine(attack, ["d1h5", "a7a5", "h5h7", "a5a4"]).length, 3);
  assert.equal(replayLine(attack, ["d1h5", "h5h7"]).length, 1);
});

test("practical examples require a weaker reply and a legal refutation", () => {
  const fen = replayLine(attack, ["d1h5"])[0].after;
  const defence = candidate(["g7g6"], 20);
  const blunder = candidate(["a7a6", "h5h7"], 0, -1);
  const error = practicalChance(fen, [blunder, defence]);
  assert.equal(error.best, "g6");
  assert.equal(error.losesMate, true);
  assert.equal(error.line[1].san, "Qxh7#");
  assert.equal(practicalChance(fen, [defence, candidate(["a7a6", "h5h7"], -70)]), undefined);
  assert.equal(practicalChance(fen, [defence, candidate(["a7a6"], -200)]), undefined);
  assert.equal(practicalChance(fen, [blunder, candidate(["a7a5", "h5h7"], 0, -1)]), undefined);
});

test("king in check and a single legal escape do not trigger a pass", () => {
  const facts = positionFacts("7k/8/6K1/8/8/8/8/7R b - - 0 1");
  assert.equal(facts.inCheck, true);
  assert.equal(facts.mateThreat, undefined);
  assert.match(pieceAdvice(facts.ours.key, true), /in check from h1/);
  assert.equal(planFor(facts, candidate(["h8g8"])).priority, "Defend");
});

test("quiet moves explain relevant files, king safety and pawn storms", () => {
  const open = positionFacts("5rk1/pp2qpbp/8/4p1pP/4P3/8/PPBQ1PP1/5RK1 w - - 0 2");
  const rook = planFor(open, candidate(["f1d1"]));
  assert.match(rook.title, /open d-file/);
  assert.match(rook.later, /entry square/);
  const opposite = positionFacts("2rq1rk1/pp1bppbp/3p1np1/4n3/3NP3/1BN1BP2/PPPQ2PP/2KR3R w - - 9 12");
  const push = planFor(opposite, candidate(["h2h4"]));
  assert.equal(push.priority, "Attack");
  assert.match(push.reason, /king on g8/);
  const danger = positionFacts("3q1rk1/1p1bppbp/p2p1n2/7p/2rNP3/P1N1BP2/1PPQ2P1/2KR3R w - - 0 16");
  const king = planFor(danger, candidate(["c1b1"]));
  assert.equal(king.priority, "King safety");
  assert.match(king.reason, /rook on c4/);
});

test("endgame plans count passed pawns in the right direction and support promotions", () => {
  const facts = positionFacts("7k/8/8/8/8/8/P7/7K w - - 0 1");
  assert.equal(facts.phase, "Endgame");
  assert.match(planFor(facts, candidate(["a2a4"])).later, /a4.+a8/);
  const black = positionFacts("7k/8/8/8/8/8/p7/7K b - - 0 1");
  assert.match(planFor(black, candidate(["a2a1r"])).reason, /rook/);
});

test("finished games stop analysis, including repetition only on the current path", () => {
  const mate = replayLine(attack, ["d1h5", "a7a6", "h5h7"]).at(-1);
  const plan = planFor(positionFacts(mate.before), candidate(["h5h7"], 0, 1));
  assert.equal(plan.later, "");
  assert.equal(positionFacts(mate.after).ending, "White wins by checkmate");
  assert.equal(outcome(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")), "Draw by stalemate");
  assert.equal(positionFacts("7k/8/8/8/8/8/8/7K w - - 0 1").ending, "Draw by insufficient material");
  const board = new Chess();
  const path = [{ fen: board.fen() }];
  for (const m of ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]) {
    path.push({ fen: board.move(m).after });
  }
  assert.equal(positionFacts(board.fen(), path).ending, "Draw by repetition");
  assert.equal(positionFacts(board.fen(), path.slice(4)).ending, undefined);
});
