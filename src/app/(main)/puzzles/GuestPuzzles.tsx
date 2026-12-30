"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Lightbulb, RotateCcw } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { getPuzzleDateKey } from "@/backend/lib/puzzles/puzzleApi";
import { playStep, practicePuzzle, type Tactic as GuestPuzzle } from "@/lib/tactics";
import pack from "./guestPack.json";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-primary disabled:opacity-50";
const primary = button + " bg-primary! text-primary-foreground";
const themes: Record<string,string> = { mateIn1: "Mate in one", mateIn2: "Mate in two", hangingPiece: "Hanging piece", discoveredAttack: "Discovered attack" };

export default function GuestPuzzles() {
  const practice = useSearchParams().get("tab") === "practice";
  const [index, choose] = useState(0);
  return <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:p-8">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-bold">{practice ? "Guest Puzzle Pack" : "Daily puzzle"}</h1>
      <div className="flex gap-2">
        <Link className={!practice ? primary : button} href="/puzzles?tab=daily">Daily</Link>
        <Link className={practice ? primary : button} href="/puzzles?tab=practice">Practice</Link>
      </div>
    </header>
    {practice ? <PuzzleBoard key={index} puzzle={practicePuzzle(pack[index])} index={index} choose={choose}/> : <Daily />}
  </div>;
}

function Daily() {
  const [daily, show] = useState<GuestPuzzle | null>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const date = getPuzzleDateKey();
    fetch("/api/public/daily/" + date, { credentials: "omit", signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (!signal.aborted) show(data); })
      .catch(() => { if (!signal.aborted) show(null); });
    return () => controller.abort();
  }, []);
  if (daily === undefined) return <p role="status">Loading today’s puzzle…</p>;
  if (!daily) return <div className="space-y-4 rounded-2xl border border-border bg-surface p-6">
    <p>Today’s puzzle is unavailable. You can still solve the {pack.length} practice puzzles.</p>
    <Link className={primary} href="/puzzles?tab=practice">Open Guest Puzzle Pack</Link>
  </div>;
  return <PuzzleBoard puzzle={daily}/>;
}

function PuzzleBoard({ puzzle, index, choose }: { puzzle: GuestPuzzle; index?: number; choose?: (n: number) => void }) {
  const { prompt } = useGuest();
  const initial = { fen: puzzle.fen, lastMove: puzzle.lastMove, step: 0 };
  const [position, update] = useState(initial);
  const [hint, reveal] = useState(0);
  const [wrong, retry] = useState(false);
  const expected = puzzle.solution[position.step];
  const solved = !expected;
  const white = puzzle.fen.split(" ")[1] === "w";
  const entry = index === undefined ? null : pack[index];
  const last = index === pack.length - 1;
  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
    <div className="mx-auto w-full max-w-[min(36rem,72dvh)]">
      <ChessBoard position={position.fen} lastMove={position.lastMove} boardOrientation={white ? "white" : "black"}
        isDraggable={!solved} showAccuracy={position.step > 0} enableToT solved={solved}
        hintSquares={hint && expected ? {from: expected.slice(0,2), to: hint > 1 ? expected.slice(2,4) : undefined} : null}
        onPieceDrop={(from,to,promotion) => {
          if (solved) return false;
          try {
            const next = playStep(puzzle, position.fen, position.step, from + to + (promotion ?? ""));
            if (!next) { retry(true); return false; }
            update(next);
            reveal(0);
            retry(false);
            return true;
          } catch { return false; }
        }}/>
    </div>
    <aside className="grid gap-4 rounded-2xl border border-border bg-surface p-5">
      {entry && <p className="text-sm font-semibold capitalize text-primary">{(index ?? 0)+1} / {pack.length} · {themes[entry.theme] ?? entry.theme}</p>}
      <h2 className="text-xl font-bold" role="status">{solved ? "Puzzle solved!" : wrong ? "Try another move" :
        position.step ? "Correct! Keep going" : white ? "White to move" : "Black to move"}</h2>
      <div className="flex flex-wrap gap-2">
        <button className={button} onClick={() => { update(initial); retry(false); reveal(0); }}><RotateCcw size={16}/> Retry</button>
        <button className={button} disabled={solved || hint >= 2} onClick={() => reveal(hint + 1)}><Lightbulb size={16}/> Hint</button>
      </div>
      {index !== undefined && choose && <>
        <div className="grid grid-cols-8 gap-1">{pack.map(({id}, n) => <button key={id} aria-pressed={n === index}
          className="rounded-md bg-surface-elevated py-2 text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground" onClick={() => choose(n)}>{n+1}</button>)}</div>
        <button className={button} onClick={() => choose((index + 1) % pack.length)}>{last ? "Replay pack" : "Next puzzle"}</button>
      </>}
      <Link className="text-sm text-primary" href={{pathname:"/analysis", query:{fen:position.fen,side:white?"white":"black"}}}>Analyze position →</Link>
      <p className="border-t border-border pt-4 text-xs text-muted">Puzzle from Lichess · Guest results aren’t saved.</p>
      <button className={primary} onClick={() => prompt("progress")}>{entry ? "Unlock personalized practice" : "Log in to track progress"}</button>
    </aside>
  </div>;
}
