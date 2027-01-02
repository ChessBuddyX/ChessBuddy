/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { LEVEL_SIZE, housesSolved } = require("../src/backend/lib/training/personal.ts");
const { chapters, levels, levelRewards } = require("../src/app/components/puzzles/village.ts");
const { practiceCatalog: catalog } = require("../src/backend/lib/puzzles/practiceCatalog.ts");

require.extensions[".css"] = (module) => { module.exports = { art: "art" }; };
const { PuzzleHouseArt, states } = require("../src/app/components/puzzles/PuzzleHouseArt.tsx");
const LevelUnlock = require("../src/app/components/puzzles/LevelUnlock.tsx").default;
const Achievements = require("../src/app/(main)/dashboard/Achievements.tsx").default;
const { chapterThemes } = require("../src/app/themes.ts");
const { chapterPieces, piecesFor } = require("../src/app/components/chess/ChapterPieces.tsx");
const { sets } = require("../src/app/components/chess/PieceArt.tsx");
const { ChapterReward } = require("../src/app/components/chess/ChapterReward.tsx");
const { PawnJourney } = require("../src/app/components/puzzles/EternalPawn.tsx");
const { boardReaction } = require("../src/app/components/useToTReaction.ts");

test("each level earns one card, each chapter one badge and the last house a single Mythic", () => {
  assert.equal(LEVEL_SIZE, 10);
  assert.equal(levels.length, 26);
  assert.equal(catalog.length, levels.length * LEVEL_SIZE);
  assert.equal(catalog[0].id, "0vTXD");
  assert.equal(catalog.at(-1).id, "05MGM");
  assert.deepEqual(chapters.map(c => levels.filter(l => l.chapter === c).length), [6, 6, 6, 7, 1]);
  const rewards = levels.flatMap(levelRewards);
  assert.deepEqual(rewards.filter(r => r.kind === "card").map(r => r.level), levels);
  assert.deepEqual(rewards.filter(r => r.kind === "badge").map(r => r.chapter), chapters);
  assert.deepEqual(levels.filter(l => levelRewards(l).some(r => r.kind === "badge")).map(l => l.number), [6, 12, 18, 25, 26]);
  assert.equal(rewards.filter(r => r.kind === "mythic").length, 1);
  assert.equal(rewards.at(-1).kind, "mythic");
  assert.equal(new Set([...levels, ...chapters].map(entry => entry.achievement)).size, 31);
  assert.equal(new Set(levels.map(entry => entry.lore)).size, 26);
  assert.equal(levels[0].name, "The Pawn’s Refuge");
  assert.equal(levels[25].name, "The Throne of Eternity");
});

