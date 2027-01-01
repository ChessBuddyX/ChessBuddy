import { playerStorage } from "@/app/playerStorage";
import type { Rotation } from "./game";

// Share a signed-in player's rotation across run lengths.
export function readRotation(key: string): Rotation {
  const counts: Rotation["counts"] = {};
  const recent: string[] = [];
  try {
    const saved = JSON.parse(playerStorage.getItem(key) ?? "{}");
    if (saved?.counts && typeof saved.counts === "object") {
      for (const [id, count] of Object.entries(saved.counts)) {
        if (typeof count === "number" && Number.isSafeInteger(count) && count > 0) counts[id] = count;
      }
      if (Array.isArray(saved.recent)) {
        for (const id of saved.recent.slice(-20)) if (typeof id === "string") recent.push(id);
      }
    } else {
      // Keep history saved before rating ranges overlapped challenge types.
      for (const kind of ["standard", "safe", "risky", "boss"]) {
        const ids = saved?.[kind];
        if (Array.isArray(ids)) for (const id of ids) if (typeof id === "string") counts[id] = 1;
      }
    }
  } catch { /* Storage may be unavailable or corrupted. */ }
  return { counts, recent };
}

export function rememberPuzzle(key: string, id: string) {
  const shown = readRotation(key);
  if (shown.recent.at(-1) === id) return;
  shown.counts[id] = (shown.counts[id] ?? 0) + 1;
  shown.recent = [...shown.recent.slice(-19), id];
  try { playerStorage.setItem(key, JSON.stringify(shown)); }
  catch { /* A run still has its own shuffled deck without browser storage. */ }
}
