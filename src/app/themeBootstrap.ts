import { guestCookie } from "@/lib/guest";
import { simulationCookie } from "@/lib/developer";
import { boardKey, chapterThemes, themeKey, themes } from "./themes";

// The server renders the default. Resolve only public palettes before the
// browser paints, leaving chapter access to the current player's session.
export const themeBootstrap = `(() => {
  try {
    if (document.cookie.split("; ").includes("${guestCookie}=1")) return;
    const root = document.documentElement;
    const simulation = document.cookie.split("; ").find(pair => pair.startsWith("${simulationCookie}="))?.split("=")[1];
    const prefix = simulation ? "simulation." + simulation + "." : "";
    const read = key => {
      try { return JSON.parse(localStorage.getItem(prefix + key)); }
      catch { return null; }
    };
    const saved = read("${themeKey}");
    const board = read("${boardKey}");
    const theme = ${JSON.stringify(themes)}.find(item => item.name === saved?.name);
    const chapter = ${JSON.stringify(chapterThemes.map(item => item.chapter))}.includes(saved?.chapter);
    const auth = ["/login", "/signup", "/forgot-password", "/reset-password"].includes(location.pathname);
    if (theme) {
      root.dataset.theme = theme.name;
      root.style.setProperty("--initial-board-light", theme.board[0]);
      root.style.setProperty("--initial-board-dark", theme.board[1]);
    }
    if (chapter && !auth) root.dataset.theme = "pending";
    if (saved?.boardMode === "manual" || saved?.pieces || saved?.board ||
        (chapter && (saved.board === undefined || saved.pieces === undefined)) ||
        board?.symbols || board?.coordinates === false) {
      root.dataset.customBoard = "";
    }
  } catch {}
})();`;
