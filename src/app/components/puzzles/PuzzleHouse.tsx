"use client";

import { Check, Lock, Star } from "lucide-react";
import type { VillagePuzzle } from "@/types/puzzle";

interface PuzzleHouseProps {
  entry: VillagePuzzle;
  active: boolean;
  onClick: () => void;
}

export default function PuzzleHouse({
  entry,
  active,
  onClick,
}: PuzzleHouseProps) {
  const completed = entry.status === "completed";
  const locked = entry.status === "locked";
  const label = completed ? "Replay" : locked ? "Locked" : "Continue";
  const Icon = completed ? Check : locked ? Lock : Star;
  const color = completed
    ? "text-emerald-300"
    : locked
      ? "text-purple/70"
      : "text-gold";

  return (
    <button
      type="button"
      disabled={locked}
      onClick={onClick}
      aria-current={active ? "step" : undefined}
      aria-label={`House ${entry.position + 1}, ${completed ? "completed, replay" : label}${entry.personal ? ", your game, estimated rating " + entry.rating : entry.rating > 0 ? ", rating " + entry.rating : ""}`}
      className={`group relative flex w-36 shrink-0 flex-col items-center rounded-2xl disabled:cursor-not-allowed ${color}`}
    >
      {active && (
        <span
          aria-hidden
          className="absolute top-2 size-24 rounded-full bg-gold/20 blur-2xl"
        />
      )}
      <svg
        aria-hidden
        viewBox="0 0 144 112"
        className={`relative w-36 drop-shadow-lg motion-safe:transition-transform ${locked ? "opacity-75" : "motion-safe:group-hover:-translate-y-1"}`}
      >
        <ellipse cx="72" cy="96" rx="62" ry="13" fill="#100b19" opacity=".7" />
        <path d="M12 90 60 76 133 83 83 106Z" fill="#362942" stroke="#554264" />
        <path
          d="M100 24V8h12v27"
          fill="#594263"
          stroke="#241b32"
          strokeWidth="2"
        />
        <path d="M98 8h16" stroke="#ad8a8e" strokeWidth="4" />
        <path d="M30 53 59 21 89 54V99L30 90Z" fill="#49354f" />
        <path d="M89 54 120 45V89L89 99Z" fill="#271f37" />
        <path
          d="M30 53 59 21 89 54V99L30 90Z"
          fill="currentColor"
          opacity=".19"
        />
        <path d="M17 55 57 10 94 61 86 62 57 25 26 57Z" fill="currentColor" />
        <path d="M57 10 94 61 130 49 96 9Z" fill="currentColor" />
        <path d="M57 10 94 61 130 49 96 9Z" fill="#24152f" opacity=".38" />
        <path
          d="M67 23 105 20 M76 35 113 31 M85 48 122 40"
          fill="none"
          stroke="#281d30"
          strokeOpacity=".32"
          strokeWidth="2"
        />
        <path
          d="M48 92V73a12 12 0 0 1 24 0v23Z"
          fill="#241a30"
          stroke="#b68a69"
          strokeWidth="2"
        />
        <circle cx="66" cy="81" r="1.7" fill="#f5df91" />
        <g
          fill={locked ? "#4b415c" : "#ffdc85"}
          stroke="#37263c"
          strokeWidth="2"
        >
          <circle cx="58" cy="46" r="7" />
          <path d="M97 66 113 61V79L97 84Z" />
          <path d="M58 39V53M51 46H65M105 63V82M97 75L113 70" fill="none" />
        </g>
        <path d="M39 94 72 98 64 103 32 98Z" fill="#94777a" />
        <path d="M8 87 18 62 28 89Z M115 90 127 61 139 88Z" fill="#486459" />
        <path d="M11 76 18 53 26 78Z M118 77 127 51 136 75Z" fill="#638577" />
      </svg>
      <span className="absolute right-0 top-0 grid size-7 place-items-center rounded-full border border-current bg-background">
        <Icon size={15} aria-hidden />
      </span>
      <span
        className={`relative mt-1 w-full rounded-xl border bg-[#171020] px-2 py-2 text-xs ${active ? "border-gold/70" : "border-border"}`}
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
