/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { randomUUID } = require("node:crypto");
const { LiveGame } = require("../src/app/(main)/play/computer/liveGame.ts");
const { botGame } = require("../src/backend/lib/games/botGame.ts");
const { getMainline } = require("../src/backend/lib/games/getMainline.ts");
const { bots, minutes } = require("../src/lib/bots.ts");
const Game = require("../src/backend/models/Game.ts").default;
const { opponent } = require("../src/app/(main)/play/computer/opponent.ts");
const { chooseMove, searchPlan } = require("../src/app/(main)/play/computer/botStrategy.ts");
const { Chess } = require("chess.js");

test("higher ratings calculate further and accept smaller evaluation losses", () => {
  const fen = new Chess().fen();
  let lastNodes = 0, lastLoss = Infinity;
  for (const bot of [...bots, {...bots[4],rating:2500}, {...bots[4],rating:3000}]) {
    const plan = searchPlan(bot.rating,"rapid");
    assert.ok((plan.nodes ?? Infinity) > lastNodes);
    lastNodes = plan.nodes;
    assert.ok(searchPlan(bot.rating,"bullet",1200).time <= 50);
    const losses = [0,5,7,10,20,40,80,160,250,320];
    const accepted = losses.filter(cp => chooseMove(fen, [
      {lan:"e2e4",cp}, {lan:"d2d4",cp:0},
    ],bot,.99999) === "d2d4");
    const maxLoss = Math.max(...accepted);
    assert.ok(maxLoss < lastLoss,bot.name);
    lastLoss = maxLoss;
  }
});

test("both rosters take the fastest mate, avoid losing mates and resist forced losses", () => {
  const fen = new Chess().fen();
  for (const profile of [...bots, {...bots[0],rating:500}, {...bots[4],rating:3000}]) {
    const pick = (...moves) => chooseMove(fen,moves,profile,.999);
    const safe = {lan:"e2e4",cp:-900};
    const fast = {lan:"d2d4",mate:1}, slow = {lan:"c2c4",mate:4};
    const lost = {lan:"g1f3",mate:-1}, later = {lan:"g2g3",mate:-5};
    assert.equal(pick(slow,fast,safe),fast.lan);
    assert.equal(pick(lost,safe),safe.lan);
    assert.equal(pick(lost,later),later.lan);
  }
});

test("MultiPV keeps a complete depth, ignores invalid moves and pauses when no engine move exists", t => {
  const sent = [];
  const worker = {postMessage(line) { sent.push(line); }, terminate() {}};
  let callback;
  global.Worker = class {
    constructor() { return worker; }
  };
  global.window = {setTimeout(fn) { callback=fn; return 1; },clearTimeout() {}};
  t.after(() => { delete global.window; delete global.Worker; });
  t.mock.method(Math, "random", () => .99);
  const config = {...setup, bot:4, side:"black"};
  const match = new LiveGame(config,0);
  const engine = opponent(config);
  const played = [];
  const start = () => engine.reply(match.snapshot().fen, [], lan => played.push(lan), () => match.act("engineError",1000));
  const emit = data => worker.onmessage({data});
  start();
  assert.ok(sent.includes("setoption name MultiPV value 4"));
  assert.ok(sent.some(line => line.includes(" nodes " + searchPlan(2000,"rapid").nodes)));
  emit("info depth 2 seldepth 3 multipv 2 score cp 10 pv d2d4 d7d5");
  emit("info depth 2 seldepth 3 multipv 1 score cp 20 pv e2e4");
  emit("info depth 2 multipv 3 score cp -95 pv b1c3");
  emit("info depth 2 multipv 4 score mate -1 pv g1f3");
  emit("info depth 3 multipv 1 score cp 21 pv g1f3");
  emit("info depth 3 multipv 2 score cp 15 pv a1a8");
  emit("info depth 3 multipv 2 score cp 10 upperbound pv d2d4");
  emit("info depth 3 multipv 3 score cp -120 pv e2e4");
  emit("info depth 3 multipv 4 score cp -130 pv b1c3");
  emit("bestmove g1f3 ponder d7d5");
  callback();
  assert.deepEqual(played, ["d2d4"]);
  start();
  emit("bestmove e2e4");
  callback();
  assert.deepEqual(played, ["d2d4","e2e4"]);
  start();
  worker.onerror();
  callback();
  assert.equal(played.length,2);
  assert.equal(match.snapshot().paused,true);
  assert.equal(match.act("timeout",700000),false);
  assert.ok(match.act("retry",700000));
  assert.equal(match.snapshot().deadline,1299000);
});

