"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Castle, Cog, Crown, Gem, Orbit, Sparkles, X } from "lucide-react";
import { PuzzleHouseArt } from "./PuzzleHouseArt";
import { palette, VillageScenery } from "./VillageScenery";
import type { Chapter, VillageLevel } from "./village";
import { chapterThemes } from "@/app/themes";
import styles from "./VillageCard.module.css";

const crests = { I: Castle, II: Gem, III: Cog, IV: Orbit, V: Crown };

export function ChapterBadge({ chapter, compact, locked }: { chapter: Chapter; compact?: boolean; locked?: boolean }) {
  const Icon = crests[chapter.number];
  const theme = chapterThemes.find(t => t.chapter === chapter.number)!;
  const gold = useId();
  return (
    <span className={styles.badge} data-badge={chapter.number} data-locked={locked} data-compact={compact}>
      <svg viewBox="0 0 144 144" className={styles.crest} aria-hidden>
        <defs>
          <linearGradient id={gold} x2=".32" y2="1">
            <stop stopColor="#ffeba8" /><stop offset=".45" stopColor={theme.trim} />
            <stop offset=".58" stopColor="#fff4bc" /><stop offset="1" stopColor="#cd8148" />
          </linearGradient>
        </defs>
        <g fill={`url(#${gold})`} stroke={theme.ebony[1]} strokeWidth="2" strokeLinejoin="round">
          {[1, -1].map(direction => (
            <g key={direction} transform={`translate(72 0) scale(${direction} 1)`}>
              <path d="M-32 71 -8 89 -19 139 -31 120 -53 127Z" fill={theme.board[1]} />
              <path d="M-40 118 -26 88" stroke={theme.trim} strokeWidth="4" />
              <path d="M-34 48Q-51 53 -68 34Q-67 62 -47 68L-65 64Q-58 85 -39 85L-54 86Q-45 99 -21 96Z" />
            </g>
          ))}
          <path d="M72 13 116 34 116 68Q116 99 72 116Q28 99 28 68V34Z" />
          <path d="M72 22 107 39 107 68Q107 91 72 107Q37 91 37 68V39Z" fill={theme.ebony[0]} />
          <path d="M49 29 45 8 61 18 72 2 83 18 99 8 95 29Z" />
          <path d="M72 10 78 18 72 25 66 18Z" fill={theme.jewel} />
        </g>
        <Icon x={51} y={36} width={42} height={42} strokeWidth="1.7" stroke="#ffe39c" />
        <text x={72} y={94} fill="#ffe6b1" fontSize="16" textAnchor="middle">{chapter.number}</text>
      </svg>
      {compact && <span><small>Chapter {chapter.number} badge</small><strong>Conquered {chapter.title}</strong></span>}
    </span>
  );
}

function UnlockSeal() {
  return <span className={styles.seal} aria-hidden>
    <svg viewBox="0 0 56 64" stroke="#ffe5a0" fill="none">
      <path className={styles.shackle} d="M14 30V19a14 14 0 0 1 28 0v11" strokeWidth="6" strokeLinecap="round" />
      <rect x="5" y="26" width="46" height="34" rx="8" fill="#eeb969" strokeWidth="3" />
      <circle cx="28" cy="41" r="5" fill="#332338" stroke="none" />
      <path d="M28 41V50" stroke="#332338" strokeWidth="5" strokeLinecap="round" />
    </svg>
  </span>;
}

type CardProps = {
  level: VillageLevel;
  rarity: "Common" | "Unlocked";
  compact?: boolean;
  reveal?: boolean;
  gallery?: boolean;
};

export function VillageCard({ level, rarity, compact, reveal, gallery }: CardProps) {
  const introduction = rarity === "Unlocked";
  return (
    <span className={styles.card} style={palette(level)} data-rarity={rarity} data-gallery={gallery} data-compact={compact} data-reveal={reveal}>
      <span className={styles.picture}>
        <VillageScenery level={level} />
        <span className={styles.halo} />
        <PuzzleHouseArt index={level.number - 1} status={introduction ? "Continue" : "Completed"} className={styles.house} />
        {reveal && <UnlockSeal />}
      </span>
      <span className={styles.copy}>
        <span className={styles.rarity}>
          <Sparkles size={13} aria-hidden />
          {introduction ? "Level " + level.number : `Common · Level ${level.number}`}
        </span>
        <strong>{level.name}</strong>
        {!gallery && <span className={styles.sentence}>
          {introduction ? level.chapter.description : level.achievement}
        </span>}
      </span>
    </span>
  );
}

export function CardDialog({ title, children, onDismiss, wide }: {
  title: string;
  children: ReactNode;
  onDismiss: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog className={styles.dialog} ref={ref} onCancel={onDismiss} aria-labelledby="reward-title" data-wide={wide}>
      <button type="button" className={styles.close} aria-label="Close" onClick={onDismiss}><X size={19} /></button>
      <h2 id="reward-title">{title}</h2>
      {children}
    </dialog>
  );
}
