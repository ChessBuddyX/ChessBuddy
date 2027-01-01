import assert from "node:assert/strict";
import { test, beforeEach, afterEach } from "node:test";
import { apiFetch, createApiClient, onClientRequest, resetClientRequests, shareRequest } from "../src/app/clientRequests.ts";
import { duplicateNavigation, installButtonGuard, navigationStarted } from "../src/app/buttonGuard.ts";

let removeGuard;
beforeEach(() => { globalThis.window = new EventTarget(); });
afterEach(() => {
  removeGuard?.();
  removeGuard = undefined;
  resetClientRequests();
  delete globalThis.window;
});

test("repeated fetch submissions share the entire body, then allow another submission", async t => {
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  const send = t.mock.method(globalThis, "fetch", async () => new Response(stream.readable, {
    status: 429, headers: { "Content-Type": "application/json" },
  }));
  const submit = () => apiFetch("/api/coach", { method: "POST", body: '{"question":"why?"}' });
  const first = submit();
  await new Promise(setImmediate);
  const second = submit();
  assert.equal(send.mock.callCount(), 1);
  await writer.write(new TextEncoder().encode('{"message":"wait"}'));
  await writer.close();
  for (const response of await Promise.all([first, second])) {
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("content-type"), "application/json");
    assert.deepEqual(await response.json(), { message: "wait" });
  }
  send.mock.mockImplementation(async () => Response.json({ success: true }));
  assert.ok((await submit()).ok);
  assert.equal(send.mock.callCount(), 2);
});

test("different questions stay separate and audio replays have independently readable bodies", async t => {
  const send = t.mock.method(globalThis, "fetch", async (url, init) =>
    new Response(init.body, { headers: { "Content-Type": "audio/mpeg" } }));
  const play = text => apiFetch("/api/games/voice", { method: "POST", body: JSON.stringify({ text }) });
  const clips = await Promise.all([play("A"), play("B"), play("A")]);
  assert.equal(send.mock.callCount(), 2);
  const bodies = await Promise.all(clips.map(response => response.blob()));
  assert.ok(bodies.every(body => body.type === "audio/mpeg"));
  assert.deepEqual(await Promise.all(bodies.map(body => body.text())), ['{"text":"A"}', '{"text":"B"}', '{"text":"A"}']);
});

test("Axios shares identical reads and writes but preserves distinct games, moves and queries", async t => {
  const send = t.mock.fn(async () => ({ data: { ok: true } }));
  const api = createApiClient({ get: send, post: send, patch: send, delete: send });
  const batch = () => [
    api.get("/api/puzzles/next", { params: { level: 1 } }),
    api.get("/api/puzzles/next", { params: { level: 2 } }),
    api.post("/api/games", { title: "New game" }),
    api.patch("/api/games/1", { move: "e4" }),
    api.patch("/api/games/1", { move: "d4" }),
    api.delete("/api/games/1"),
    api.delete("/api/games/2"),
  ];
  const responses = await Promise.all([...batch(), ...batch(), ...batch()]);
  assert.equal(send.mock.callCount(), 7);
  assert.ok(responses.every(item => item.data.ok));
  await Promise.all(batch());
  assert.equal(send.mock.callCount(), 14);
});

test("a failed request is released for retry and never shared across account changes", async t => {
  const send = t.mock.method(globalThis, "fetch", async () => { throw Error("offline"); });
  const failures = await Promise.allSettled([apiFetch("/api/games"), apiFetch("/api/games")]);
  assert.ok(failures.every(item => item.reason.message === "offline"));
  assert.equal(send.mock.callCount(), 1);
  const old = Promise.withResolvers();
  const current = Promise.withResolvers();
  const queue = [old, current];
  send.mock.mockImplementation(() => queue.shift().promise);
  const earlier = apiFetch("/api/games");
  resetClientRequests();
  const later = apiFetch("/api/games");
  old.resolve(Response.json("old"));
  assert.equal(await (await earlier).json(), "old");
  const repeated = apiFetch("/api/games");
  current.resolve(Response.json("new"));
  for (const response of await Promise.all([later, repeated])) assert.equal(await response.json(), "new");
  assert.equal(send.mock.callCount(), 3);
});

