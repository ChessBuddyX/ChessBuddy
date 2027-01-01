"use client";

import { Check, Lock, Star } from "lucide-react";
import type { VillagePuzzle, VillageStatus } from "@/types/puzzle";
import { PuzzleHouseArt, type Status } from "./PuzzleHouseArt";
import styles from "./Village.module.css";

export const artStatus: Record<VillageStatus, Status> = {
  locked: "Locked", unlocked: "Continue", completed: "Completed",
};

interface PuzzleHouseProps {
  entry: VillagePuzzle;
  level: number;
  onClick: () => void;
}

export default function PuzzleHouse({
  entry,
  level,
  onClick,
}: PuzzleHouseProps) {
  const active = entry.status === "unlocked";
  const completed = entry.status === "completed";
  const locked = entry.status === "locked" || entry.replayLocked;
  const label = locked ? "Locked" : completed ? "Replay" : "Continue";
  const Icon = locked ? Lock : completed ? Check : Star;
  const color = completed
    ? "text-green"
    : locked
      ? "text-muted"
      : "text-gold";

  return (
    <button
      type="button"
      disabled={locked}
      onClick={onClick}
      aria-current={active ? "step" : undefined}
      aria-label={`House ${entry.position + 1}, ${completed ? "completed, " + label.toLowerCase() : label}${entry.personal ? ", your game, estimated rating " + entry.rating : entry.rating > 0 ? ", rating " + entry.rating : ""}`}
      className={`${styles.house} flex w-36 shrink-0 flex-col items-center rounded-2xl disabled:cursor-not-allowed ${color}`}
    >
      <PuzzleHouseArt index={level - 1} status={artStatus[entry.status]} />
      <span className="absolute right-0 top-0 grid size-7 place-items-center rounded-full border border-current bg-background">
        <Icon size={15} aria-hidden />
      </span>
      <span
        className={`relative mt-1 w-full rounded-xl border bg-surface px-2 py-2 text-xs ${active ? "border-gold/70" : "border-border"}`}
      >
        <span className="block text-sm font-semibold text-foreground">
          House {entry.position + 1}
          {entry.personal && <span className="block text-xs text-purple">Your game</span>}
        </span>
        <span className={locked ? "text-muted" : "font-semibold"}>{label}</span>
        {entry.rating > 0 && (
          <span className="text-muted"> · {entry.personal && "~"}{entry.rating}</span>
        )}
      </span>
    </button>
  );
}
