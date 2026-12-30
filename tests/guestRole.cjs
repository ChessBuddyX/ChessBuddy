/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { Chess } = require("chess.js");
const { NextRequest, NextResponse } = require("next/server");
const { proxy } = require("../src/proxy.ts");
const { authDestination } = require("../src/lib/guest.ts");
const { setAuthCookie, clearAuthCookie } = require("../src/backend/lib/auth/authCookie.ts");
const { withAuth } = require("../src/backend/lib/auth/withAuth.ts");
const { variationGroups, guestOpening } = require("../src/lib/guestOpenings.ts");
const { getOpeningsCatalog, getOpeningBySlug } = require("../src/backend/lib/openings/openingCatalog.ts");
const { practicePuzzle, playStep } = require("../src/app/(main)/puzzles/guestPuzzle.ts");
const pack = require("../src/app/(main)/puzzles/guestPack.json");

function request(path, method = "GET") {
  return new NextRequest("https://local.test" + path, { method, headers: { cookie: "cb-guest=1" } });
}

test("guest opt-in only opens the public chess screens", async () => {
  const first = await proxy(new NextRequest("https://local.test/analysis"));
  assert.equal(first.status, 307);
  for (const path of ["/", "/analysis", "/dashboard", "/games", "/games/id/review", "/play/local",
    "/play/computer", "/puzzles?tab=practice", "/openings/sicilian-defense", "/settings"]) {
    assert.equal((await proxy(request(path))).headers.get("x-middleware-next"), "1", path);
  }
  for (const path of ["/dev", "/dev/users", "/unknown"]) assert.equal((await proxy(request(path))).status, 404);
  for (const path of ["/test", "/test/village", "/testing"]) assert.equal((await proxy(request(path))).status, 307);
});

test("guest sign-in offers password recovery and reset pages stay public", async () => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Form = require("../src/app/components/auth/AuthForm.tsx").default;
  const render = (mode, props = {}) => renderToStaticMarkup(createElement(Form, { mode, ...props }));
  assert.match(render("login"), /Continue as Guest/);
  assert.match(render("login", { onSuccess() {} }), /href="\/forgot-password"/);
  for (const mode of ["forgot", "reset"]) {
    const path = "/" + mode + "-password";
    for (const cookie of ["", "cb-guest=1", "token=expired"]) {
      const response = await proxy(new NextRequest("https://local.test" + path, { headers: { cookie } }));
      assert.equal(response.headers.get("x-middleware-next"), "1");
    }
    const page = render(mode);
    assert.match(page, mode === "forgot" ? /Send reset link/ : /Save new password/);
    assert.doesNotMatch(page, /Continue as Guest/);
    assert.equal(authDestination(path), "/");
  }
});

test("sign-in clears the guest scope and only accepts internal return paths", () => {
  for (const response of [setAuthCookie(new NextResponse(), "sample"), clearAuthCookie(new NextResponse())]) {
    assert.equal(response.cookies.get("cb-guest").value, "");
  }
  for (const path of ["https://elsewhere.invalid", "//elsewhere.invalid", "/..//elsewhere.invalid", "/login", "/signup"]) {
    assert.equal(authDestination(path), "/");
  }
  assert.equal(authDestination("/analysis?tab=coach"), "/analysis?tab=coach");
});

test("a guest never reaches a player handler or its settings lookup", async t => {
  t.mock.method(require("next/server"), "connection", async () => {});
  const identity = t.mock.method(require("../src/backend/lib/auth/getAuthUser.ts"), "getAuthUser", async () => ({userId:"owner"}));
  const handler = t.mock.fn(async () => new NextResponse("unexpected"));
  for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
    for (const scope of ["preferences", "player"]) {
      const response = await withAuth(handler, scope)(request("/api/games", method));
      assert.equal(response.status, 401);
    }
  }
  assert.equal(handler.mock.callCount(), 0);
  assert.equal(identity.mock.callCount(), 0);
});

test("guest preferences never read or modify account storage and reset on reload", t => {
  const modulePath = require.resolve("../src/app/playerStorage.ts");
  global.document = { cookie: "cb-guest=1" };
  t.after(() => { delete global.document; delete require.cache[modulePath]; });
  function reload() {
    delete require.cache[modulePath];
    return require(modulePath).playerStorage;
  }
  const storage = reload();
  assert.equal(storage.getItem("board"), null);
  storage.setItem("board", "violet");
  assert.equal(storage.getItem("board"), "violet");
  assert.equal(reload().getItem("board"), null);
});

test("the pack contains 16 unique, fully solvable positions across eight themes", () => {
  assert.equal(new Set(pack.map(row => row.id)).size, 16);
  assert.equal(new Set(pack.map(row => row.theme)).size, 8);
  for (const row of pack) {
    const puzzle = practicePuzzle(row);
    let state = { fen: puzzle.fen, step: 0 };
    while (state.step < puzzle.solution.length) {
      state = playStep(puzzle, state.fen, state.step, puzzle.solution[state.step]);
      assert.ok(state, row.id);
    }
    assert.equal(state.step, puzzle.solution.length);
  }
  const first = practicePuzzle(pack[0]);
  const wrong = new Chess(first.fen).moves({verbose:true}).find(m => m.lan !== first.solution[0] && !m.san.endsWith("#"));
  assert.equal(playStep(first, first.fen, 0, wrong.lan), null);
});

test("opening titles survive masking, including after filters, with no changes to the account catalog", () => {
  for (const { slug } of getOpeningsCatalog()) {
    const opening = getOpeningBySlug(slug);
    const original = opening.lines;
    const groups = variationGroups(original);
    const main = original.filter(line => line.variationTag === "Main Line");
    const second = original.filter(line => line.variationTag === groups[1]?.tag).slice(0, 2);
    const ids = new Set([...(main.length ? main : [original[0]]), ...second].map(line => line.id));
    const preview = guestOpening(opening);
    assert.equal(preview.lines.length, original.length);
    preview.lines.forEach((line, i) => {
      assert.equal(line.name, original[i].name);
      assert.equal(!line.locked, ids.has(line.id), slug);
      assert.equal(line.pgn, line.locked ? "" : original[i].pgn);
      assert.ok(original[i].pgn);
    });
  }
});
