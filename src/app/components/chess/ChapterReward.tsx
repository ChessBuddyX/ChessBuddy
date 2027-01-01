"use client";

import { useAccess } from "@/app/AccessSession";
import { allowed } from "@/lib/developer";
import { Check, Lock } from "lucide-react";
import { chapterThemes, type ChapterTheme } from "@/app/themes";
import { useTheme } from "@/app/useTheme";
import { chapters } from "../puzzles/village";
import { ChapterPiece } from "./ChapterPieces";

export function ChapterPreview({ theme, compact }: { theme: ChapterTheme; compact?: boolean }) {
  const pieces = compact ? ["N", "K", "P"] as const : ["R", "N", "B", "Q", "K", "P"] as const;
  return (
    <div aria-hidden className={`grid overflow-hidden rounded-lg ${compact ? "w-20 shrink-0 grid-cols-3" : "grid-cols-6"}`}>
      {[false, true].map(white => pieces.map((kind, i) => (
        <div key={String(white) + kind} className="aspect-square" style={{
          backgroundColor: theme.board[(i + Number(white)) % 2],
          backgroundImage: theme.texture,
        }}>
          <ChapterPiece theme={theme} kind={kind} white={white} />
        </div>
      )))}
    </div>
  );
}

type Chapter = (typeof chapters)[number];

export function ChapterReward({ chapter, locked = false, compact = false }: {
  chapter: Chapter;
  locked?: boolean;
  compact?: boolean;
}) {
  const access = useAccess();
  const limited = access?.limited;
  const { chapterTheme, boardTheme, pieceTheme, setBoardTheme, setChapterTheme, setPieceTheme, preferences, completed } = useTheme();
  const theme = chapterThemes.find(item => item.chapter === chapter.number)!;
  const choices = [
    { label: "Theme", active: chapterTheme === theme, select: setChapterTheme },
    { label: "Board", active: boardTheme === theme, select: setBoardTheme },
    { label: "Pieces", active: pieceTheme === theme, select: setPieceTheme },
  ].filter(choice => !compact || choice.label !== "Board").map(choice => ({ ...choice, enabled: allowed(preferences,
    (choice.label === "Pieces" ? "piece" : choice.label.toLowerCase()) + "-" + theme.chapter,
    access?.hasFullAccess || (completed === undefined ? !locked : completed >= chapter.last)) }));
  return (
    <div className={`rounded-xl border border-border bg-surface-elevated text-left ${compact ? "flex items-center gap-3 p-2" : "space-y-3 p-3"}`}>
      <ChapterPreview theme={theme} compact={compact} />
      <div className={compact ? "min-w-0 flex-1 space-y-1" : "space-y-3"}>
        <div>
          <strong className="block text-sm leading-tight">{theme.name}</strong>
          {!compact && <span className="mt-1 block text-xs text-muted">Chapter {chapter.number} · {chapter.title}</span>}
        </div>
        {limited || choices.every(choice => !choice.enabled) ? (
          <button type="button" disabled aria-label={limited ? theme.name + " locked" : `${theme.name} unlocks after Level ${chapter.last}`}
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-background text-xs font-semibold text-muted">
            <Lock size={13} /> {limited ? "Locked" : "Clear Level " + chapter.last}
          </button>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {choices.map(({ label, active, select, enabled }) => (
              <button key={label} disabled={!access || !enabled} type="button" aria-pressed={active}
                aria-label={`${active ? "Unequip" : "Equip"} ${theme.name} ${label.toLowerCase()}`}
                onClick={() => select(active ? undefined : theme)}
                className="inline-flex flex-1 px-1 disabled:cursor-not-allowed disabled:opacity-50 min-h-10 cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:border-gold aria-pressed:border-green/60 aria-pressed:bg-green/10 aria-pressed:text-green">
                {!enabled ? <Lock size={12}/> : active && <Check size={13} />}{label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
