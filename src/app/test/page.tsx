"use client";

import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowDown, ArrowUp, ChessKnight, Moon, Sun } from "lucide-react";
import { useTheme } from "../useTheme";
import { palettes, themes } from "../themes";
import { mobilePalettes } from "../components/chess/BoardSettings";
import { useMediaQuery } from "../hooks/useMediaQuery";
import EditorPreviews, { useDraft } from "./EditorPreviews";
import Experiments from "./Experiments";
import s from "./page.module.css";

function savedPalette(): keyof typeof palettes | null {
  try {
    const name = JSON.parse(localStorage.getItem("chessbuddy.board.v1") ?? "{}")?.palette;
    return typeof name === "string" && Object.hasOwn(palettes, name) ? name as keyof typeof palettes : null;
  } catch {
    return null;
  }
}

function subscribePalette(notify: () => void) {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}

export default function TestPage() {
  const model = useDraft();
  const { theme, matchBoard } = useTheme();
  const [alternate, setAlternate] = useState(false);
  const preview = alternate ? themes.find(option => option.light !== theme.light) : undefined;
  const active = preview ?? theme;
  const mobile = useMediaQuery("(width < 64rem)");
  const palette = useSyncExternalStore(subscribePalette, savedPalette, () => null);
  const board = matchBoard ? active.board :
    mobile ? mobilePalettes[palette ?? "Violet"] : palettes[palette ?? "Walnut"];
  return (
    <main id="editors" className={s.page} data-theme={preview?.name}
      style={{ "--board-a": board[0], "--board-b": board[1] } as CSSProperties}>
      <div className={s.wrap}>
        <header className={s.mast}>
          <div className={s.brand}>
            <span><ChessKnight size={22} /></span> ChessBuddy
            <small>Design lab</small>
          </div>
          <button className={s.icon} onClick={() => setAlternate(!alternate)}
            title={alternate ? "Return to " + theme.name : "Preview " + (theme.light ? "dark" : "light") + " theme"}
            aria-label={active.light ? "Use dark previews" : "Use light previews"}>
            {active.light ? <Moon /> : <Sun />}
          </button>
        </header>
        <section aria-labelledby="editor-title">
          <div className={s.heading}>
            <div>
              <h1 id="editor-title"><span>01</span> Mobile editor</h1>
              <p>Drag a piece or tap it and then a square. All layouts share one position.</p>
            </div>
            <a href="#desktop">Desktop <ArrowDown /></a>
          </div>
          <EditorPreviews model={model} />
        </section>
        <section id="desktop" aria-labelledby="desktop-title">
          <div className={s.heading}>
            <div>
              <h2 id="desktop-title"><span>02</span> Desktop editor</h2>
              <p>Switch trays and try the tools alongside the board.</p>
            </div>
            <a href="#experiments">Experiments <ArrowDown /></a>
          </div>
          <EditorPreviews model={model} desktop />
        </section>
        <section id="experiments" aria-labelledby="experiments-title">
          <div className={s.heading}>
            <div>
              <h2 id="experiments-title"><span>03</span> Experiments</h2>
              <p>Try these ideas on the preview position. Snapshots last until you leave this page.</p>
            </div>
            <a href="#editors">Mobile <ArrowUp /></a>
          </div>
          <Experiments model={model} />
        </section>
        <footer className={s.foot}>These previews are local to this page. Your analysis and saved games stay unchanged.</footer>
      </div>
    </main>
  );
}
