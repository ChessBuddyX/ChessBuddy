"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowDown, ArrowUp, ChessKnight, Moon, Sun } from "lucide-react";
import { useTheme } from "../useTheme";
import { palettes, themes } from "../themes";
import { mobilePalettes } from "../components/chess/BoardSettings";
import { useMediaQuery } from "../hooks/useMediaQuery";
import DashboardLab from "./DashboardLab";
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
  const { theme, matchBoard } = useTheme();
  const [alternate, setAlternate] = useState(false);
  const preview = alternate ? themes.find(option => option.light !== theme.light) : undefined;
  const active = preview ?? theme;
  const mobile = useMediaQuery("(width < 64rem)");
  const palette = useSyncExternalStore(subscribePalette, savedPalette, () => null);
  const board = matchBoard ? active.board :
    mobile ? mobilePalettes[palette ?? "Violet"] : palettes[palette ?? "Walnut"];
  return (
    <main id="experiments" className={s.page} data-theme={preview?.name}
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
        <section aria-labelledby="experiments-title">
          <div className={s.heading}>
            <div>
              <h1 id="experiments-title"><span>01</span> Experiments</h1>
              <p>Load an endgame or move pieces on the attack map to compare positions.</p>
            </div>
            <a href="#dashboard">Dashboard <ArrowDown /></a>
          </div>
          <Experiments />
        </section>
        <section id="dashboard" aria-labelledby="dashboard-title">
          <div className={s.heading}>
            <div>
              <h2 id="dashboard-title"><span>02</span> Dashboard &amp; profile</h2>
              <p>Click the 2A card to flip between your profile and buddy. Hover over or tap the top-right pencil to resize your buddy.</p>
            </div>
            <a href="#experiments">Back up <ArrowUp /></a>
          </div>
          <DashboardLab />
        </section>
        <footer className={s.foot}>
          <Link href="/test/reef">Explore the bot gallery →</Link>
          <p>These previews are local to this page. Your analysis and saved games stay unchanged.</p>
        </footer>
      </div>
    </main>
  );
}
