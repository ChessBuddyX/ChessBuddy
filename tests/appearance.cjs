/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { runInNewContext } = require("node:vm");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { themeBootstrap } = require("../src/app/themeBootstrap.ts");
const { defaultTheme, themeKey, boardKey, themes } = require("../src/app/themes.ts");
const { playerStorage } = require("../src/app/playerStorage.ts");
const { loadRewardProgress, ThemeSession, useTheme } = require("../src/app/useTheme.ts");
const { defaults, parsePreferences } = require("../src/app/components/chess/BoardSettings.tsx");

function firstPaint(storage, cookie = "", pathname = "/dashboard") {
  const dataset = { theme: defaultTheme.name };
  const style = new Map();
  runInNewContext(themeBootstrap, {
    document: { cookie, documentElement: { dataset, style: { setProperty: (k, v) => style.set(k, v) } } },
    location: { pathname },
    localStorage: { getItem: key => storage[key] ?? null },
  });
  return { ...dataset, light: style.get("--initial-board-light"), dark: style.get("--initial-board-dark") };
}

test("Royal Gold is the fallback and every saved standard palette is available before hydration", () => {
  for (const raw of [null, "invalid", "{}", '{"name":"Eternal Crown"}']) {
    assert.equal(firstPaint({ [themeKey]: raw }).theme, "Royal Gold");
  }
  for (const { name, board } of themes) {
    const result = firstPaint({ [themeKey]: JSON.stringify({ name }) });
    assert.equal(result.theme, name);
    assert.deepEqual([result.light, result.dark], board);
    assert.equal(result.customBoard, undefined);
  }
});

test("prepaint respects simulation scope and only holds the appearance awaiting verification", () => {
  const storage = {
    [themeKey]: JSON.stringify({ name: "Matcha", chapter: "I" }),
    ["simulation.demo." + themeKey]: JSON.stringify({ name: "Midnight", pieces: "Medallion" }),
  };
  const result = firstPaint(storage, "test=a; cb-simulation=demo");
  assert.equal(result.theme, "Midnight");
  assert.equal(result.customBoard, "");
  assert.equal(firstPaint(storage).theme, "pending");
  assert.equal(firstPaint(storage).customBoard, "");
  assert.equal(firstPaint(storage, "", "/login").theme, "Matcha");
  storage[themeKey] = JSON.stringify({ name: "Matcha", chapter: "I", board: null, pieces: null });
  assert.equal(firstPaint(storage).customBoard, undefined);
  storage[themeKey] = JSON.stringify({ name: "Matcha", board: "I" });
  assert.equal(firstPaint(storage).theme, "Matcha");
  assert.equal(firstPaint(storage).customBoard, "");
});

test("workspace restores valid legacy preferences and ignores malformed storage", () => {
  const old = { palette: "Sage", width: 410, symbols: true, coordinates: false, dock: false, left: true, motion: false };
  const raw = JSON.stringify(old);
  assert.equal(firstPaint({ [boardKey]: raw }).customBoard, "");
  assert.deepEqual(parsePreferences(raw), { ...defaults, ...old });
  for (const invalid of ["{", "null", JSON.stringify({ ...old, palette: "constructor" }), JSON.stringify({ ...old, width: 900 })]) {
    assert.equal(parsePreferences(invalid), null);
  }
});

test("chapter choices wait for access, survive refresh, and disappear on revocation", async t => {
  let mount;
  t.mock.method(React, "useLayoutEffect", effect => { mount = effect; });
  renderToStaticMarkup(React.createElement(ThemeSession));
  t.mock.method(React, "useSyncExternalStore", (_, get) => get());
  let saved = JSON.stringify({ name: "Matcha", chapter: "I" });
  t.mock.method(playerStorage, "getItem", () => saved);
  t.mock.method(playerStorage, "setItem", (_, value) => { saved = value; });
  const fetch = t.mock.method(global, "fetch", async () => Response.json({ completedLevels: 26 }));
  global.document = { documentElement: { dataset: {} } };
  global.window = new EventTarget();
  const cleanup = mount();
  t.after(() => {
    cleanup();
    delete global.window;
    delete global.document;
  });

  const root = document.documentElement.dataset;
  assert.equal(root.theme, "pending");
  assert.equal(useTheme().boardState, "pending");
  assert.equal(useTheme().pieceTheme, undefined);
  await loadRewardProgress();
  window.dispatchEvent(new Event("focus"));
  window.dispatchEvent(new Event("focus"));
  await loadRewardProgress("reuse");
  assert.equal(fetch.mock.callCount(), 1, "focus and the buddy picker reuse the initial theme verification");
  assert.equal(root.theme, "Hearthwood");
  assert.equal(useTheme().boardState, undefined);
  assert.equal(useTheme().pieceTheme.chapter, "I");

  assert.equal(useTheme().adaptiveTint, false);
  useTheme().setAdaptiveTint(true);
  assert.equal(useTheme().adaptiveTint, true);
  assert.equal(JSON.parse(saved).adaptiveTint, true);
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 500 }));
  window.dispatchEvent(Object.assign(new Event("storage"), { key: themeKey }));
  assert.equal(root.theme, "Hearthwood");
  assert.equal(useTheme().boardTheme.chapter, "I");
  assert.equal(useTheme().adaptiveTint, true);
  await assert.rejects(loadRewardProgress());
  assert.equal(root.theme, "Hearthwood");

  fetch.mock.mockImplementationOnce(async () => Response.json({
    completedLevels: 26, preferences: { overrides: { "board-I": "Lock" } },
  }));
  await loadRewardProgress();
  assert.equal(useTheme().boardTheme, undefined);
  assert.equal(useTheme().pieceTheme.chapter, "I");
  assert.equal(root.theme, "Hearthwood");

  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 401 }));
  await assert.rejects(loadRewardProgress());
  assert.equal(root.theme, "Matcha");
  assert.equal(useTheme().pieceTheme, undefined);

  const { imageBoards } = require("../src/app/themes.ts");
  const { sets } = require("../src/app/components/chess/PieceArt.tsx");
  const maple = imageBoards.find(item => item.name === "Maple");
  const glass = sets.find(item => item.name === "Staunton Glass");
  useTheme().setBoardTheme(maple);
  useTheme().setPieceTheme(glass);
  assert.equal(JSON.parse(saved).board, "Maple");
  assert.equal(JSON.parse(saved).pieces, "Staunton Glass");
  window.dispatchEvent(Object.assign(new Event("storage"), { key: themeKey }));
  assert.equal(useTheme().boardTheme, maple);
  assert.equal(useTheme().pieceTheme, glass);
  assert.equal(useTheme().boardState, undefined);
  await loadRewardProgress();
});

