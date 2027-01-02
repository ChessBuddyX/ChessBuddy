/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../src/backend/models/User.ts").default;
const { signupSchema } = require("../src/backend/lib/validations/auth-validation.ts");

const { TRIAL_DAYS, accountAccess, playerPlans, practiceAllowed, usagePeriod, validZone } = require("../src/types/access.ts");
// Exercise the dormant trial policy only in tests that explicitly opt in.
const trialFixture = t => t.mock.property(playerPlans, "member", "trial");
const active = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + 2 * i)).toISOString().slice(0, 10));
const player = { username: "sample", email: "sample@example.com", passwordHash: "sample" };

test("new and existing players default to user and only the four account roles are valid", async () => {
  assert.equal(new User(player).role, "user");
  assert.equal(User.hydrate(player).role, "user");
  for (const role of ["user", "member", "dev", "admin"]) {
    await new User({ ...player, role }).validate();
  }
  await assert.rejects(new User({ ...player, role: "owner" }).validate(), /role/);
});

test("User and Member have identical full access even with expired trials and exhausted usage", () => {
  const now = new Date("2026-12-01T21:00:00Z");
  const usage = { period: "2026-12-01", reviews: 3, imports: 10, practice: 3 };
  for (const dates of [[], active.slice(0, 29), active]) {
    const user = accountAccess("user", dates, "UTC", usage, now);
    assert.deepEqual(accountAccess("member", dates, "UTC", usage, now), user);
    assert.equal(user.hasFullAccess, true);
    assert.equal(user.inTrial, false);
    assert.equal(user.limited, false);
    assert.equal(user.remaining, null);
  }
});

test("only 30 distinct Activity Map days count, even with long gaps and repeated activity", t => {
  trialFixture(t);
  assert.equal(TRIAL_DAYS, 30);
  const later = new Date("2026-12-01T00:00:00Z");
  for (const count of [0, 1, 10, 29]) {
    const dates = active.slice(0, count);
    const access = accountAccess("member", [...dates, ...dates, "2027-01-01"], "UTC", undefined, later);
    assert.equal(access.activeDays, count);
    assert.equal(access.inTrial, true);
    assert.equal(access.hasFullAccess, false);
    assert.equal(access.limited, false);
    assert.equal(access.remaining, null);
  }
  assert.equal(accountAccess("member", [...active, "2026-04-01"], "UTC", undefined, later).activeDays, 30);
  for (const role of ["dev", "admin", "user"]) {
    const access = accountAccess(role, active, "UTC", undefined, later);
    assert.equal(access.hasFullAccess, role === "user");
    assert.equal(access.inTrial, false);
    assert.equal(access.remaining, null);
  }
});

test("the full 30th active day stays unlocked until midnight UTC in every environment", t => {
  trialFixture(t);
  t.mock.property(process, "env", { ...process.env });
  const at = iso => accountAccess("member", [...active].reverse(), "Asia/Kolkata", undefined, new Date(iso));
  for (const env of ["development", "production", "test"]) {
    process.env.NODE_ENV = env;
    assert.equal(at("2026-02-27T23:59:59Z").activeDays, 29);
    const lastDay = at("2026-02-28T23:59:59.999Z");
    assert.equal(lastDay.activeDays, 30);
    assert.equal(lastDay.limited, false);
    assert.equal(at("2026-03-01T00:00:00Z").limited, true);
  }
});

test("three independent limits reset at 8 PM local time, including DST and year changes", t => {
  trialFixture(t);
  const usage = { period: "2025-12-31", imports: 10, reviews: 2, practice: 1 };
  const dates = active.map(day => day.replace("2026", "2025"));
  const at = iso => accountAccess("member", dates, "Asia/Kolkata", usage, new Date(iso)).remaining;
  assert.deepEqual(at("2026-01-01T14:29:59Z"), { imports: 0, practice: 2, reviews: 1 });
  assert.deepEqual(at("2026-01-01T14:30:00Z"), { imports: 10, practice: 3, reviews: 3 });
  assert.equal(usagePeriod(new Date("2026-03-08T23:59:59Z"), "America/New_York"), "2026-03-07");
  assert.equal(usagePeriod(new Date("2026-03-09T00:00:00Z"), "America/New_York"), "2026-03-08");
  assert.equal(validZone("nonsense"), undefined);
});

