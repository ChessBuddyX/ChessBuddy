/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { bots } = require("../src/lib/bots.ts");
const { allowedLine, openingsFor } = require("../src/lib/reef/dialogue.ts");
const { createVoice, expressionFor, nextGreeting } = require("../src/app/(main)/play/computer/reactions.ts");
const { loadPortrait } = require("../src/lib/reef/loadPortrait.ts");
const { reactionSVG, reactions } = require("../src/lib/reef/portraits.ts");

test("rematches exhaust each bot's greetings and avoid repeats across cycles", () => {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) };
  for (const index of bots.keys()) {
    const cycle = () => openingsFor(index).map(() => nextGreeting(index, storage));
    const first = cycle(), second = cycle();
    assert.equal(new Set(first).size, first.length);
    assert.equal(new Set(second).size, second.length);
    assert.notEqual(first.at(-1), second[0]);
  }
});

test("each live character has a portrait rig and a restricted voice catalogue", () => {
  assert.equal(new Set(bots.map(b=>b.id)).size,5);
  for(const [index,bot] of bots.entries()) {
    const source=loadPortrait(bot);
    for(const mood of reactions.slice(1)) {
      const svg=reactionSVG(bot.id,source,mood);
      assert.match(svg,/class="actor"/);
      assert.doesNotMatch(svg,/undefined|id="expression"/);
    }
    assert.ok(require("node:fs").statSync("public/reef/"+bot.id+".mp3").size > 1000);
    assert.ok(openingsFor(index).length > 1);
    for(const line of openingsFor(index)) assert.ok(allowedLine(index,line));
    assert.ok(!allowedLine(index, "arbitrary text"));
    const voice=createVoice(index);
    assert.equal(expressionFor(voice.finish("win")), "Victory");
    assert.equal(expressionFor(voice.finish("loss")), "Sad");
    assert.equal(expressionFor(voice.finish("draw")), "Thinking");
    const board=new Chess();
    board.move("e4");board.move("d5");board.move("exd5");board.move("Qxd5");
    const danger=voice.respond(board.move("Nc3"),board);
    assert.equal(expressionFor(danger),"Shocked");
    assert.match(danger.text,/queen/i);
    assert.ok(allowedLine(index,danger.text,danger.position));
  }
});

test("speech endpoint refuses unknown lines and coalesces identical requests",async t=>{
  const auth=require("../src/backend/lib/auth/withAuth.ts");
  t.mock.method(auth,"withAuth",fn=>fn);
  t.mock.method(require("../src/backend/lib/mongodb.ts"),"connectDB",async()=>{});
  const {POST}=require("../src/app/api/games/voice/route.ts");
  const clips=require("mongoose").models.BotSpeech;
  const saved=new Map();
  const query=t.mock.method(clips,"findById",async key=>saved.get(key)??{audio:Buffer.from("cached")});
  const submit=(bot,text,position)=>POST({json:async()=>({bot,text,position})});
  const board = new Chess();
  board.move("e4"); board.move("d6");
  const check = createVoice(1).respond(board.move("Bb5+"), board);
  assert.equal((await submit(1,"hello stranger")).status,400);
  assert.equal((await submit(5,openingsFor(1)[0])).status,400);
  assert.equal((await submit(1,check.text)).status,400);
  assert.equal((await submit(1,check.text,{...check.position,lan:"g1f3"})).status,400);
  assert.equal((await submit(1,check.text,{...check.position,before:"bad FEN"})).status,400);
  assert.equal((await submit(1,check.text + " Extra speech.",check.position)).status,400);
  assert.equal(query.mock.callCount(),0);
  const request=()=>submit(1,check.text,check.position);
  const both=await Promise.all([request(),request()]);
  assert.equal(query.mock.callCount(),1);
  assert.equal(await both[0].text(),"cached");
  assert.equal(both[1].headers.get("Content-Type"),"audio/mpeg");
  const keys=new Set();
  for(const i of bots.keys()){
    assert.equal((await submit(i,check.text,check.position)).status,200);
    keys.add(query.mock.calls.at(-1).arguments[0]);
  }
  assert.equal(keys.size,5);
  const { voicePacks, initialBot } = require("../src/lib/customBots.ts");
  const { scripts } = require("../src/lib/forest/dialogue.ts");
  const customId = "abcdefabcdefabcdef000001";
  const user = { userId: "player" };
  const profile = { ...initialBot, id: customId, name: "Scout", avatar: 1 };
  t.mock.method(require("../src/backend/lib/games/customBots.ts"),"ownedBot",async (owner,id)=>{
    assert.equal(owner, user);
    assert.equal(id, customId);
    return profile;
  });
  const say = (text, extra = {}) => POST({ json: async () => ({customId, text, ...extra}) },user);
  const line = scripts.kiri.opening[0];
  const before = query.mock.callCount();
  assert.equal((await say(scripts.orin.opening[0])).status,400);
  assert.equal((await say("Anything I want")).status,400);
  assert.equal((await say(line,{voice:6})).status,400);
  profile.voice = -1;
  assert.equal((await say(line)).status,400);
  assert.equal(query.mock.callCount(),before);
  for(const [index,voice] of voicePacks.entries()) {
    profile.voice = index;
    assert.equal((await say(line)).status,200);
    const key = query.mock.calls.at(-1).arguments[0];
    assert.ok(key.includes("/" + voice.id + "/"));
    keys.add(key);
  }
  assert.equal(keys.size,15);
  const knight = createVoice(0, line, profile).respond(new Chess().move("Nf3"));
  assert.equal((await say(knight.text, {position:knight.position})).status,200);
  assert.equal((await say(knight.text.replace("knight","rook"), {position:knight.position})).status,400);
  assert.equal((await say("I can still hear your knight.")).status,400);
});