test("all 78 illustrations render with separate gradient IDs, including the golden king", () => {
  const art = levels.flatMap(level => states.map(status =>
    createElement(PuzzleHouseArt, { index: level.number - 1, status, key: level.number + status })));
  const html = renderToStaticMarkup(createElement("div", null, art));
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
  const unique = new Set(ids);
  assert.equal(ids.length, unique.size);
  for (const [, id] of html.matchAll(/url\(#([^)]+)\)/g)) assert.ok(unique.has(id), id);
  for (const state of states) assert.equal(html.split('data-status="' + state + '"').length - 1, 26);
  assert.doesNotMatch(html, /undefined|NaN/);
});

test("the unlock shows the next quote and the cleared level’s rewards, with no level 27", () => {
  const unlock = completed => renderToStaticMarkup(createElement(LevelUnlock, { completed, rating: 300 + completed * 100 }));
  const initial = unlock(0);
  assert.match(initial, /Level 1 unlocked/);
  assert.ok(initial.includes(levels[0].lore));
  assert.doesNotMatch(initial, /data-rarity="Common"/);
  for (const level of levels) {
    const html = unlock(level.number);
    assert.ok(html.includes(level.achievement));
    assert.equal(html.includes("Conquered " + level.chapter.title), level.number === level.chapter.last);
    assert.equal(html.split('aria-label="Equip ').length - 1, level.number === level.chapter.last ? 2 : 0);
    assert.equal(html.includes('data-rarity="Mythic"'), level.number === 26);
    if (level.number < levels.length) assert.ok(html.includes(levels[level.number].lore));
    else {
      assert.match(html, /Puzzle Village conquered/);
      assert.doesNotMatch(html, /Level 27/);
    }
  }
});

test("the traveling pawn changes at each chapter entrance and promotes only after Level 26", () => {
  for (let completed = 0; completed <= 26; completed++) {
    const html = renderToStaticMarkup(createElement(PawnJourney, { completed }));
    const active = levels[completed]?.chapter;
    assert.equal(html.includes('data-stage="queen"'), completed === 26);
    assert.equal(html.split('disabled=""').length - 1, chapters.filter(c => c.first > completed + 1).length);
    assert.ok(html.includes(active ? active.story : "Promoted queen"));
  }
});

test("all twenty selectable piece sets render both colors without chapter rewards", () => {
  const names = new Set(sets.map(set => set.name));
  assert.equal(names.size, 20);
  assert.ok(!names.has("Cathedral") && !names.has("Nordic"));
  for (const set of sets) {
    const pieces = piecesFor(set);
    for (const color of ["w", "b"]) {
      for (const kind of "PNBRQK") {
        const html = renderToStaticMarkup(createElement(pieces[color + kind]));
        assert.ok(html.includes('data-art="' + set.name + '"'));
        assert.doesNotMatch(html, /undefined|NaN/);
      }
    }
  }
});

test("every chapter has a complete distinct set of twelve pieces and a locked preview", () => {
  assert.equal(chapterThemes.length, chapters.length);
  const shapes = new Set();
  for (const chapter of chapters) {
    const set = chapterThemes.find(t => t.chapter === chapter.number);
    const pieces = chapterPieces[chapter.number];
    assert.equal(Object.keys(pieces).length, 12);
    for (const color of ["w", "b"]) {
      for (const kind of "PNBRQK") {
        const key = color + kind;
        const html = renderToStaticMarkup(createElement(pieces[key]));
        assert.ok(html.includes('data-man="' + key + '"'));
        assert.ok(html.includes((color === "w" ? set.ivory : set.ebony)[0]));
        const usesTrim = chapter.number === "IV" || chapter.number === "V";
        assert.equal(html.includes(set.trim), usesTrim, `${set.name} ${key} trim`);
        assert.doesNotMatch(html, /undefined|NaN/);
        // Exclude color, chapter IDs and gradient IDs when checking the six silhouettes.
        shapes.add([...html.matchAll(/ (?:d|cx|cy|points|rx|transform)="([^"]+)"/g)].map(m => m[1]).join(":"));
      }
    }
    const preview = renderToStaticMarkup(createElement(ChapterReward, { chapter, locked: true }));
    assert.ok(preview.includes(set.name + " unlocks after Level " + chapter.last));
    assert.match(preview, /disabled=""/);
  }
  assert.equal(shapes.size, 30);
});

test("ToT reacts to real mate before grades, distinguishes stalemate and celebrates other solves", () => {
  const mate = "7k/6Q1/5K2/8/8/8/8/8 b - - 0 1";
  const stalemate = "7k/5Q2/5K2/8/8/8/8/8 b - - 0 1";
  assert.equal(boardReaction("Brilliant", mate, true), "checkmate");
  assert.equal(boardReaction(undefined, mate), "checkmate");
  assert.equal(boardReaction("Good", stalemate), "good");
  assert.equal(boardReaction(undefined, stalemate, true), "celebration");
  assert.equal(boardReaction("Wrong"), "alert");
  assert.equal(boardReaction(), undefined);
});

test("the collection survives queue rollover and includes the completed final queue", () => {
  const cards = (batchNumber, count) => {
    const solved = housesSolved({ rated: true, batchNumber, completedPuzzleIds: Array(count).fill("id") });
    const html = renderToStaticMarkup(createElement(Achievements, { completed: Math.floor(solved / LEVEL_SIZE) }));
    return [html.split('data-rarity="Common"').length - 1, html.split('data-locked="false"').length - 1,
      html.split('data-rarity="Mythic"').length - 1];
  };
  assert.deepEqual(cards(1, 9), [0, 0, 0]);
  assert.deepEqual(cards(6, 9), [5, 0, 0]);
  assert.deepEqual(cards(6, 10), [6, 1, 0]);
  assert.deepEqual(cards(7, 0), [6, 1, 0]);
  assert.deepEqual(cards(26, 9), [25, 4, 0]);
  assert.deepEqual(cards(26, 10), [26, 5, 1]);
});

test("settings render standard choices while chapter access is pending", () => {
  const SettingsPage = require("../src/app/(main)/settings/page.tsx").default;
  const html = renderToStaticMarkup(createElement(SettingsPage));
  assert.match(html, /aria-label="Appearance"/);
  assert.match(html, />Appearance<\/button>/);
  assert.match(html, />Buddies<\/button>/);
  for (const name of ["Themes", "Chess pieces", "Chessboards"]) {
    assert.ok(html.includes("<strong>" + name + "</strong>"));
  }
  assert.match(html, /Standard pieces/);
  assert.match(html, /Default board/);
  assert.match(html, /Choose a collection to preview and equip your rewards/);
  assert.doesNotMatch(html, /<select|role="menuitemradio"|>Equip</);
});

test("reward checks share a pending request and allow retries after errors or invalid data", async t => {
  const { loadRewardProgress } = require("../src/app/useTheme.ts");
  const request = t.mock.method(global, "fetch", async () => Response.json({ completedLevels: 6 }));
  request.mock.mockImplementationOnce(async () => new Response(null, { status: 500 }));
  const first = loadRewardProgress();
  assert.equal(loadRewardProgress(), first);
  await assert.rejects(first, /Unable to load progress/);
  request.mock.mockImplementationOnce(async () => Response.json({ completedLevels: "26" }));
  await assert.rejects(loadRewardProgress(), /Invalid chapter progress/);
  global.document = { documentElement: { dataset: {} } };
  t.after(() => { delete global.document; });
  assert.equal(await loadRewardProgress(), 6);
  assert.equal(request.mock.callCount(), 3);
});

test("theme restoration reads only the signed-in player's completed levels, without caching", async () => {
  const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
  require("../src/backend/lib/auth/withAuth.ts").withAuth = handler => handler;
  const { GET } = require("../src/app/api/puzzles/progress/route.ts");
  const user = { userId: "player" };
  const levelsFor = async practiceQueue => {
    Progress.findOne = filter => {
      assert.deepEqual(filter, user);
      return { select: field => {
        assert.equal(field, "practiceQueue");
        return { lean: async () => practiceQueue && { practiceQueue } };
      } };
    };
    const response = await GET({ nextUrl: new URL("https://example.test/?view=themes") }, user);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    return response.json();
  };
  assert.deepEqual(await levelsFor(null), { completedLevels: 0 });
  const queue = { rated: true, batchNumber: 6, completedPuzzleIds: Array(9).fill("id") };
  assert.deepEqual(await levelsFor(queue), { completedLevels: 5 });
  queue.completedPuzzleIds.push("last");
  assert.deepEqual(await levelsFor(queue), { completedLevels: 6 });
  assert.deepEqual(await levelsFor({ ...queue, batchNumber: 26 }), { completedLevels: 26 });
});

test("a fresh queue introduces the level once and a confirmed tenth solve unlocks the next chapter", async () => {
  const { Types } = require("mongoose");
  const Puzzle = require("../src/backend/models/Puzzle.ts").default;
  const Progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  const Review = require("../src/backend/models/GameReview.ts").default;
  require("../src/backend/lib/mongodb.ts").connectDB = async () => {};
  require("../src/backend/lib/auth/withAuth.ts").withAuth = handler => handler;
  const User = require("../src/backend/models/User.ts").default;
  User.findById = () => query({ trialDays: [] });
  User.updateOne = async () => ({ matchedCount: 1 });
  const { GET } = require("../src/app/api/puzzles/next/route.ts");
  const { POST } = require("../src/app/api/puzzles/[puzzleId]/complete/route.ts");
  const user = { userId: String(new Types.ObjectId()) };
  const queue = { batchNumber: 0, puzzleIds: [], completedPuzzleIds: [], rated: false };
  const progress = { ...user, practiceQueue: queue, puzzleRating: 300, totalSolved: 0, totalAttempted: 0 };
  const library = new Map();
  const query = value => ({ select() { return this; }, sort() { return this; }, lean: async () => value });
  Review.findOne = () => query(null);
  Puzzle.findOneAndUpdate = async ({ externalId }, { $setOnInsert }) => {
    const puzzle = { _id: new Types.ObjectId(), externalId, ...$setOnInsert };
    library.set(String(puzzle._id), puzzle);
    return puzzle;
  };
  Puzzle.findOne = async ({ _id }) => library.get(_id);
  Puzzle.find = filter => query(filter.source === "library" ? [...library.values()] : []);
  Progress.findOne = async () => progress;
  Progress.findOneAndUpdate = (_, { $set }) => {
    for (const [path, value] of Object.entries($set)) queue[path.split(".")[1]] = value;
    return query(progress);
  };
  const notices = [];
  Progress.updateOne = async (_, update) => {
    if (update.$addToSet?.unreadLevels) notices.push(update.$addToSet.unreadLevels);
    if (update.$addToSet) queue.completedPuzzleIds.push(update.$addToSet["practiceQueue.completedPuzzleIds"]);
    if (update.$set) progress.puzzleRating = update.$set.puzzleRating;
    return { modifiedCount: 1 };
  };
  const visit = async (level = 0) => (await GET({ nextUrl: new URL("https://example.test/?level=" + level) }, user)).json();
  assert.equal((await visit(27)).message, "Invalid level");
  assert.equal((await visit()).newLevel, true);
  assert.equal((await visit()).newLevel, false);
  const preview = await visit(7);
  assert.equal(preview.newLevel, false);
  assert.equal(preview.puzzles.length, 0);

  for (const end of [6, 26]) {
    queue.batchNumber = end - 1;
    queue.completedPuzzleIds = [...queue.puzzleIds];
    const batch = await visit();
    assert.equal(batch.batchNumber, end);
    queue.completedPuzzleIds = queue.puzzleIds.slice(0, 9);
    const last = batch.puzzles.at(-1);
    const submit = async moves => (await POST({ json: async () => ({ moves }) }, user,
      { params: Promise.resolve({ puzzleId: last.databaseId }) })).json();
    assert.equal((await submit(["a1a2"])).milestone, undefined);
    assert.equal((await submit(last.solution)).milestone, 300 + end * 100);
    assert.equal((await submit(last.solution)).alreadyCompleted, true);
    const after = await visit();
    assert.equal(after.newLevel, end < 26);
    assert.equal(after.currentLevel, Math.min(end + 1, 26));
    assert.equal(after.completedCount, end === 26 ? 10 : 0);
    assert.equal((await visit()).newLevel, false);
  }
  assert.deepEqual(notices, [6, 26]);
});