test("the three available practice houses stay fixed across levels until reset", () => {
  const accessible = (solved, remaining) => Array.from({ length: 20 }, (_, i) => i)
    .filter(i => practiceAllowed(i, solved, remaining));
  assert.deepEqual(accessible(9, 3), [9, 10, 11]);
  assert.deepEqual(accessible(10, 2), [9, 10, 11]);
  assert.deepEqual(accessible(12, 0), [9, 10, 11]);
  assert.deepEqual(accessible(12, 3), [12, 13, 14]);
  assert.equal(accessible(12, undefined).length, 20);
});

test("settings show the active-day count, final day and expiry only for trial accounts", t => {
  const trial = trialFixture(t);
  require.extensions[".css"] = mod => { mod.exports = {}; };
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const session = require("../src/app/AccessSession.tsx");
  const Settings = require("../src/app/(main)/settings/page.tsx").default;
  let access = null;
  t.mock.method(session, "useAccess", () => access);
  const render = () => renderToStaticMarkup(createElement(Settings));
  assert.doesNotMatch(render(), /free trial/i);
  const lastDay = new Date("2026-02-28T23:59:59.999Z");
  const nextDay = new Date("2026-03-01T00:00:00Z");
  access = accountAccess("member", active.slice(0, 29), "UTC", undefined, lastDay);
  assert.match(render(), /29 of 30 active days/);
  access = accountAccess("member", active, "UTC", undefined, lastDay);
  assert.match(render(), /30 of 30 active days.*Full access ends at midnight UTC/);
  assert.doesNotMatch(render(), /trial ended/);
  access = accountAccess("member", active, "UTC", undefined, nextDay);
  assert.match(render(), /free trial ended after 30 active days/);
  trial.mock.restore();
  for (const role of ["user", "member", "dev"]) {
    access = accountAccess(role, active, "UTC", undefined, nextDay);
    assert.doesNotMatch(render(), /free trial/i);
  }
});

test("User and Member share catalog access and trial limits", t => {
  const trial = trialFixture(t);
  require.extensions[".css"] = mod => { mod.exports = {}; };
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const render = (component, props) => renderToStaticMarkup(createElement(component, props));
  const session = require("../src/app/AccessSession.tsx");
  const now = new Date("2026-03-01T00:00:00Z");
  let access = accountAccess("member", active, "UTC", undefined, now);
  t.mock.method(session, "useAccess", () => access);
  // Omit the browser chessboard widget when checking links in the catalog.
  const board = require.resolve("../src/app/components/opening/OpeningMiniBoard.tsx");
  require.cache[board] = { exports: () => null, loaded: true };
  t.after(() => { delete require.cache[board]; });
  const Catalog = require("../src/app/components/opening/OpeningsCatalogView.tsx").default;
  const openings = require("../src/backend/lib/openings/openingCatalog.ts").getOpeningsCatalog();
  const html = render(Catalog, { openings, recommendations: [] });
  assert.match(html, /free trial ended after 30 active days on the Activity Map/);
  assert.deepEqual([...html.matchAll(/href="\/openings\/([^"]+)"/g)].map(match => match[1]),
    ["sicilian-defense", "italian-game", "ruy-lopez"]);
  assert.equal(html.split("Opening locked").length - 1, openings.length - 3);
  const { SkillRadar } = require("../src/app/(main)/dashboard/ProfileInsights.tsx");
  assert.match(render(SkillRadar, { report: {} }), /Locked after 30 active days on the Activity Map/);

  access = null;
  const pending = render(Catalog, { openings, recommendations: [] });
  assert.doesNotMatch(pending, /Opening locked/);
  assert.match(pending, /aria-busy="true"/);
  trial.mock.restore();
  access = accountAccess("user", active, "UTC", undefined, now);
  const catalog = render(Catalog, { openings, recommendations: [] });
  assert.doesNotMatch(catalog, /Opening locked|trial ended/);
  assert.deepEqual([...catalog.matchAll(/href="\/openings\/([^"]+)"/g)].map(match => match[1]),
    openings.map(opening => opening.slug));
  access = accountAccess("member", active, "UTC", undefined, now);
  assert.equal(render(Catalog, { openings, recommendations: [] }), catalog);
});