test("aborting one consumer leaves the others running, including a same-turn remount", async t => {
  const load = Promise.withResolvers();
  const start = t.mock.fn(() => load.promise);
  const one = new AbortController();
  const two = new AbortController();
  const first = shareRequest(["report"], start, one.signal);
  one.abort();
  const second = shareRequest(["report"], start, two.signal);
  await assert.rejects(first, { name: "AbortError" });
  assert.equal(start.mock.callCount(), 1);
  const signal = start.mock.calls[0].arguments[0];
  assert.equal(signal.aborted, false);
  const third = shareRequest(["report"], start);
  two.abort();
  await assert.rejects(second, { name: "AbortError" });
  assert.equal(signal.aborted, false);
  load.resolve(42);
  assert.equal(await third, 42);
});

test("the last cancelled subscriber aborts the transport and frees the request", async t => {
  const start = t.mock.fn(signal => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  }));
  const controller = new AbortController();
  const request = shareRequest(["report"], start, controller.signal);
  controller.abort();
  await assert.rejects(request, { name: "AbortError" });
  assert.ok(start.mock.calls[0].arguments[0].aborted);
  await assert.rejects(shareRequest(["report"], start, controller.signal), { name: "AbortError" });
  assert.equal(start.mock.callCount(), 1);
  assert.equal(await shareRequest(["report"], async () => "retry"), "retry");
});

function controls(t) {
  class Target {
    constructor(parent) { this.parent = parent; }
    hasAttribute(name) { return name === "data-allow-repeat" && !!this.allowRepeat; }
    getAttribute(name) { return name === "action" ? this.action : null; }
    closest(selector) {
      assert.match(selector, /button/);
      assert.match(selector, /input\[type="submit"\]/);
      return this.parent ?? this;
    }
  }
  globalThis.Element = Target;
  globalThis.MouseEvent = class extends Event { button = 0; };
  t.after(() => { delete globalThis.Element; delete globalThis.MouseEvent; });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const remove = removeGuard = installButtonGuard(onClientRequest);
  function dispatch(target, type = "click") {
    const event = new MouseEvent(type, { cancelable: true });
    Object.defineProperty(event, "target", { value: target });
    // Node's flat EventTarget resets eventPhase after its first listener.
    // In a browser the control's handler still runs in the same dispatch.
    let dispatching = true;
    Object.defineProperty(event, "eventPhase", { get: () => dispatching ? Event.AT_TARGET : Event.NONE });
    try { return window.dispatchEvent(event); }
    finally { dispatching = false; }
  }
  return { Target, dispatch, remove, advance: ms => { now += ms; } };
}

test("rapid clicks on a button or its icon and repeated form submits are stopped before handlers", t => {
  const { Target, dispatch, remove, advance } = controls(t);
  const click = t.mock.fn();
  window.addEventListener("click", click);
  const button = new Target();
  const form = new Target();
  const link = new Target();
  link.tagName = "A";
  const modified = new MouseEvent("click", { cancelable: true });
  Object.defineProperty(modified, "target", { value: link });
  modified.ctrlKey = true;
  assert.ok(dispatch(button));
  assert.equal(dispatch(new Target(button)), false);
  assert.equal(click.mock.callCount(), 1);
  assert.ok(dispatch(link));
  assert.ok(window.dispatchEvent(modified));
  assert.equal(dispatch(link), false);
  const daily = Object.assign(new Target(), { tagName: "A", allowRepeat: true });
  const practice = Object.assign(new Target(), { tagName: "A", allowRepeat: true });
  assert.ok(dispatch(daily));
  assert.ok(dispatch(practice));
  assert.ok(dispatch(new Target(daily)));
  assert.ok(dispatch(new Target()));
  assert.ok(dispatch(form, "submit"));
  assert.equal(dispatch(form, "submit"), false);
  advance(500);
  assert.ok(dispatch(button));
  assert.ok(dispatch(form, "submit"));
  remove();
  assert.ok(dispatch(button));
});

