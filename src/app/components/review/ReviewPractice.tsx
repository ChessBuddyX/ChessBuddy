"use client";

import axios from "axios";
import { refreshPractice } from "@/app/hooks/review/verifyPuzzles";
import Link from "next/link";
import { useState } from "react";
import type { ReviewSide } from "@/types/game-review";

interface Props {
  gameId: string;
  title?: string;
  side?: ReviewSide;
  count?: number;
  onSaved: (side: ReviewSide, count: number) => void;
}

export default function ReviewPractice({ gameId, title, side, count, onSaved }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);

  async function generate(playerColor: ReviewSide) {
    setBusy(true);
    setError("");
    try {
      const { data } = await refreshPractice(gameId, playerColor);
      setChecked(true);
      onSaved(playerColor, data.summary.candidates);
    } catch (err) {
      setError(axios.isAxiosError(err) && err.response?.data?.message || "Could not generate puzzles. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  if (side === "study") return <p className="text-sm text-muted">Study only · Excluded from practice and personal statistics.</p>;
  return (
    <div className="flex flex-col items-start gap-2 border-t border-border py-3 text-sm">
      {!side ? <>
        <span>{title && <strong>{title} · </strong>}Choose your side to create puzzles from saved moves.</span>
        <div className="grid w-full grid-cols-3 gap-1">{(["white", "black", "study"] as const).map((choice) => (
          <button type="button" key={choice} disabled={busy} onClick={() => generate(choice)}
            className="cursor-pointer rounded-lg bg-surface-elevated min-h-11 px-1 py-2 font-semibold text-purple capitalize disabled:opacity-50">
            {choice === "study" ? "Study only" : choice}
          </button>
        ))}</div>
      </> : count ? <>
        <span>{count} {count === 1 ? "puzzle" : "puzzles"} from your moves as {side === "white" ? "White" : "Black"}</span>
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
