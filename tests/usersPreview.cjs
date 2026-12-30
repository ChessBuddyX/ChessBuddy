/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const {
  advance, changeRole, directoryCsv, owner, sampleAccounts, start, visibleAccounts,
} = require("../src/app/test/dev/users/sample.ts");
require.extensions[".css"] = module => { module.exports = {}; };

test("Admin and Dev use the same dashboard identity", () => {
  const Profile = require("../src/app/(main)/dashboard/ProfileView.tsx").default;
  const { reports, activity } = require("../src/app/test/dashboardSample.ts");
  const render = role => renderToStaticMarkup(createElement(Profile, {
    player: { username: "sample", role, rating: 500, completedLevels: 2 }, report: reports[30], activity,
  }));
  const admin = render("admin");
  assert.match(admin, />dev<\/strong>/);
  assert.doesNotMatch(admin, /admin/i);
  assert.equal(admin, render("dev"));
});

test("Users links keep live and preview navigation and search separate", () => {
  const { Navigation, ToolSearch } = require("../src/app/test/dev/navigation.tsx");
  for (const component of [Navigation, ToolSearch]) {
    const preview = renderToStaticMarkup(createElement(component, { current: "Overview" }));
    const live = renderToStaticMarkup(createElement(component, { current: "Overview", lock() {}, live: true }));
    assert.match(preview, /href="\/test\/dev\/users"/);
    assert.match(live, /href="\/dev\/users"/);
    assert.doesNotMatch(live, /\/test\/dev\/users/);
  }
});

test("Dev excludes admin accounts from the directory and simulated activity after role changes", () => {
  const player = sampleAccounts.find(a => a.role === "user" && a.area !== "Offline");
  const promote = viewer => changeRole(sampleAccounts, viewer, player.id, "admin");
  assert.equal(promote("dev"), sampleAccounts);
  assert.equal(changeRole(sampleAccounts, "admin", owner, "user"), sampleAccounts);
  const promoted = promote("admin");
  assert.equal(player.role, "user");
  assert.equal(visibleAccounts(promoted, "admin").find(a => a.id === player.id).role, "admin");
  const updated = advance(promoted, start + 5000);
  const visible = visibleAccounts(updated, "dev");
  assert.deepEqual(visible, updated.filter(a => a.role !== "admin"));
  assert.ok(!visible.some(a => a.id === player.id));
  assert.ok(updated.some(a => a.role === "admin" && a.area !== "Offline"));
  const demoted = changeRole(updated, "admin", player.id, "dev");
  assert.ok(visibleAccounts(demoted, "dev").some(a => a.id === player.id));
});

test("only Admin can export, including matching rows beyond the first page", () => {
  const accounts = sampleAccounts.filter(a => a.role === "member");
  assert.ok(accounts.length > 10);
  assert.equal(directoryCsv(accounts, "dev"), undefined);
  const lines = directoryCsv(accounts, "admin").split("\r\n");
  assert.equal(lines.length, accounts.length + 1);
  assert.deepEqual(lines.slice(1).map(row => row.split(",")[0]), accounts.map(a => a.id));
});
