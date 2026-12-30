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

test("saved Activity Map events refresh the trial count and invalidate the cached map", async t => {
  const { calls, data } = browser(t, "/dashboard");
  data.access.activeDays = 29;
  await requests.loadAccess("startup");
  data.access.activeDays = 30;
  assert.equal((await session.refreshActivity()).activeDays, 30);
  assert.equal((await requests.loadDashboard()).access.activeDays, 30);
  assert.deepEqual(calls, ["GET /api/dashboard", "POST /api/access", "GET /api/dashboard"]);
});

test("membership changes discard cached dashboard restrictions in both directions", async t => {
  const { data } = browser(t, "/dashboard");
  for (const isMember of [false, true, false]) {
    Object.assign(data.access, { isMember, limited: !isMember });
    await session.refreshAccess();
    assert.equal((await requests.loadDashboard()).access.limited, !isMember);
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
