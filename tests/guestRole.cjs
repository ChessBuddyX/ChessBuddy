/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
require.extensions[".css"] = mod => { mod.exports = {}; };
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
const { practicePuzzle, playStep } = require("../src/lib/tactics.ts");
const pack = require("../src/app/(main)/puzzles/guestPack.json");

function request(path, method = "GET") {
  return new NextRequest("https://local.test" + path, { method, headers: { cookie: "cb-guest=1" } });
}

test("guest opt-in only opens the public chess screens", async () => {
  const first = await proxy(new NextRequest("https://local.test/analysis"));
  assert.equal(first.status, 307);
  for (const path of ["/", "/analysis", "/dashboard", "/games", "/games/id/review", "/play/local",
    "/play/computer", "/puzzles?tab=practice", "/learn?lesson=coordinates", "/openings/sicilian-defense", "/settings"]) {
    assert.equal((await proxy(request(path))).headers.get("x-middleware-next"), "1", path);
  }
  for (const path of ["/dev", "/dev/users", "/unknown"]) assert.equal((await proxy(request(path))).status, 404);
  for (const path of ["/test", "/test/village", "/testing"]) assert.equal((await proxy(request(path))).status, 307);
});

test("custom bots require sign-in, including direct links and Guest simulations", async () => {
  for (const path of ["/play/custom"]) {
    const response = await proxy(request(path));
    assert.equal(response.status, 307);
    const redirect = new URL(response.headers.get("location"));
    assert.equal(redirect.pathname, "/login");
    assert.equal(redirect.searchParams.get("next"), path);
    const preview = new NextRequest("https://local.test" + path, { headers: { cookie: "cb-guest=1; token=owner" } });
    assert.equal((await proxy(preview)).headers.get("location"), "https://local.test/play");
  }
});

test("the Play menu offers guests standard bots and shows both choices without a role badge for players", async t => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  let jar = request("/play").cookies;
  t.mock.method(require("next/headers"), "cookies", async () => jar);
  const Play = require("../src/app/(main)/play/page.tsx").default;
  const render = async () => renderToStaticMarkup(createElement("main", null, await Play()));
  const menu = await render();
  assert.match(menu, /href="\/play\/local"/);
  assert.match(menu, /href="\/play\/computer"/);
  assert.doesNotMatch(menu, /\/play\/custom/);
  jar = new NextRequest("https://local.test/play").cookies;
  const signedIn = await render();
  assert.match(signedIn, /href="\/play\/computer"/);
  assert.match(signedIn, /href="\/play\/custom"/);
  assert.doesNotMatch(signedIn, /User only|Member only|lucide-crown/i);
});

test("guest sign-in offers password recovery and reset pages stay public", async () => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Form = require("../src/app/components/auth/AuthForm.tsx").default;
  const render = (mode, props = {}) => renderToStaticMarkup(createElement(Form, { mode, ...props }));
  assert.match(render("login"), /Continue as Guest/);
  assert.match(render("login"), /Sign in with Google/);
  assert.match(render("signup"), /Sign up with Google/);
  assert.match(render("login", { onSuccess() {} }), /action="\/api\/auth\/google"/);
  assert.match(render("signup", { google: "verify" }), /action="\/api\/auth\/callback\/google"/);
  assert.match(render("login", { onSuccess() {} }), /href="\/forgot-password"/);
  for (const mode of ["forgot", "reset"]) {
    const path = "/" + mode + "-password";
    for (const cookie of ["", "cb-guest=1", "token=expired"]) {
      const response = await proxy(new NextRequest("https://local.test" + path, { headers: { cookie } }));
      assert.equal(response.headers.get("x-middleware-next"), "1");
    }
    const page = render(mode);
    assert.match(page, mode === "forgot" ? /Send reset code/ : /Save new password/);
    assert.match(page, /id="email"/);
    if (mode === "forgot") {
      assert.match(page, /href="\/signup"/);
      assert.doesNotMatch(page, /id="password"/);
    } else {
      assert.match(page, /autoComplete="one-time-code"/i);
      assert.match(page, /id="confirmPassword"/);
    }
    assert.doesNotMatch(page, /Continue as Guest|with Google/);
    assert.equal(authDestination(path), "/");
  }
});

