/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const requests = require("../src/app/accountRequests.ts");
const navigation = require.resolve("next/navigation");
require.cache[navigation] = { loaded: true, exports: { usePathname: () => global.window.location.pathname } };
const session = require("../src/app/AccessSession.tsx");
const badges = require("../src/app/components/AchievementNotices.tsx");
const Presence = require("../src/app/components/Presence.tsx").default;
const { heartbeat } = require("../src/lib/userDirectory.ts");
const { usagePeriod } = require("../src/types/access.ts");
const tick = () => new Promise(resolve => setImmediate(resolve));

function browser(t, path) {
  const previous = global.window;
  const win = Object.assign(new EventTarget(), { location: { pathname: path }, setTimeout, clearTimeout });
  global.window = win;
  requests.resetAccountRequests();
  t.after(() => {
    requests.resetAccountRequests();
    if (previous) global.window = previous;
    else delete global.window;
  });
  const calls = [];
  const access = { username: "alice", timeZone: "UTC", period: usagePeriod(new Date(), "UTC"), limited: false };
  const achievements = { levels: [1], bots: {} };
  const data = { access, achievements, username: "alice", windows: {} };
  t.mock.method(global, "fetch", async (url, init) => {
    calls.push((init.method ?? "GET") + " " + url);
    if (url === "/api/dashboard") {
      assert.ok(init.headers["X-Time-Zone"]);
      return Response.json(data);
    }
    if (url === "/api/access") return Response.json(access);
    if (url === "/api/achievements") return Response.json(achievements);
    throw Error("Unexpected request");
  });
  return { calls, data, win };
}

test("dashboard, sidebar and access share one request through remounts and focus events", async t => {
  const stops = [];
  t.after(unmount);
  const { calls, data, win } = browser(t, "/dashboard");
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  t.mock.method(React, "useEffect", run => stops.push(run()));
  t.mock.method(React, "useSyncExternalStore", (subscribe, read) => {
    stops.push(subscribe(() => {}));
    return read();
  });
  function mount() {
    session.AccessSession();
    badges.useUnreadAchievementCount();
    badges.useUnreadAchievementCount();
    return requests.loadDashboard();
  }
  function unmount() { while (stops.length) stops.pop()?.(); }
  const first = mount();
  unmount();
  const second = mount();
  win.dispatchEvent(new Event("focus"));
  assert.equal(first, second);
  assert.deepEqual(await second, data);
  await tick();
  assert.equal(session.useAccess().username, "alice");
  assert.equal(badges.useUnreadAchievementCount(), 1);
  unmount();
  now += 8000;
  await mount();
  win.dispatchEvent(new Event("focus"));
  win.dispatchEvent(new Event("focus"));
  await tick();
  assert.deepEqual(calls, ["GET /api/dashboard"]);

  badges.useAchievementVisit();
  await tick();
  win.dispatchEvent(new Event("focus"));
  await tick();
  assert.equal(badges.useUnreadAchievementCount(), 0);
  assert.deepEqual(calls, ["GET /api/dashboard", "POST /api/achievements"]);
  badges.achievementsChanged();
  await session.refreshAccess();
  await tick();
  assert.deepEqual(calls, ["GET /api/dashboard", "POST /api/achievements", "GET /api/achievements", "POST /api/access"]);
});

test("presence sends once through remounts and visibility changes, then on a heartbeat or a different area", async t => {
  const { win } = browser(t, "/dashboard");
  global.document = Object.assign(new EventTarget(), { hidden: false });
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
  let stop;
  t.mock.method(React, "useEffect", run => { stop = run(); });
  t.after(() => { stop?.(); delete global.document; });
  const areas = [];
  t.mock.method(global, "fetch", async (url, init) => {
    assert.equal(url, "/api/presence");
    areas.push(JSON.parse(init.body).area);
    return new Response(null, { status: 204 });
  });
  const toggle = hidden => {
    document.hidden = hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  };
  Presence();
  await tick();
  stop();
  Presence();
  for (let i = 0; i < 3; i++) {
    t.mock.timers.tick(1000);
    toggle(true);
    toggle(false);
    await tick();
  }
  assert.deepEqual(areas, ["Dashboard"]);
  t.mock.timers.tick(heartbeat - 3000);
  await tick();
  assert.deepEqual(areas, ["Dashboard", "Dashboard"]);
  stop();
  win.location.pathname = "/play";
  Presence();
  await tick();
  toggle(true);
  t.mock.timers.tick(2 * heartbeat);
  assert.deepEqual(areas, ["Dashboard", "Dashboard", "Play"]);
  toggle(false);
  toggle(false);
  assert.deepEqual(areas, ["Dashboard", "Dashboard", "Play", "Play"]);
});

test("other pages coalesce concurrent requests, expire on focus and reset between accounts", async t => {
  const { calls, data } = browser(t, "/games");
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const read = () => Promise.all([requests.loadAccess("startup"), requests.loadAchievements(true)]);
  await Promise.all([read(), read(), read()]);
  await read();
  assert.deepEqual(calls, ["POST /api/access", "GET /api/achievements"]);
  now += 31_000;
  await Promise.all([read(), read()]);
  assert.equal(calls.length, 4);
  requests.resetAccountRequests();
  data.access.username = "bob";
  assert.equal((await read())[0].username, "bob");
  assert.equal(calls.length, 6);
});