test("four clicks start one action even past the cooldown, then a new click can retry", async t => {
  const { Target, dispatch, advance } = controls(t);
  const button = new Target(), icon = new Target(button), other = new Target();
  const response = Promise.withResolvers();
  const send = t.mock.method(globalThis, "fetch", () => response.promise);
  const actions = [];
  window.addEventListener("click", event => {
    if (event.target === other) return;
    actions.push(apiFetch("/api/games", { method: "POST", body: JSON.stringify({ id: actions.length }) }));
  });
  for (const target of [button, icon, button, icon]) {
    dispatch(target);
    advance(500);
  }
  assert.equal(actions.length, 1);
  assert.equal(send.mock.callCount(), 1);
  assert.ok(dispatch(other));
  response.reject(new Error("offline"));
  await assert.rejects(actions[0], /offline/);
  send.mock.mockImplementation(async () => Response.json({ ok: true }));
  assert.ok(dispatch(button));
  assert.ok((await actions[1]).ok);
  assert.equal(send.mock.callCount(), 2);
});

test("a form stays busy through concurrent requests and unlocks after the last one settles", async t => {
  const { Target, dispatch, advance } = controls(t);
  const form = new Target();
  const first = Promise.withResolvers(), last = Promise.withResolvers();
  const api = createApiClient({ post: () => first.promise, get: () => last.promise });
  const work = [];
  window.addEventListener("submit", event => {
    event.preventDefault();
    work.push(api.post("/api/games", { title: "A" }), api.get("/api/dashboard"));
  });
  dispatch(form, "submit");
  advance(1000);
  first.resolve({});
  await work[0];
  dispatch(form, "submit");
  assert.equal(work.length, 2);
  last.resolve({});
  await work[1];
  advance(500);
  dispatch(form, "submit");
  assert.equal(work.length, 4);
  await Promise.all(work);
});

test("native Google sign-in submits once until the browser returns to the form", t => {
  const { Target, dispatch, advance } = controls(t);
  const form = Object.assign(new Target(), { action: "/api/auth/google" });
  assert.ok(dispatch(form, "submit"));
  for (let i = 0; i < 3; i++) {
    advance(500);
    assert.equal(dispatch(form, "submit"), false);
  }
  advance(500);
  window.dispatchEvent(new Event("pageshow"));
  assert.ok(dispatch(form, "submit"));
});

test("links and imperative navigation share the pending destination until commit, cancel or retry", t => {
  const { Target, dispatch, advance } = controls(t);
  window.location = new URL("https://chess.test/dashboard");
  const link = (href, props) => Object.assign(new Target(), { tagName: "A", href, ...props });
  const routes = [];
  window.addEventListener("click", event => {
    if (event.defaultPrevented || event.target.target) return;
    routes.push(event.target.href);
    navigationStarted(event.target.href, "push");
  });
  assert.equal(dispatch(link("/dashboard")), false);
  const play = link("/play");
  for (const target of [play, play, link("/play"), link("https://chess.test/play")]) {
    dispatch(target);
    advance(550);
  }
  assert.deepEqual(routes, ["/play"]);
  assert.ok(duplicateNavigation("/play"));
  assert.ok(dispatch(link("/play", { target: "_blank" })));
  window.location = new URL("https://chess.test/play");
  assert.equal(dispatch(link("/play")), false);
  assert.ok(dispatch(link("/play/computer")));
  assert.ok(dispatch(link("/games")));
  assert.ok(!duplicateNavigation("/play/computer"));
  window.dispatchEvent(new Event("popstate"));
  assert.ok(!duplicateNavigation("/games"));
  navigationStarted("/games", "replace");
  advance(15_001);
  assert.ok(!duplicateNavigation("/games"));
  assert.ok(!duplicateNavigation("/play#rules"));
  assert.ok(!duplicateNavigation("https://elsewhere.test/play"));
});
