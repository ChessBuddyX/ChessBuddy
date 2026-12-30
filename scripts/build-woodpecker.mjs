// Run with Node and the extracted CC0 CSV from https://database.lichess.org/#puzzles.
// This produces a new catalog. Keep published IDs available for saved sets.
import { createReadStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";

const directory = new URL("../src/backend/lib/puzzles/", import.meta.url);
const bands = ["beginner", "intermediate", "advanced", "expert"];
const buckets = bands.map(() => new Map());
const usedIds = new Set();
const usedBoards = new Set();
const board = fen => fen.split(" ")[0];
const phase = new Set(["opening", "middlegame", "endgame", "mate"]);
const skipTags = new Set(["master", "masterVsMaster", "superGM", "oneMove", "short", "long", "veryLong", "advantage", "crushing", "equality"]);

for (const path of ["village.json", "../../../app/(main)/puzzles/guestPack.json"]) {
  for (const row of JSON.parse(await readFile(new URL(path, directory), "utf8"))) {
    const game = new Chess(row.initialFen);
    game.move(row.moves.split(" ")[0]);
    usedIds.add(row.id);
    usedBoards.add(board(row.initialFen));
    usedBoards.add(board(game.fen()));
  }
}

const lines = createInterface({ input: createReadStream(process.argv[2]), crlfDelay: Infinity });
let count = 0;
for await (const line of lines) {
  if (count++ >= 250001) break;
  // The first eight fields contain no quoted commas. Ignore game links and opening tags.
  const [id, initialFen, moves, value, deviation, popularity, plays, tags] = line.split(",", 8);
  const rating = Number(value);
  if (!tags || !Number.isInteger(rating) || rating < 400 || rating >= 3000 ||
      Number(deviation) > 95 || Number(popularity) < 90 || Number(plays) < 200 ||
      usedIds.has(id) || usedBoards.has(board(initialFen))) continue;
  const length = moves.split(" ").length;
  if (length % 2 || length < 2 || length > 16) continue;
  const themes = tags.split(" ").filter(t => !skipTags.has(t) && t)
    .sort((a, b) => Number(phase.has(a)) - Number(phase.has(b)));
  if (!themes.length) continue;
  const groups = buckets[rating < 1000 ? 0 : rating < 1500 ? 1 : rating < 2000 ? 2 : 3];
  const motif = themes[0];
  if (!groups.has(motif)) groups.set(motif, []);
  groups.get(motif).push({ id, initialFen, moves, rating, themes: themes.join(" ") });
}

function accept(row) {
  if (usedIds.has(row.id) || usedBoards.has(board(row.initialFen))) return false;
  const game = new Chess(row.initialFen);
  const [setup, ...line] = row.moves.split(" ");
  game.move(setup);
  const position = board(game.fen());
  if (usedBoards.has(position)) return false;
  for (const move of line) {
    if (game.isGameOver() || game.move(move).lan !== move) return false;
  }
  usedBoards.add(board(row.initialFen));
  usedBoards.add(position);
  usedIds.add(row.id);
  return true;
}

// Take turns across motifs so common tags cannot crowd out rare tactics.
const selected = buckets.map((groups, i) => {
  const rows = [];
  while (rows.length < 1250) {
    const before = rows.length;
    for (const group of groups.values()) {
      let row;
      while ((row = group.pop())) {
        if (accept(row)) { rows.push(row); break; }
      }
      if (rows.length === 1250) break;
    }
    if (rows.length === before) throw new Error("Insufficient puzzles for " + bands[i]);
  }
  return rows;
});

await mkdir(new URL("woodpecker/", directory), { recursive: true });
for (const [i, rows] of selected.entries()) {
  const output = "[\n" + rows.map(row => "  " + JSON.stringify(row)).join(",\n") + "\n]\n";
  await writeFile(new URL("woodpecker/" + bands[i] + ".json", directory), output);
  console.log(bands[i], rows.length, "positions,", Buffer.byteLength(output), "bytes");
}
