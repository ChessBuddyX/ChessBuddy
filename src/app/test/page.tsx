"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ArrowDown, ArrowUp, ChessKnight, Moon, Sun } from "lucide-react";
import { useTheme } from "../useTheme";
import { palettes, themes } from "../themes";
import { mobilePalettes, useBoardPreferences } from "../components/chess/BoardSettings";
import { useMediaQuery } from "../hooks/useMediaQuery";
import DashboardLab from "./DashboardLab";
import BoardDemo from "./BoardDemo";
import Experiments from "./Experiments";
import LearnHeroes from "./LearnHeroes";
import s from "./page.module.css";

export default function TestPage() {
  const { theme, matchBoard, boardColors, boardTheme } = useTheme();
  const [alternate, setAlternate] = useState(false);
  const preview = alternate ? themes.find(option => option.light !== theme.light) : undefined;
  const active = preview ?? theme;
  const mobile = useMediaQuery("(width < 64rem)");
  const [{ palette }] = useBoardPreferences(mobile);
  const board = matchBoard ? preview?.board ?? boardColors : (mobile ? mobilePalettes : palettes)[palette];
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
        <LearnHeroes />
        <section aria-labelledby="experiments-title">
          <div className={s.heading}>
            <div>
              <h1 id="experiments-title"><span>01</span> Experiments</h1>
              <p>Load an endgame or move pieces on the attack map to compare positions.</p>
            </div>
            <a href="#board-demo">3D pieces <ArrowDown /></a>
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
        <BoardDemo board={board} texture={matchBoard && !preview ? boardTheme?.texture : undefined} />
        <footer className={s.foot}>
          <nav className="mb-2 flex flex-wrap justify-center gap-6" aria-label="Bot galleries">
            <Link href="/test/forest">Forest bots →</Link>
            <Link href="/test/reef">Reef bots →</Link>
          </nav>
          <p>These previews are local to this page. Your analysis and saved games stay unchanged.</p>
        </footer>
      </div>
    </main>
  );
}
