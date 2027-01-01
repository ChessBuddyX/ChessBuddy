/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { Types } = require("mongoose");
const Game = require("../src/backend/models/Game.ts").default;
require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
const { createGame } = require("../src/backend/lib/games/createGame.ts");
const { getThreatPosition } = require("../src/app/hooks/chess/useThreatMove.ts");
const { analysisQuery, readDraft, draftFen, validatePosition } = require("../src/app/components/chess/analysisPosition.ts");
const { appendLine, createInitialState, removeBranch } = require("../src/app/hooks/chess/useChessGame.ts");
const { buildVariationTreeFromPgn } = require("../src/backend/lib/games/pgn/buildVariationTreeFromPgn.ts");
const { validateVariationTree } = require("../src/backend/lib/validations/game-validation.ts");

test("puzzle analysis keeps the pre-move board and the learner’s perspective, including underpromotion", () => {
  const initialFen = "7k/P7/8/8/8/8/2p5/4K3 w - - 0 1";
  const promotion = new Chess(initialFen).move("a7a8n");
  const start = { initialFen, fen: promotion.after, lastMove: { from: "a7", to: "a8" } };
  const query = analysisQuery(start, "black");
  assert.deepEqual(query, { fen: initialFen, side: "black", move: "a7a8n" });
  const { nodes } = appendLine(createInitialState(validatePosition(query.fen)), [query.move], 1).state;
  assert.equal(nodes.root.fen, initialFen);
  assert.equal(nodes[nodes.root.mainChildId].fen, promotion.after);
  assert.deepEqual(analysisQuery({ ...start, initialFen: null }, "black"), { fen: promotion.after, side: "black" });
  assert.deepEqual(analysisQuery({ ...start, initialFen: start.fen }, "black"), { fen: start.fen, side: "black" });
  assert.deepEqual(analysisQuery({ fen: initialFen }, "white"), { fen: initialFen, side: "white" });
});

test("guided lesson analysis replays only the opponent reply for the current step or branch", () => {
  const { strategyCourses } = require("../src/lib/strategy.ts");
  const steps = strategyCourses["attacking-chess"].lessons[0].exercises;
  const [study, first, second] = steps;
  const alternative = steps.find(step => step.strategy.stage === "Adapt");
  assert.deepEqual(analysisQuery(study, "white"), { fen: study.fen, side: "white" });
  for (const [previous, current] of [[study, first], [first, second], [study, alternative]]) {
    const query = analysisQuery(current, "white");
    assert.equal(query.fen, new Chess(previous.fen).move(previous.move).after);
    assert.equal(new Chess(query.fen).move(query.move).after, current.fen);
  }
});

test("editing preserves FEN fields until placement or turn changes", () => {
  for (const fen of [
    new Chess().fen(),
    "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 21 17",
    "8/8/8/3pP3/4k3/8/8/K7 w - d6 0 54",
  ]) {
    const draft = readDraft(fen);
    assert.equal(draftFen(draft, fen), fen);
    assert.equal(validatePosition(fen), fen);
  }
  const fen = "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 21 17";
  const draft = readDraft(fen);
  delete draft.squares.h1;
  assert.equal(draftFen(draft, fen), "r3k2r/8/8/8/8/8/8/R3K3 b Qkq - 0 17");
  draft.squares.h1 = "R";
  assert.equal(draftFen(draft, fen), fen);
  assert.throws(() => validatePosition("8/8/8/8/8/8/8/8 w - - 0 1"));
  assert.throws(() => validatePosition("8/8/8/8/8/8/4K3/4k3 b - - 0 1"));
  assert.throws(() => validatePosition("8/8/8/8/8/8/1K6/4k3 b K - 0 1"));
  assert.equal(validatePosition("8/p7/8/4k3/8/2K5/8/8 b - -"), "8/p7/8/4k3/8/2K5/8/8 b - - 0 1");
});

test("custom positions allow extra material and require the checked side to move", () => {
  const crowded = "4k3/8/8/8/8/PPPPPPPP/PPPPPPPP/R3K2R w - - 0 1";
  assert.equal(validatePosition(crowded), crowded);
  const check = "4k3/8/8/8/8/8/4R3/K7";
  assert.throws(() => validatePosition(check + " w - - 0 1"), /side in check/);
  assert.equal(validatePosition(check + " b - - 0 1"), check + " b - - 0 1");
});

