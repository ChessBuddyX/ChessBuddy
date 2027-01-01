/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { Chess } = require("chess.js");
const { forest } = require("../src/lib/forest/cast.ts");
const { loadForestPortraits } = require("../src/lib/forest/loadPortraits.ts");
const { initialBot, botSettings, voicePacks, voiceSample } = require("../src/lib/customBots.ts");
const { chooseMove, searchPlan, openingMove } = require("../src/app/(main)/play/computer/botStrategy.ts");
const { opponent } = require("../src/app/(main)/play/computer/opponent.ts");
const { LiveGame, customOpponent } = require("../src/app/(main)/play/computer/liveGame.ts");
const { botGame } = require("../src/backend/lib/games/botGame.ts");
const { allowedForestLine, scripts } = require("../src/lib/forest/dialogue.ts");
const { createVoice, expressionFor } = require("../src/app/(main)/play/computer/reactions.ts");
const settings = { ...initialBot, name:"Sapphire", avatar:1, voice:4 };
const custom = { ...settings, id:"1234567890abcdef12345678" };
const setup = { id: randomUUID(), side:"black", format:"rapid", ...customOpponent(custom) };

test("only supported styles, ratings and voices can be saved", () => {
  assert.equal(voicePacks.length, 10);
  assert.equal(new Set(voicePacks.map(v => v.id)).size, 10);
  assert.equal(forest.length,5);
  for (const patch of [{ rating:499 }, { rating:3001 }, { name:"   " }, { avatar:-1 }, { avatar:forest.length }, { voice:-2 }, { voice:10 },
    { risk:-1 }, { aggression:101 }, { defense: 12.5 }, { blunderRate:10 }, { userId:"other" }]) {
    assert.equal(botSettings.safeParse({ ...settings, ...patch }).success, false);
  }
  assert.equal(botSettings.parse({ ...settings, rating:3000, voice:-1 }).rating, 3000);
});

test("every forest character can play and save a game with all ten voices or text only", () => {
  for (const avatar of forest.keys()) {
    for (const voice of [-1, ...voicePacks.keys()]) {
      const player = { ...botSettings.parse({ ...settings, avatar, voice }), id: custom.id };
      const game = new LiveGame({ ...setup, ...customOpponent(player) }, 0);
      assert.ok(scripts[forest[avatar].id].opening.includes(game.snapshot().reaction.text));
      game.act("resign", 100);
      assert.equal(botGame(game.snapshot().record, player).metadata.white, player.name);
    }
  }
});

test("old Buddy slots remain usable without rewriting the saved profile", () => {
  const { profile } = require("../src/backend/lib/games/customBots.ts");
  for (let avatar = 0; avatar < 7; avatar++) {
    const row = { _id: custom.id, settings: { ...settings, avatar } };
    const saved = profile(row);
    assert.equal(saved.avatar, avatar % 5);
    assert.equal(row.settings.avatar, avatar);
    assert.equal(saved.voice, row.settings.voice);
  }
});

test("rematches rotate both openings and in-game lines, even with the same random roll", t => {
  const storage = require("../src/app/playerStorage.ts").playerStorage;
  const data = new Map();
  t.mock.method(storage, "getItem", key => data.get(key) ?? null);
  t.mock.method(storage, "setItem", (key, value) => data.set(key, value));
  t.mock.method(Math, "random", () => .9);
  const greetings = [], moves = [];
  for (let i=0; i<10; i++) {
    const game = new LiveGame({ ...setup, side: "white", ...customOpponent({ ...custom, id:"abcdefabcdefabcdefabc123" }) }, 0);
    greetings.push(game.snapshot().reaction.text);
    assert.equal(game.act({lan:"e2e4", human:true},100),true);
    moves.push(game.snapshot().reaction.text);
  }
  assert.equal(new Set(greetings.slice(0,5)).size,5);
  assert.equal(new Set(moves.slice(0,9)).size,9);
  for (const list of [greetings,moves]) {
    for (let i=1;i<list.length;i++) assert.notEqual(list[i],list[i-1]);
  }
});