test("leaving a paused bot match saves a single resignation even after a long pause", () => {
  const match = new LiveGame({ ...setup, side: "black" }, 0);
  match.act("engineError", 1000);
  assert.ok(match.act("resign", 800000));
  assert.equal(match.act("resign", 800001), false);
  const saved = botGame(match.snapshot().record);
  assert.equal(saved.metadata.result, "1-0");
  assert.equal(saved.metadata.termination, "Resignation");
});

const setup = { id: randomUUID(), bot: 1, side: "white", format: "rapid" };

test("each opponent responds once per accepted player move and remembers the line through its reply", () => {
  const greetings = new Set();
  for (const bot of bots.keys()) {
    const match = new LiveGame({...setup, bot}, 0);
    const start = match.snapshot().reaction;
    greetings.add(start.text);
    assert.equal(match.act({lan:"e2e5",human:true},1),false);
    assert.equal(match.snapshot().reaction,start);
    for (const [i, lan] of ["e2e4","d7d5","e4d5","g8f6","f1b5"].entries()) {
      const before = match.snapshot().reaction;
      assert.ok(match.act({lan,human:i%2===0},i+2));
      const { reaction, moves } = match.snapshot();
      if (i%2) assert.equal(reaction,before);
      else {
        assert.notEqual(reaction.text,before.text);
        assert.equal(reaction.san,moves.at(-1).san);
        assert.doesNotMatch(reaction.text,/\{|\}|undefined/);
      }
      if (i===2) assert.equal(reaction.mood,"angry");
      if (i===4) assert.equal(reaction.mood,"startled");
    }
  }
  assert.equal(greetings.size,bots.length);
});

test("voices vary without adjacent repeats and recognize special moves", t => {
  // Even a constant random source must exhaust the deck before reusing a line.
  t.mock.method(Math, "random", () => .7);
  const { Chess } = require("chess.js");
  const { createVoice } = require("../src/app/(main)/play/computer/reactions.ts");
  const move = new Chess().move("e4");
  for (const bot of bots.keys()) {
    const voice = createVoice(bot);
    const lines = Array.from({length:24}, () => voice.respond(move).text);
    assert.equal(new Set(lines.slice(0,4)).size, 4);
    assert.ok(lines.every((line,i) => line !== lines[i-1]));
    const respond = (...moves) => {
      const board = new Chess();
      return voice.respond(moves.map(m => board.move(m)).at(-1));
    };
    assert.equal(respond("f3","e5","g4","Qh4#").mood,"defeated");
    assert.equal(respond("e4","a6","e5","d5","exd6").mood,"angry");
    assert.equal(respond("e4","e5","Nf3","Nc6","Bc4","Bc5","O-O").mood,"sly");
    const promoted = new Chess("8/P7/7k/8/8/8/8/4K3 w - - 0 1").move("a8=Q");
    assert.match(voice.respond(promoted).text,/queen/);
  }
});

test("No Timer has no deadline or saved clocks and leaving is a loss for either side", () => {
  for (const side of ["white", "black"]) {
    const match = new LiveGame({...setup, side, format:"untimed"}, 0);
    assert.equal(match.snapshot().deadline, null);
    assert.equal(match.act("timeout", 86400000), false);
    assert.ok(match.act({lan:"e2e4",human:side==="white"}, 86400001));
    assert.ok(match.act("resign", 86400002));
    const {record} = match.snapshot();
    const saved = botGame(record);
    assert.equal(saved.metadata.clocks, undefined);
    assert.equal(saved.timeControl, "-");
    assert.equal(saved.metadata.result, side === "white" ? "0-1" : "1-0");
    assert.equal(botGame({...record,ending:"timeout"}), null);
  }
});