test("Settings shows locked rewards in grayscale until each chapter is completed", t => {
  require.extensions[".css"] = mod => { mod.exports = {}; };
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Settings = require("../src/app/(main)/settings/page.tsx").default;
  const theme = require("../src/app/useTheme.ts");
  const { chapterThemes } = require("../src/app/themes.ts");
  const { chapters, levels } = require("../src/app/components/puzzles/village.ts");
  const { useTheme } = theme;
  const { useState } = React;
  let access, completed, section;
  t.mock.method(require("../src/app/AccessSession.tsx"), "useAccess", () => access);
  t.mock.method(theme, "useTheme", () => ({ ...useTheme(), completed, ready: true }));
  // Open the requested tab and collection for each server render.
  t.mock.method(React, "useState", (...args) => {
    if (args[0] === "Appearance" && section === "Buddies") return useState("Buddies");
    if (args.length === 1 && args[0] === undefined) return useState(section);
    return useState(args[0]);
  });
  function collection(name) {
    section = name;
    const html = renderToStaticMarkup(React.createElement(Settings));
    assert.match(html, />Log out<\/button>/);
    const options = new Map();
    for (const [, props, body] of html.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)) {
      const title = body.match(/<strong[^>]*>([^<]+)<\/strong>/)?.[1];
      if (!title || !props.includes("aria-pressed") || !body.includes("</span>")) continue;
      if (!body.includes("Equip") && !body.includes("Locked") && !props.includes("aria-label=")) continue;
      const locked = props.includes('disabled=""');
      assert.equal(body.includes("grayscale"), locked, title);
      options.set(title, locked);
    }
    return options;
  }
  const trial = trialFixture(t);
  access = accountAccess("member", active, "UTC", undefined, new Date("2026-03-01T00:00:00Z"));
  completed = levels.length;
  const enabled = section => [...collection(section)].filter(([, locked]) => !locked).map(([name]) => name);
  assert.deepEqual(enabled("Themes"), ["OG Purple", "Royal Gold", "Royal Red"]);
  assert.deepEqual(enabled("Chess pieces"), ["Standard pieces", "Regency", "Luna"]);
  assert.deepEqual(enabled("Chessboards"), ["Default board"]);
  trial.mock.restore();

  for (const role of ["user", "member"]) {
    access = accountAccess(role, [], "UTC");
    for (completed of [0, chapters[0].last, levels.length - 1, levels.length]) {
      for (const name of ["Themes", "Chess pieces", "Chessboards"]) {
        const options = collection(name);
        for (const reward of chapterThemes) {
          const chapter = chapters.find(item => item.number === reward.chapter);
          assert.equal(options.get(reward.name), completed < chapter.last, name + " / " + reward.name);
        }
      }
      const buddies = collection("Buddies");
      assert.equal(buddies.get("The Eternal Pawn"), completed < levels.length);
      assert.equal(buddies.get("Ember Fox"), false);
    }
  }
});

test("expired choices reset on app startup and available choices are preserved", () => {
  const { resetLockedPreferences, pictureKey, buddyKey } = require("../src/app/freePreferences.ts");
  const { themeKey } = require("../src/app/themes.ts");
  const values = new Map([[buddyKey, "Ember Fox"], [pictureKey("sam"), "6"], [pictureKey("alex"), "5"]]);
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const appearance = settings => {
    values.set(themeKey, JSON.stringify(settings));
    resetLockedPreferences(storage, "sam");
    return JSON.parse(values.get(themeKey));
  };
  assert.equal(appearance({ name: "Midnight", pieces: "Deco" }).name, "OG Purple");
  assert.equal(values.get(buddyKey), "ToT");
  assert.equal(values.get(pictureKey("sam")), "0");
  assert.equal(values.get(pictureKey("alex")), "5");
  values.set(pictureKey("sam"), "2");
  assert.deepEqual(appearance({ name: "Royal Red", pieces: "Deco" }), { name: "Royal Red", pieces: null });
  assert.equal(appearance({ name: "Royal Gold", chapter: "I", pieces: "Luna" }).pieces, "Luna");
  const allowed = { name: "Royal Gold", pieces: "Regency", boardMode: "manual" };
  assert.deepEqual(appearance(allowed), allowed);
  assert.equal(values.get(pictureKey("sam")), "2");
});

test("public signup does not accept a self-assigned role", () => {
  for (const role of ["user", "member", "dev", "admin"]) {
    const input = signupSchema.parse({ ...player, password: "preview123", confirmPassword: "preview123", role });
    assert.equal(Object.hasOwn(input, "role"), false);
  }
});
