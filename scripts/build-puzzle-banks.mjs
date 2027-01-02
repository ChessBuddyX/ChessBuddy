// node scripts/build-puzzle-banks.mjs path/to/lichess_db_puzzle.csv
// Append to published catalogs so saved sets, warm-ups and rotations keep their IDs.
import { createReadStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";

const directory = new URL("../src/backend/lib/puzzles/", import.meta.url);
const targets = { beginner: 1500, intermediate: 4000, advanced: 10000, expert: 10000 };
// One quota per 200 rating points starting at 400. Every run uses the early bands.
const rushTargets = [800, 800, 700, 600, 500, 400, 300, 250, 200, 150, 150, 120, 30];
const rushBand = rating => Math.floor((rating - 400) / 200);
const phase = new Set(["opening", "middlegame", "endgame", "mate"]);
const skipTags = new Set(["master", "masterVsMaster", "superGM", "oneMove", "short", "long", "veryLong", "advantage", "crushing", "equality"]);
const combination = themes => themes.split(" ").sort().join(" ");
const board = fen => fen.split(" ")[0];
const usedIds = new Set();
const usedBoards = new Set();

async function load(path) {
  const rows = JSON.parse(await readFile(new URL(path, directory), "utf8"));
  for (const row of rows) {
    const game = new Chess(row.initialFen);
    game.move(row.moves.split(" ")[0]);
    usedIds.add(row.id);
    usedBoards.add(board(row.initialFen));
    usedBoards.add(board(game.fen()));
  }
  return rows;
}

function accept(row) {
  if (usedIds.has(row.id) || usedBoards.has(board(row.initialFen))) return false;
  const game = new Chess(row.initialFen);
  const [setup, ...line] = row.moves.split(" ");
  if (game.move(setup).lan !== setup) return false;
  const position = board(game.fen());
  if (usedBoards.has(position)) return false;
  for (const move of line) {
    if (game.isGameOver() || game.move(move).lan !== move) return false;
  }
  usedIds.add(row.id);
  usedBoards.add(board(row.initialFen));
  usedBoards.add(position);
  return true;
}

function group(groups, key, row) {
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(row);
}

// Take one from each group per pass so common tactics cannot crowd out rarer ones.
function select(groups, count, label) {
  const rows = [];
  while (rows.length < count) {
    const before = rows.length;
    for (const choices of groups.values()) {
      while (choices.length) {
        const row = choices.pop();
        if (accept(row)) { rows.push(row); break; }
      }
      if (rows.length === count) break;
    }
    if (rows.length === before) throw new Error("Insufficient puzzles for " + label);
  }
  return rows;
}

const woodpecker = {};
const oldThemes = new Set((await load("retired/woodpecker.json")).map(row => combination(row.themes)));
for (const band of Object.keys(targets)) {
  const rows = await load("woodpecker/" + band + ".json");
  for (const row of rows) oldThemes.add(combination(row.themes));
  woodpecker[band] = { rows, groups: new Map() };
}
await load("village.json");
await load("../../../app/(main)/puzzles/guestPack.json");
const rush = await load("rush/puzzles.json").catch(error => {
  if (error.code === "ENOENT") return [];
  throw error;
});
const rushGroups = rushTargets.map((target, i) => ({
  needed: target - rush.filter(row => rushBand(row.rating) === i).length,
  groups: new Map(),
}));
if (Object.entries(targets).every(([band, target]) => woodpecker[band].rows.length >= target)
    && rushGroups.every(({ needed }) => needed <= 0)) {
  console.log("All puzzle quotas are already filled.");
  process.exit(0);
}
const lines = createInterface({ input: createReadStream(process.argv[2]), crlfDelay: Infinity });
let count = 0;
for await (const line of lines) {
  if (count++ >= 3_000_001) break;
  // Only the first eight CSV fields are needed. None contain quoted commas.
  const [id, initialFen, moves, value, deviation, popularity, plays, tags] = line.split(",", 8);
  const rating = Number(value);
  if (!tags || !Number.isInteger(rating) || rating < 400 || rating >= 3000 ||
      !(Number(deviation) <= 95 && Number(popularity) >= 90 && Number(plays) >= 200) ||
      usedIds.has(id) || usedBoards.has(board(initialFen))) continue;
  const band = rating < 1000 ? "beginner" : rating < 1500 ? "intermediate" : rating < 2000 ? "advanced" : "expert";
  const bucket = woodpecker[band];
  const timed = rushGroups[rushBand(rating)];
  if (bucket.rows.length >= targets[band] && timed.needed <= 0) continue;
  const length = moves.split(" ").length;
  if (length % 2 || length < 2 || length > 16) continue;
  const themes = tags.split(" ").filter(t => !skipTags.has(t) && t)
    .sort((a, b) => Number(phase.has(a)) - Number(phase.has(b)));
  if (!themes.length) continue;
  const row = { id, initialFen, moves, rating, themes: themes.join(" ") };
  const key = combination(row.themes);
  if (bucket.rows.length < targets[band] && !oldThemes.has(key)) group(bucket.groups, key, row);
  // Limit line length in timed play and reserve multi-move tactics for harder stages.
  const min = rating < 1400 ? 2 : rating < 1800 ? 4 : 6;
  const max = rating < 600 ? 4 : rating < 1400 ? 6 : rating < 1800 ? 8 : 10;
  if (timed.needed > 0 && length >= min && length <= max) group(timed.groups, themes[0], row);
}

// Finish both selections before writing anything. Both draw from the same exclusion sets.
const changed = new Map();
for (const [band, { rows, groups }] of Object.entries(woodpecker)) {
  const additions = select(groups, targets[band] - rows.length, band);
  if (additions.length) changed.set("woodpecker/" + band + ".json", rows.concat(additions));
}
const additions = rushGroups.flatMap(({ groups, needed }, i) =>
  select(groups, needed, "Rush " + (400 + 200 * i)));
if (additions.length) changed.set("rush/puzzles.json", rush.concat(additions));
await mkdir(new URL("rush/", directory), { recursive: true });
for (const [path, rows] of changed) {
  const output = "[\n" + rows.map(row => "  " + JSON.stringify(row)).join(",\n") + "\n]\n";
  await writeFile(new URL(path, directory), output);
  console.log(path, rows.length, "puzzles");
}