test("engine continuations share prefixes, preserve notes and play promotions", () => {
  const start = createInitialState();
  const first = appendLine(start, ["e2e4", "e7e5"], 1);
  first.state.nodes["node-1"].comment = "Central control";
  const branch = appendLine({ ...first.state, currentNodeId: "root" }, ["e2e4", "c7c5", "g1f3"], first.nextId);
  assert.equal(branch.state.nodes["node-1"].comment, "Central control");
  assert.deepEqual(branch.state.nodes["node-1"].childrenIds, ["node-2", "node-3"]);
  assert.equal(branch.state.nodes["node-1"].mainChildId, "node-2");
  assert.throws(() => appendLine(start, ["d2d4", "d2d3"], 1));
  assert.deepEqual(start.nodes.root.childrenIds, []);
  const promotion = appendLine(createInitialState("7k/P7/8/8/8/8/8/4K3 w - - 0 1"), ["a7a8n"], 1);
  assert.equal(promotion.state.nodes["node-1"].move.promotion, "n");
  const removed = removeBranch(branch.state, "node-3");
  assert.equal(removed.currentNodeId, "node-1");
  assert.equal(removed.nodes["node-4"], undefined);
  assert.equal(removed.nodes["node-1"].lastVisitedChildId, "node-2");
  assert.ok(validateVariationTree(removed.nodes, removed.currentNodeId, removed.forwardNodeIds));
});

test("PGN comments and variations survive deletion of the old main line", async () => {
  const { parse } = await import("@echecs/pgn");
  const [pgn] = parse('[White "Ada"]\n\n1. e4 e5 (1... c5 {Sicilian} 2. Nf3) 2. Bc4 *');
  const game = buildVariationTreeFromPgn(pgn);
  const parent = game.nodes[game.nodes.root.mainChildId];
  const sibling = parent.childrenIds.find(id => id !== parent.mainChildId);
  const oldMain = parent.mainChildId;
  const state = removeBranch({ ...game, currentNodeId: parent.id, forwardNodeIds: [game.nodes[oldMain].mainChildId, oldMain] }, oldMain);
  assert.equal(state.nodes[parent.id].mainChildId, sibling);
  assert.equal(state.nodes[sibling].comment, "Sicilian");
  assert.deepEqual(state.forwardNodeIds, []);
  assert.equal(game.metadata.white, "Ada");
  assert.ok(validateVariationTree(state.nodes, state.currentNodeId, state.forwardNodeIds));
});

test("threat gives the opponent the turn and expires en passant", () => {
  const game = new Chess();
  for (const move of ["e4", "a6", "e5", "d5"]) game.move(move);
  const fen = game.fen();
  assert.match(fen, / w KQkq d6 /);
  const threat = getThreatPosition(fen);
  assert.equal(threat.turn, "b");
  assert.equal(threat.fen, fen.replace("w KQkq d6 0", "b KQkq - 1"));
  assert.equal(getThreatPosition(threat.fen).turn, "w");
});

test("no threat search while in check or after game over", () => {
  const game = new Chess();
  for (const move of ["e4", "d5", "Bb5+"]) game.move(move);
  assert.equal(getThreatPosition(game.fen()), null);
  assert.equal(getThreatPosition("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"), null);
});

const user = { userId: new Types.ObjectId().toString() };
function create(body) {
  return createGame({ json: async () => body }, user);
}

function branch(san) {
  const move = new Chess().move(san);
  return { id: san, move, parentId: "root", fen: move.after, childrenIds: [],
    mainChildId: null, lastVisitedChildId: null };
}

test("manual creation and a full analysis each take one write", async t => {
  const writes = t.mock.method(Game, "create", async data => {
    const doc = new Game(data);
    await doc.validate();
    return doc;
  });
  const { game: empty } = await (await create({ title: "New game" })).json();
  assert.deepEqual(Object.keys(empty.nodes), ["root"]);
  const root = { ...empty.nodes.root, childrenIds: ["e4", "d4"],
    mainChildId: "e4", lastVisitedChildId: "d4" };
  const analysis = {
    nodes: { root, e4: branch("e4"), d4: { ...branch("d4"), comment: "Queen pawn opening" } },
    currentNodeId: "root", forwardNodeIds: ["d4"],
    metadata: { white: " Ada ", black: "Bob" },
    userId: "ignored", source: "chesscom",
  };
  const response = await create({ title: "Study", analysis });
  assert.equal(response.status, 201);
  const { game } = await response.json();
  assert.equal(game.title, "Study");
  assert.equal(game.userId, user.userId);
  assert.equal(game.source, "manual");
  assert.deepEqual(game.metadata, { white: "Ada", black: "Bob" });
  assert.deepEqual(game.nodes, JSON.parse(JSON.stringify(analysis.nodes)));
  assert.equal(game.currentNodeId, "root");
  assert.deepEqual(game.forwardNodeIds, ["d4"]);
  const invalid = await create({ analysis: { ...analysis, currentNodeId: "missing" } });
  assert.equal(invalid.status, 400);
  assert.equal(writes.mock.callCount(), 2);
});