test("Forgot password asks for a reset code, then submits the code with the same email", async t => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Form = require("../src/app/components/auth/AuthForm.tsx").default;
  const requests = [];
  t.mock.method(require("../src/app/clientRequests.ts"), "apiFetch", async (url, init) => {
    requests.push([url, JSON.parse(init.body)]);
    return Response.json({ success: true });
  });
  // Keep the form's state between event handlers without running a browser.
  const state = [];
  let index;
  t.mock.method(React, "useState", initial => {
    const slot = index++;
    if (!(slot in state)) state[slot] = initial;
    return [state[slot], next => { state[slot] = typeof next === "function" ? next(state[slot]) : next; }];
  });
  let startCountdown;
  t.mock.method(React, "useEffect", effect => { startCountdown = effect; });
  function render() {
    index = 0;
    return Form({ mode: "forgot" });
  }
  function controls(node) {
    if (!React.isValidElement(node)) return [];
    return [node, ...React.Children.toArray(node.props.children).flatMap(controls)];
  }
  const fill = (id, value) => controls(render()).find(el => el.props.id === id).props.onChange({ target: { value } });
  const submit = () => controls(render()).find(el => el.type === "form").props.onSubmit({ preventDefault() {} });
  const email = "player@example.test", password = "replacement123";
  fill("email", email);
  await submit();
  assert.deepEqual(requests, [["/api/auth/forgot-password", { email }]]);
  const next = renderToStaticMarkup(render());
  assert.match(next, /If player@example.test is registered/);
  assert.match(next, /Change email/);
  assert.match(next, /Resend in 60s/);
  // Simulate returning from the mail app after the browser suspended timers.
  render();
  let now = Date.now();
  const clock = t.mock.method(Date, "now", () => now);
  global.window = { setInterval() {}, clearInterval() {} };
  global.document = new EventTarget();
  try {
    const stop = startCountdown();
    now += 61000;
    document.dispatchEvent(new Event("visibilitychange"));
    stop();
  } finally {
    clock.mock.restore();
    delete global.window;
    delete global.document;
  }
  assert.match(renderToStaticMarkup(render()), /Resend code/);
  fill("password", password);
  fill("confirmPassword", password);
  await submit();
  assert.match(renderToStaticMarkup(render()), /Enter the six-digit email code/);
  assert.equal(requests.length, 1);
  fill("otp", "123456");
  await submit();
  assert.deepEqual(requests[1], ["/api/auth/reset-password", { email, otp: "123456", password, confirmPassword: password }]);
  assert.match(renderToStaticMarkup(render()), /Password updated/);
});

test("the mobile Puzzles header has home and navigation without an Account shortcut", t => {
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const navigation = require.resolve("next/navigation");
  const previous = require.cache[navigation];
  require.cache[navigation] = { loaded: true, exports: {
    usePathname: () => "/puzzles", useSearchParams: () => new URLSearchParams("tab=rush"),
  } };
  t.after(() => {
    if (previous) require.cache[navigation] = previous;
    else delete require.cache[navigation];
  });
  const Sidebar = require("../src/app/components/layout/AppSidebar.tsx").default;
  const provider = require("../src/app/components/guest/GuestProvider.tsx");
  for (const guest of [true, false]) {
    const scope = t.mock.method(provider, "useGuest", () => ({ guest }));
    const header = renderToStaticMarkup(createElement(Sidebar)).match(/<header\b.*?<\/header>/s)[0];
    assert.match(header, /ChessBuddy home/);
    assert.match(header, /Open navigation menu/);
    assert.doesNotMatch(header, /Account|lucide-user-round|section=profile/);
    scope.mock.restore();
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
  const bots = require("../src/app/api/custom-bots/route.ts");
  for (const method of ["GET", "POST"]) {
    assert.equal((await bots[method](request("/api/custom-bots", method))).status, 401);
  }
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
