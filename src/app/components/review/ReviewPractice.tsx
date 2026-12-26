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

  if (side === "study") return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-purple/25 bg-purple/5 p-3 text-xs">
      {!side ? <>
        <span>{title && <strong>{title} · </strong>}Choose your side to create puzzles from saved moves.</span>
        {(["white", "black", "study"] as const).map((choice) => (
          <button type="button" key={choice} disabled={busy} onClick={() => generate(choice)}
            className="cursor-pointer rounded-lg bg-surface-elevated px-3 py-2 font-semibold text-purple capitalize disabled:opacity-50">
            {choice === "study" ? "Study only" : choice}
          </button>
        ))}
      </> : count ? <>
        <span>{count} {count === 1 ? "puzzle" : "puzzles"} from your moves as {side === "white" ? "White" : "Black"}</span>
        <Link href="/puzzles?tab=practice" className="font-semibold text-purple hover:underline">Open Practice →</Link>
      </> : <>
        <span>{checked ? "No qualifying missed moves found." : "No puzzles saved for this game."}</span>
        {!checked && <button type="button" disabled={busy} onClick={() => generate(side)}
          className="cursor-pointer font-semibold text-purple hover:underline">Check saved positions</button>}
      </>}
      <span role="status" className={error ? "text-red-300" : "text-muted"}>{busy ? "Checking positions…" : error}</span>
    </div>
  );
}