test("dashboard startup makes one call per endpoint while access resolves and providers remount", async t => {
  const stops = [];
  const unmount = () => { while (stops.length) stops.pop()?.(); };
  t.after(() => { unmount(); delete global.document; });
  const { win, data } = browser(t, "/dashboard");
  const { ThemeSession, loadRewardProgress } = require("../src/app/useTheme.ts");
  global.document = Object.assign(new EventTarget(), { hidden: false, documentElement: { dataset: {} } });
  t.mock.method(React, "useEffect", run => stops.push(run()));
  t.mock.method(React, "useLayoutEffect", run => stops.push(run()));
  t.mock.method(React, "useSyncExternalStore", (_, read) => read());
  win.location.pathname = "/login";
  session.AccessSession();
  win.location.pathname = "/dashboard";
  const calls = [];
  const report = Promise.withResolvers();
  t.mock.method(global, "fetch", async url => {
    calls.push(url);
    if (url === "/api/dashboard") return report.promise;
    if (url === "/api/presence") return new Response(null, { status: 204 });
    if (url === "/api/puzzles/progress?view=themes") return Response.json({ completedLevels: 4 });
    throw Error("Unexpected request");
  });
  const mount = () => {
    session.AccessSession();
    ThemeSession();
    Presence();
    return requests.loadDashboard();
  };
  const first = mount();
  await tick();
  data.access.hasFullAccess = true;
  report.resolve(Response.json(data));
  await first;
  await tick();
  for (let i = 0; i < 3; i++) {
    unmount();
    await mount();
    win.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    assert.equal(await loadRewardProgress("reuse"), 4);
  }
  assert.deepEqual(calls.sort(), ["/api/dashboard", "/api/presence", "/api/puzzles/progress?view=themes"]);
  await loadRewardProgress();
  assert.equal(calls.length, 4, "a real reward change still gets fresh progress");
});

test("saved Activity Map events refresh the trial count and invalidate the cached map", async t => {
  const { calls, data } = browser(t, "/dashboard");
  data.access.activeDays = 29;
  await requests.loadAccess("startup");
  data.access.activeDays = 30;
  assert.equal((await session.refreshActivity()).activeDays, 30);
  assert.equal((await requests.loadDashboard()).access.activeDays, 30);
  assert.deepEqual(calls, ["GET /api/dashboard", "POST /api/access", "GET /api/dashboard"]);
});

test("access changes discard cached dashboard restrictions in both directions", async t => {
  const { data } = browser(t, "/dashboard");
  for (const hasFullAccess of [false, true, false]) {
    Object.assign(data.access, { hasFullAccess, limited: !hasFullAccess });
    await session.refreshAccess();
    assert.equal((await requests.loadDashboard()).access.limited, !hasFullAccess);
  }
});

test("concurrent access refreshes share one request but later actions get fresh usage", async t => {
  const { calls } = browser(t, "/games");
  const refresh = () => requests.loadAccess("refresh");
  await requests.loadAccess();
  await Promise.all([refresh(), refresh(), refresh()]);
  assert.equal(calls.length, 2);
  await refresh();
  assert.equal(calls.length, 3);
});

test("dashboard failure falls back to small reads but an expired login stops all three", async t => {
  const { calls } = browser(t, "/dashboard");
  const concurrent = () => Promise.allSettled([
    requests.loadDashboard(), requests.loadAccess("startup"), requests.loadAchievements(true),
  ]);
  t.mock.method(global, "fetch", async () => new Response(null, { status: 503 }), { times: 1 });
  const offline = await concurrent();
  assert.deepEqual(offline.map(result => result.status), ["rejected", "fulfilled", "fulfilled"]);
  assert.deepEqual(calls, ["POST /api/access", "GET /api/achievements"]);
  requests.resetAccountRequests();
  const denied = t.mock.method(global, "fetch", async () => new Response(null, { status: 401 }));
  const expired = await concurrent();
  assert.ok(expired.every(result => result.status === "rejected"));
  assert.equal(denied.mock.callCount(), 1);
});

test("a failed dashboard request can retry and an earlier response cannot replace a newer read", async t => {
  const { calls } = browser(t, "/dashboard");
  let finish;
  t.mock.method(global, "fetch", async () => new Response(null, { status: 500 }), { times: 1 });
  await assert.rejects(requests.loadDashboard());
  t.mock.method(global, "fetch", () => new Promise(resolve => { finish = resolve; }), { times: 1 });
  const older = requests.loadDashboard();
  requests.invalidateDashboard();
  const newer = requests.loadDashboard();
  assert.equal((await newer).username, "alice");
  finish(Response.json({ username: "old" }));
  await older;
  assert.equal(requests.loadDashboard(), newer);
  assert.equal(calls.length, 1);
});
