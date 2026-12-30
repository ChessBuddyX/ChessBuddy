import { playerStorage } from "@/app/playerStorage";
import type { Technique } from "@/lib/techniques";

type Checkmate = Extract<Technique, { group: "checkmates" }>;

// Keep the shuffle playable if this browser blocks storage or runs out of space.
const temporary = new Map<string, string>();

export function nextPosition(drill: Checkmate, storage = playerStorage) {
  const key = "learn.shuffle." + drill.id;
  const indexes = drill.positions.map((_, i) => i);
  let history = temporary.get(key);
  try { history ??= storage.getItem(key) ?? ""; } catch { history = ""; }
  const seen = history.split(",").filter(Boolean).map(Number);
  const unused = indexes.filter(index => !seen.includes(index));
  // At the boundary between rounds, don't deal the last board twice in a row.
  const choices = unused.length ? unused : indexes.filter(index => index !== seen.at(-1));
  const pick = choices[Math.floor(Math.random() * choices.length)];
  const updated = (unused.length ? [...seen, pick] : [pick]).join(",");
  try {
    storage.setItem(key, updated);
    temporary.delete(key);
  } catch {
    temporary.set(key, updated);
  }
  return pick;
}