test("five opponents, both sides and all clocks keep player and bot turns separate", () => {
  assert.equal(new Set(bots.map(b => b.rating)).size, 5);
  for (const bot of bots.keys()) for (const format of Object.keys(minutes)) for (const side of ["white","black"]) {
    const match = new LiveGame({ ...setup, bot, side, format }, 500);
    const limit = minutes[format] * 60000;
    assert.equal(match.snapshot().deadline, limit + 500);
    assert.equal(match.act({ lan: "e2e5", human: side === "white" }, 510), false);
    assert.equal(match.act({ lan: "e2e4", human: side === "black" }, 515), false);
    assert.equal(match.act({ lan: "e2e4", human: side === "white" }, 600), true);
    assert.equal(match.snapshot().clocks.w, limit - 100);
    assert.equal(match.snapshot().record, undefined);
    assert.ok(match.act("resign", 900));
    assert.equal(match.act({ lan: "e7e5", human: side === "black" }, 950), false);
    const game = botGame(match.snapshot().record);
    assert.equal(game.metadata.result, side === "white" ? "0-1" : "1-0");
    assert.equal(game.timeControl, String(limit / 1000));
    assert.equal(game.metadata[side === "white" ? "black" : "white"], bots[bot].name);
  }
});

test("checkmate replays through the Games model with an intact timeline and clocks", async () => {
  const match = new LiveGame(setup, 0);
  const line = ["f2f3","e7e5","g2g4","d8h4"];
  line.forEach((lan,i) => assert.ok(match.act({lan, human: i%2===0}, 1000*(i+1))));
  const { result, record } = match.snapshot();
  assert.equal(result.reason, "Checkmate");
  const game = new Game(botGame(record));
  await game.validate();
  assert.equal(game.source, "bot");
  assert.deepEqual(getMainline(game.nodes).moves.map(m => m.uci), line);
  assert.equal(game.metadata.clocks["node-4"], 598);
  assert.equal(game.metadata.result, "0-1");
  assert.equal(botGame({...record, moves:record.moves.slice(0,2)}), null);
  assert.equal(botGame({...record, ending:"timeout"}), null);
  assert.equal(botGame({...record, moves:[{lan:"a1a8",ms:5}]}), null);
  assert.equal(botGame({...record, moves:[{lan:"e2e4",ms:600001}], ending:"resign"}), null);
});

test("an expired clock beats a late move and cannot be overwritten", () => {
  const match = new LiveGame({...setup, format:"bullet", side:"black"}, 0);
  assert.equal(match.act("timeout",59999), false);
  assert.ok(match.act({lan:"e2e4",human:false},60001));
  assert.equal(match.act("resign",60002), false);
  assert.equal(match.snapshot().moves.length, 0);
  const game = botGame(match.snapshot().record);
  assert.equal(game.metadata.termination, "Time expired");
  assert.equal(game.metadata.result, "0-1");
});

test("automatic repetition ends a game without a draw offer", () => {
  const match = new LiveGame(setup, 0);
  const cycle = ["g1f3","g8f6","f3g1","f6g8"];
  [...cycle,...cycle].forEach((lan,i) => assert.ok(match.act({ lan,human:i%2===0 },i+1)));
  assert.equal(botGame(match.snapshot().record).metadata.result, "1/2-1/2");
});

test("the Games endpoint scopes retries by owner and match and writes a versioned tree", async t => {
  const { Types } = require("mongoose");
  t.mock.method(require("../src/backend/lib/mongodb.ts"), "connectDB", async () => {});
  const { createGame } = require("../src/backend/lib/games/createGame.ts");
  const userId = String(new Types.ObjectId());
  const _id = new Types.ObjectId();
  const match = new LiveGame(setup, 0);
  match.act({lan:"e2e4",human:true}, 800);
  match.act("resign", 920);
  const request = {json: async () => ({botGame:match.snapshot().record})};
  const writes = t.mock.method(Game.collection, "findOneAndUpdate", async (filter, update, options) => {
    assert.equal(String(filter.userId),userId);
    assert.equal(filter.source,"bot");
    assert.equal(filter.externalGameId,setup.id);
    assert.ok(options.upsert);
    assert.deepEqual(Object.keys(update),["$setOnInsert"]);
    const inserted = update.$setOnInsert;
    assert.equal(inserted.__v,0);
    assert.ok(inserted.updatedAt instanceof Date);
    assert.equal(getMainline(inserted.nodes).moves[0].uci,"e2e4");
    assert.equal(inserted.metadata.clocks["node-1"],599.2);
    return { _id };
  });
  for (let i=0;i<2;i++) {
    assert.equal((await (await createGame(request,{userId})).json()).id, String(_id));
  }
  assert.equal((await createGame({json:async()=>({botGame:{}})},{userId})).status,400);
  assert.equal(writes.mock.callCount(),2);
});
