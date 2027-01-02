import { playerStorage } from "@/app/playerStorage";

const unsaved = new Map<string, number[]>();

// Keep the used indices for each situation, including between rematches. At
// the start of a fresh cycle exclude the last line just spoken.
export function rotateLine(key: string, pool: string[], avoid?: RegExp) {
  let used = unsaved.get(key) ?? [];
  try {
    const stored = JSON.parse(playerStorage.getItem(key) ?? "null");
    if (!unsaved.has(key) && Array.isArray(stored)) {
      used = [...new Set<number>(stored.filter(i => Number.isInteger(i) && i >= 0 && i < pool.length))];
    }
  } catch { /* Use the current tab's rotation if storage is unavailable. */ }
  const full = used.length >= pool.length;
  const available = pool.map((_, i) => i).filter(i => full ? i !== used.at(-1) : !used.includes(i));
  const preferred = avoid && available.filter(i => !avoid.test(pool[i]));
  const choices = preferred?.length ? preferred : available;
  const index = choices[Math.floor(Math.random() * choices.length)];
  used = full ? [index] : [...used, index];
  try {
    playerStorage.setItem(key, JSON.stringify(used));
    unsaved.delete(key);
  } catch { unsaved.set(key, used); }
  return pool[index];
}
