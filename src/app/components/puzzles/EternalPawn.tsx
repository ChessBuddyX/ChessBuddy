"use client";

import { useState } from "react";
import { Crown, Lock, Sparkles } from "lucide-react";
import { chapterThemes } from "@/app/themes";
import { ChapterPiece } from "../chess/ChapterPieces";
import { chapters, levels, type Chapter } from "./village";
import styles from "./EternalPawn.module.css";

const lastChapter = chapters[chapters.length - 1];
const promise = "You began as the smallest piece on the board. You crossed every kingdom, survived every battle, and earned the right to become anything.";

export function PawnToken({ chapter, promoted = false }: { chapter: Chapter; promoted?: boolean }) {
  const theme = chapterThemes.find(t => t.chapter === chapter.number)!;
  return (
    <span className={styles.token} data-stage={promoted ? "queen" : chapter.number} aria-hidden>
      <ChapterPiece theme={theme} kind={promoted ? "Q" : "P"} white />
    </span>
  );
}

export function PawnJourney({ completed }: { completed: number }) {
  const finished = completed >= levels.length;
  const current = levels[completed]?.chapter ?? lastChapter;
  const [selected, setSelected] = useState<Chapter | null>(null);
  const stage = selected ?? current;
  const queen = finished && stage === lastChapter;
  return (
    <div className={styles.journey}>
      <div className={styles.steps} role="group" aria-label="Eternal Pawn transformations">
        {chapters.map(chapter => {
          const locked = completed < chapter.first - 1;
          const promoted = finished && chapter === lastChapter;
          return (
            <button key={chapter.number} type="button" disabled={locked}
              aria-label={`Chapter ${chapter.number}, ${promoted ? "Promoted queen" : chapter.pawn}${locked ? ", unlocks at Level " + chapter.first : ""}`}
              aria-pressed={stage === chapter} onClick={() => setSelected(chapter)}>
              <PawnToken chapter={chapter} promoted={promoted} />
              <span>{locked && <Lock size={11} />}{chapter.number}</span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        <strong>{queen ? "Promoted queen" : stage.pawn}</strong>
        <p>{queen ? "You reached the last rank. The shepherd’s promise has come true." : stage.story}</p>
      </div>
    </div>
  );
}

export function MythicCard({ animate = false }: { animate?: boolean }) {
  return (
    <span className={styles.mythic} data-rarity="Mythic" data-promote={animate}>
      <span className={styles.sky} aria-hidden>
        <span className={styles.rays} />
        <span className={styles.orbit} />
        <svg className={styles.constellations} viewBox="0 0 300 180">
          {[1, -1].map(direction => (
            <g key={direction} transform={`translate(150 90) scale(${direction} 1)`}>
              <path d="M-126 23 -90 -17 -126 -51 -68 -66 -43 -48 -24 -78" stroke="#ffe2a6" strokeOpacity=".36" fill="none" />
              <path d="M-121 28Q-89 64 -40 39L-69 78Q-117 66 -121 28Z" fill="#9162be" opacity=".14" />
              {[[-126,23],[-90,-17],[-126,-51],[-68,-66],[-43,-48],[-24,-78],[-85,57],[-109,36],[-108,3]].map(([x,y],i) => (
                <path key={i} d="M0 -8 2 -2 7 0 2 2 0 8 -2 2 -7 0 -2 -2Z"
                  transform={`translate(${x} ${y}) scale(${i % 3 === 0 ? 1 : .42})`} fill="#ffefb4" />
              ))}
            </g>
          ))}
        </svg>
        <span className={styles.pawn}><PawnToken chapter={lastChapter} /></span>
        <span className={styles.queen}><PawnToken chapter={lastChapter} promoted /></span>
        <span className={styles.burst} />
      </span>
      <span className={styles.text}>
        {animate && <span className={styles.prologue} aria-hidden>
          <span>The shepherd’s promise</span>
          “Even the smallest piece can become a queen.”
        </span>}
        <span className={styles.inscription}>
          <span><Sparkles size={13} /> Mythic · 260 houses <Sparkles size={13} /></span>
          <strong>The Eternal Pawn</strong>
          <span>“{promise}”</span>
          <Crown size={19} />
        </span>
      </span>
    </span>
  );
}