test("custom and regular bots use the same reaction triggers with character-specific speech", t => {
  t.mock.method(Math, "random", () => .9);
  const regular = createVoice(0);
  const actor = createVoice(0, undefined, custom);
  for (const [sequence,mood] of [
    ["e4","Thinking"], ["e4 d5 exd5","Angry"], ["e4 d6 Bb5+","Shocked"],
    ["e4 e5 Nf3 Nc6 Bc4 Bc5 O-O","Thinking"], ["f3 e5 e4 Qh4+ g3","Happy"],
    ["f3 e5 g4 Qh4#","Sad"], ["e4 Nf6 e5 d5 exd6","Angry"], ["e4 d5 exd5 Qxd5 Nc3","Shocked"],
  ]) {
    const board = new Chess();
    let escaped, move;
    for(const san of sequence.split(" ")) {
      escaped=board.inCheck();
      move=board.move(san);
    }
    const reaction = actor.respond(move,board,escaped);
    assert.equal(expressionFor(reaction),mood);
    assert.equal(reaction.mood,regular.respond(move,board,escaped).mood);
    assert.ok(allowedForestLine("kiri",reaction.text,reaction.position));
  }
  assert.equal(expressionFor(actor.finish("win")), "Victory");
  assert.equal(expressionFor(actor.finish("loss")), "Sad");
  assert.equal(expressionFor(actor.finish("draw")), "Thinking");
});

test("rating increases search and narrows move tolerances while respecting the clock", () => {
  for(const mode of ["rapid","blitz","bullet","untimed"]) {
    for (const [rating, depth] of [[500,16], [999,16], [1000,18], [1299,18], [1300,22],
      [1699,22], [1700,24], [1999,24], [2000,26], [2001,26], [3000,26]]) {
      assert.equal(searchPlan(rating, mode).depth, depth);
    }
    const low = searchPlan(500,mode), high = searchPlan(3000,mode);
    assert.ok(high.time > low.time && low.time > 100);
    assert.ok(high.count < low.count);
    assert.ok(searchPlan(3000,mode,2400).time <=100);
  }
  const choices = [{lan:"e2e4",cp:30},{lan:"d2d4",cp:-80}];
  const fen = new Chess().fen();
  assert.equal(chooseMove(fen, choices, settings,.95),"d2d4");
  assert.equal(chooseMove(fen, choices, { ...settings, rating:3000, risk:100 },.999),"e2e4");
  assert.equal(chooseMove(fen, [{lan:"e2e4",mate:-1},choices[1]],settings,0),"d2d4");
  assert.equal(chooseMove(fen, [choices[0],{lan:"d2d4",mate:2}],settings,0),"d2d4");
});

test("each style slider changes a choice between equally rated legal moves", () => {
  function prefer(trait, history, first, second) {
    const board = new Chess();
    history.forEach(move=>board.move(move));
    const choices = [first,second].map(lan=>({ lan, cp:0 }));
    const pick = level => chooseMove(board.fen(),choices,{...settings,[trait]:level},.5);
    assert.equal(pick(100),first,trait);
    assert.equal(pick(0),second,trait);
  }
  prefer("aggression",["e4","e5","Bc4","Nc6"],"c4f7","g1f3");
  prefer("risk",["e4","e5","Bc4","Nc6"],"c4f7","g1f3");
  prefer("defense",["e4","e5","Nf3","Nc6","Bc4","Nf6"],"e1g1","a2a3");
  prefer("trades",["e4","e5","Nf3","Nc6","Bb5","a6"],"b5c6","b5a4");
  assert.equal(openingMove("Flank",[]),"c2c4");
  assert.equal(openingMove("Flank",["e2e4"]),"c7c5");
  assert.equal(openingMove("Flank",["e2e4","c7c5"]),undefined);
});

test("the worker uses profile depth and the strongest complete scored iteration", t => {
  const sent = [];
  const worker = {postMessage(message){sent.push(message)},terminate(){}};
  let callback;
  global.Worker = class { constructor(){return worker} };
  global.window = {setTimeout(fn){callback=fn;return 1},clearTimeout(){}};
  t.after(()=>{delete global.Worker;delete global.window});
  const engine=opponent({...setup,custom:{...custom,rating:3000}});
  let played;
  engine.reply(new Chess().fen(),[],move=>{played=move},()=>assert.fail("engine failed"));
  assert.ok(sent.includes("go depth 26 movetime 2650"));
  assert.ok(sent.includes("setoption name MultiPV value 3"));
  for (const [i,lan] of ["d2d4","e2e4","b1c3"].entries()) {
    worker.onmessage({data:`info depth 8 multipv ${i+1} score cp ${100-i*100} pv ${lan}`});
  }
  worker.onmessage({data:"info depth 9 multipv 1 score cp 101 pv e2e4"});
  worker.onmessage({data:"bestmove e2e4"});
  callback();
  assert.equal(played,"d2d4");
  engine.dispose();
});

