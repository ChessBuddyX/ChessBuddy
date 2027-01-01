"use client";

import axios from "axios";
import { refreshActivity } from "@/app/AccessSession";
import { refreshPractice } from "@/app/hooks/review/verifyPuzzles";
import Link from "next/link";
import { memo, useState } from "react";
import type { ReviewSide } from "@/types/game-review";

interface Props {
  gameId: string;
  title?: string;
  side?: ReviewSide;
  allowSideChange?: boolean;
  count?: number;
  onSaved: (side: ReviewSide, count: number) => void;
}

function ReviewPractice({ gameId, title, side, count, allowSideChange = false, onSaved }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [checked, setChecked] = useState(false);

  async function generate(playerColor: ReviewSide) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await refreshPractice(gameId, playerColor);
      void refreshActivity();
      setChecked(true);
      setEditing(false);
      onSaved(playerColor, data.summary.candidates);
    } catch (err) {
      setError(axios.isAxiosError(err) && err.response?.data?.message || "Could not generate puzzles. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 border-t border-border py-3 text-sm">
      {side && <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <strong>{side === "study" ? "Study only" : side === "white" ? "Played as White" : "Played as Black"}</strong>
        {allowSideChange && <button type="button" disabled={busy} onClick={() => { setEditing(!editing); setError(""); }}
          className="min-h-11 cursor-pointer font-semibold text-purple hover:underline">
          {editing ? "Cancel" : "Change side"}
        </button>}
      </div>}
      {!side || (allowSideChange && editing) ? <>
        <span>{title && <strong>{title} · </strong>}Choose your side for personal stats and practice. Study only counts toward your Activity Map and streak.</span>
        <div className="grid w-full grid-cols-3 gap-1">{(["white", "black", "study"] as const).map((choice) => (
          <button type="button" key={choice} aria-pressed={choice === side} disabled={busy || choice === side} onClick={() => generate(choice)}
            className="cursor-pointer rounded-lg bg-surface-elevated min-h-11 px-1 py-2 font-semibold text-purple capitalize disabled:opacity-50">
            {choice === "study" ? "Study only" : choice === "white" ? "White" : "Black"}
          </button>
        ))}</div>
      </> : side === "study" ? <span className="text-muted">Counts toward your Activity Map and streak. Your performance, weaknesses and training stay unchanged.</span> : count ? <>
        <span>{count} {count === 1 ? "puzzle" : "puzzles"} from your moves</span>
        <Link href="/puzzles?tab=practice" className="rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground">Open Practice →</Link>
      </> : <>
        <span>{checked ? "No qualifying missed moves found." : "No puzzles saved for this game."}</span>
        {!checked && <button type="button" disabled={busy} onClick={() => generate(side)}
          className="cursor-pointer font-semibold text-purple hover:underline">Check saved positions</button>}
      </>}
      <span role="status" hidden={!busy && !error} className={error ? "text-red-300" : "text-muted"}>{busy ? "Checking positions…" : error}</span>
    </div>
  );
}

export default memo(ReviewPractice);