test("image boards and all twelve pieces of each image set resolve to local assets", () => {
  const { existsSync } = require("node:fs");
  const { join } = require("node:path");
  const { imageBoards } = require("../src/app/themes.ts");
  const { sets } = require("../src/app/components/chess/PieceArt.tsx");
  const { piecesFor } = require("../src/app/components/chess/ChapterPieces.tsx");
  const check = path => assert.ok(existsSync(join(__dirname, "../public", path)), path);
  assert.equal(imageBoards.length, 14);
  for (const board of imageBoards) check(board.surface.backgroundImage.split('"')[1]);
  for (const name of ["Staunton Wood", "Staunton Glass", "Staunton Metal", "Fantasy", "Spatial", "Celtic"]) {
    const army = piecesFor(sets.find(item => item.name === name));
    for (const side of "wb") for (const kind of "KQRBNP") {
      const code = side + kind;
      const svg = renderToStaticMarkup(React.createElement(army[code]));
      const path = svg.match(/href="([^"]+)"/)[1];
      assert.ok(path.includes("/" + code + "."), path);
      check(path);
    }
  }
});

test("Porcelain uses the lighter square for white and keeps each SVG reference local", t => {
  const { useAdaptivePieces } = require("../src/app/components/chess/AdaptivePieces.tsx");
  const theme = require("../src/app/useTheme.ts");
  const media = require("../src/app/hooks/useMediaQuery.ts");
  const { piecesFor } = require("../src/app/components/chess/ChapterPieces.tsx");
  const { chapterThemes } = require("../src/app/themes.ts");
  const army = piecesFor(chapterThemes[0]);
  let enabled = true;
  let reduced = false;
  t.mock.method(theme, "useTheme", () => ({ adaptiveTint: enabled, boardColors: ["#123456", "#fedcba"] }));
  t.mock.method(media, "useMediaQuery", () => reduced);
  function Sample() {
    const pieces = useAdaptivePieces(army);
    return React.createElement("div", null, ...["wP", "wP", "bP"].map(code => React.createElement(pieces[code])));
  }
  const render = () => renderToStaticMarkup(React.createElement(Sample));
  const html = render();
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(html.match(/<animateTransform/g).length, 3);
  assert.match(html, /--finish-strength:50%/);
  assert.match(html, /#fedcba 8%.*#123456 65%/);
  reduced = true;
  assert.doesNotMatch(render(), /animateTransform/);
  assert.match(render(), /radialGradient/);
  enabled = false;
  assert.doesNotMatch(render(), /radialGradient/);
});
test("Woodblock tiles point inward and engravings stay upright from either side", () => {
  const { sets } = require("../src/app/components/chess/PieceArt.tsx");
  const { piecesFor } = require("../src/app/components/chess/ChapterPieces.tsx");
  const wood = sets.find(set => set.name === "Woodblock");
  for (const side of ["w", "b"]) {
    for (const kind of "KQRBNP") {
      const render = orientation => renderToStaticMarkup(
        React.createElement(piecesFor(wood, orientation)[side + kind])
      );
      const rotation = ' transform="rotate(180 50 50)"';
      const white = render("white");
      const black = render("black");
      assert.equal(white.includes(rotation), side === "b");
      assert.equal(black.includes(rotation), side === "w");
      assert.equal(white.replace(rotation, ""), black.replace(rotation, ""));
      assert.match(black, /<\/g><path /);
    }
  }
});