test("a custom match uses the chosen voice and needs the verified bot for game history", () => {
  const game=new LiveGame(setup,0);
  assert.ok(allowedForestLine(forest[custom.avatar].id,game.snapshot().reaction.text));
  game.act({lan:"e2e4",human:false},100);
  game.act("resign",200);
  const {record}=game.snapshot();
  assert.equal(record.customId,custom.id);
  assert.equal(botGame(record),null);
  assert.equal(botGame(record,{...custom,id:"someone else"}),null);
  const saved=botGame(record,custom);
  assert.equal(saved.metadata.white,custom.name);
  assert.equal(saved.metadata.event,"Custom Bot");
  assert.match(saved.title,/Sapphire \(500\)/);
});

function mockStyles(t) {
  const previous = require.extensions[".css"];
  require.extensions[".css"] = mod => { mod.exports = {}; };
  t.after(()=>{ if(previous) require.extensions[".css"]=previous; else delete require.extensions[".css"]; });
}

test("the editor offers five forest characters and previews the new ElevenLabs voices", t => {
  mockStyles(t);
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Editor = require("../src/app/(main)/play/custom/BotEditor.tsx").default;
  const markup = renderToStaticMarkup(createElement(Editor,{bot:settings,format:"rapid",change:()=>{}}));
  assert.match(markup,/Sapphire/);
  for (const { name } of forest) assert.ok(markup.includes(`aria-label="${name}"`));
  assert.equal(markup.split('src="/forest/kiri.svg"').length - 1, 2);
  assert.doesNotMatch(markup,/data-hero|\/reef\/|Buddy/);
  assert.match(markup,/min="500" max="3000"/);
  assert.match(markup,/Depth limit 16/);
  assert.equal(markup.split('type="range"').length-1,5);
  assert.ok(markup.includes(voiceSample(settings.voice)));
  for (const voice of voicePacks) assert.ok(markup.includes(voice.name + " · " + voice.style));
  assert.match(markup,/aria-label="Preview voice"/);
  assert.equal(markup.split('aria-haspopup="menu"').length - 1, 2);
  assert.match(markup,/Opening preference/);
  assert.doesNotMatch(markup,/blunder/i);
});

test("one origin menu switches saved bots by id even when names match", t => {
  mockStyles(t);
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Picker = require("../src/app/(main)/play/custom/BotPicker.tsx").default;
  const library = [custom, { ...custom, id: "abc123", rating: 1750, avatar: 2 }];
  const choose = t.mock.fn();
  let menu;
  function CapturePicker({ selected, open }) {
    menu = Picker({ library, selected, choose });
    const view = menu.type(menu.props);
    const [trigger] = view.props.children;
    if (open && !trigger.props["aria-expanded"]) trigger.props.onClick();
    return view;
  }
  const render = (selected, open = false) => renderToStaticMarkup(React.createElement(CapturePicker, { selected, open }));
  const markup = render(library[1]);
  assert.match(markup, /aria-haspopup="menu" aria-expanded="false"/);
  assert.match(markup, /aria-label="Choose a saved bot, Sapphire, 1750"/);
  assert.ok(markup.includes("/forest/suzu.svg"));
  assert.match(markup, /popover="manual"/);
  assert.doesNotMatch(markup, /menuitemradio|kiri\.svg/);
  const opened = render(library[1], true);
  assert.match(opened, /aria-expanded="true"/);
  assert.equal(opened.split('role="menuitemradio"').length - 1, 2);
  assert.ok(opened.includes("/forest/kiri.svg"));
  menu.props.onSelect(custom.id);
  assert.equal(choose.mock.calls[0].arguments[0], custom);
  assert.match(render(undefined), /Choose a saved bot/);
});

test("custom dialogue shows the selected animated forest portrait for every mood", t => {
  mockStyles(t);
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { playerStorage } = require("../src/app/playerStorage.ts");
  t.mock.method(playerStorage, "getItem", () => null);
  const Reaction = require("../src/app/(main)/play/computer/BotReaction.tsx").default;
  const render = (custom, mood) => renderToStaticMarkup(createElement(Reaction, {
    custom, index: 0, source:loadForestPortraits()[1], turn: 1, reaction: { text: "Your move!", mood },
  }));
  for (const mood of ["ready", "happy", "sly", "angry", "haunted", "startled", "defeated", "victory"]) {
    const markup = render(custom, mood);
    if (mood === "ready") assert.ok(markup.includes("/forest/kiri.svg"));
    else {
      const svg = decodeURIComponent(markup);
      assert.ok(svg.includes("Kiri, the mist runner · " + expressionFor({mood})));
      assert.ok(svg.includes("@keyframes react"));
    }
    assert.match(markup, /Your move!/);
    assert.match(markup, /Mute bot/);
  }
  assert.doesNotMatch(render({ ...custom, voice: -1 }, "ready"), /<audio/);
  assert.match(render(undefined, "ready"), /<img\b[^>]*\/reef\/inkadori\.svg/);
});

