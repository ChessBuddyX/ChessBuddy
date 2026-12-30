"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ArrowDown, ChessKnight, Moon, Sun } from "lucide-react";
import { useTheme } from "../useTheme";
import { palettes, themes } from "../themes";
import { mobilePalettes, useBoardPreferences } from "../components/chess/BoardSettings";
import { useMediaQuery } from "../hooks/useMediaQuery";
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
        <BoardDemo board={board} texture={matchBoard && !preview ? boardTheme?.texture : undefined} />
        <footer className={s.foot}>
          <Link href="/test/reef">Explore the bot gallery →</Link>
          <p>These previews are local to this page. Your analysis and saved games stay unchanged.</p>
        </footer>
      </div>
    </main>
  );
}
