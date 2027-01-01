import { FREE_CHOICES } from "@/types/access";
import { sets } from "./components/chess/PieceArt";
import { themeKey, themes } from "./themes";

export const buddyKey = "chessbuddy.buddy";
export const pictureKey = (username: string) => "chessbuddy.profile." + username + ".picture";

// Only run after the server confirms this account has finished the trial.
export function resetLockedPreferences(storage: Pick<Storage, "getItem" | "setItem">, username?: string) {
  const buddy = storage.getItem(buddyKey);
  if (buddy && buddy !== "ToT") storage.setItem(buddyKey, "ToT");
  if (username && Number(storage.getItem(pictureKey(username))) >= FREE_CHOICES) {
    storage.setItem(pictureKey(username), "0");
  }

  const raw = storage.getItem(themeKey);
  if (!raw) return;
  const saved = JSON.parse(raw);
  if (!saved || typeof saved !== "object") return;
  const lockedTheme = saved.chapter != null || !themes.slice(0, FREE_CHOICES).some(t => t.name === saved.name);
  // The built-in standard pieces occupy the first slot.
  const lockedPieces = saved.pieces != null && !sets.slice(0, FREE_CHOICES - 1).some(p => p.name === saved.pieces);
  if (lockedTheme) {
    saved.name = themes[0].name;
    delete saved.chapter;
    saved.matchBoard = true;
    saved.boardMode = "theme";
  }
  if (lockedPieces) saved.pieces = null;
  const lockedBoard = saved.board != null;
  if (lockedBoard) saved.board = null;
  if (lockedTheme || lockedPieces || lockedBoard) storage.setItem(themeKey, JSON.stringify(saved));
}