test("the custom match shows the selected animal by the board and in the dialogue", async t => {
  mockStyles(t);
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  // The CommonJS test loader needs the board library's ESM exports.
  const path = require.resolve("react-chessboard");
  const previous = require.cache[path];
  require.cache[path] = { loaded: true, exports: await import("react-chessboard") };
  t.after(() => { if (previous) require.cache[path] = previous; else delete require.cache[path]; });
  const Match = require("../src/app/(main)/play/computer/Match.tsx").default;
  const opponent = customOpponent({ ...custom, avatar: 4, voice: -1 });
  const markup = renderToStaticMarkup(createElement(Match, {
    setup: { ...setup, ...opponent, started: 0 }, leave() {}, rematch() {},
  }));
  assert.equal(markup.split('src="/forest/renga.svg"').length - 1, 2);
  assert.match(markup, /renga\.svg.*?<strong[^>]*>Sapphire<\/strong>/s);
  assert.doesNotMatch(markup, /\/reef\/|data:image\/svg\+xml/);
});

test("Save Game shows progress, retry and confirmation inside the button before leaving custom matches", async t => {
  mockStyles(t);
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const GameResult = require("../src/app/(main)/play/computer/GameResult.tsx").default;
  let status, afterRender;
  const useState = React.useState;
  t.mock.method(React, "useState", initial => initial === "unsaved"
    ? [status, value => { status = value; }] : useState(initial));
  t.mock.method(React, "useEffect", run => { afterRender = run; });
  const requests = t.mock.method(require("../src/app/clientRequests.ts"), "apiFetch", async () =>
    Response.json({ success: true, id: "saved" }));
  const timer = t.mock.fn();
  global.window = { setTimeout: timer, matchMedia: () => ({ matches: true }) };
  t.after(() => { delete global.window; });
  for (const isCustom of [false, true]) {
    const game = new LiveGame({ ...setup, custom: isCustom ? custom : undefined }, 0);
    game.act("resign", 100);
    const { result, record } = game.snapshot();
    const leave = t.mock.fn();
    let dialog;
    function CaptureResult() {
      const view = GameResult({ result, record, opponentName: "Sapphire", leave, rematch() {} });
      dialog = React.Children.toArray(view.props.children).find(child => child.type === "dialog");
      return view;
    }
    requests.mock.resetCalls();
    status = "unsaved";
    const render = () => renderToStaticMarkup(React.createElement(CaptureResult));
    const button = () => React.Children.toArray(dialog.props.children).find(child =>
      child.type === "button" && child.props["data-state"] === status);
    const markup = render();
    afterRender();
    assert.match(markup, /Save Game/);
    assert.doesNotMatch(markup, /game review|Saving game/i);
    assert.ok(markup.includes("Back to Custom bots") === isCustom);
    assert.equal(requests.mock.callCount(), 0);
    const saving = button().props.onClick();
    assert.match(render(), /Saving game…/);
    assert.equal(button().props.disabled, true);
    assert.equal(button().props["aria-busy"], true);
    assert.equal(requests.mock.callCount(), 1);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(status, "saving");
    const [finishGlide, duration] = timer.mock.calls[0].arguments;
    assert.equal(duration, 1100);
    finishGlide();
    timer.mock.resetCalls();
    await saving;
    assert.match(render(), /Saved to My Games/);
    assert.equal(button().props.disabled, true);
    afterRender();
    assert.equal(requests.mock.callCount(), 1);
    const [url, init] = requests.mock.calls[0].arguments;
    assert.equal(url, "/api/games");
    assert.deepEqual(JSON.parse(init.body), { botGame: record });
    assert.equal(leave.mock.callCount(), 0);
    assert.equal(timer.mock.callCount(), isCustom ? 1 : 0);
    if (isCustom) {
      const [back, delay] = timer.mock.calls[0].arguments;
      assert.ok(delay > 0);
      back();
      assert.equal(leave.mock.callCount(), 1);
    }
    status = "unsaved";
    render();
    timer.mock.resetCalls();
    global.window.matchMedia = () => ({ matches: false });
    requests.mock.mockImplementationOnce(async () => Response.error());
    await button().props.onClick();
    assert.match(render(), /Retry save/);
    assert.equal(button().props.disabled, false);
    await button().props.onClick();
    assert.equal(status, "saved");
    assert.equal(timer.mock.callCount(), 0);
    global.window.matchMedia = () => ({ matches: true });
  }
});
