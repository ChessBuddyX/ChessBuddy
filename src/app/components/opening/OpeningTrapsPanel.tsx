"use client";

import { useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, Lightbulb, Play, RotateCcw } from "lucide-react";
import css from "./OpeningPanels.module.css";

import type { OpeningTrap } from "@/backend/lib/openings/openingTraps";

export interface ActiveTrapItem extends OpeningTrap {
  /** Present for dynamic traps generated from Stockfish mistake scans. */
  customStartFen?: string;
  customLastMove?: { from: string; to: string };
  /** Highlights traps aligned with the currently selected variation. */
  matchesVariation?: boolean;
}

interface OpeningTrapsPanelProps {
  openingName: string;
  traps: ActiveTrapItem[];
  activeTrap: ActiveTrapItem | null;
  stepIndex: number;
  onCloseTrap: () => void;
  trapStatus: string;
  trapOutcome: "idle" | "playing" | "solved";
  hasWrongMove: boolean;
  isWaitingOpponent: boolean;
  hintLevel: "none" | "piece" | "move";
  solvedTrapIds: string[];
  onStartTrap: (trap: ActiveTrapItem) => void;
  onRetryTrap: () => void;
  onHintTrap: () => void;
  onRevealTrapMove: () => void;
}

export default function OpeningTrapsPanel({
  openingName,
  traps,
  activeTrap,
  stepIndex,
  onCloseTrap,
  trapStatus,
  trapOutcome,
  hasWrongMove,
  isWaitingOpponent,
  hintLevel,
  solvedTrapIds,
  onStartTrap,
  onRetryTrap,
  onHintTrap,
  onRevealTrapMove,
}: OpeningTrapsPanelProps) {
  const [filter, setFilter] = useState("All");
  const solved = new Set(solvedTrapIds);
  const count = traps.filter(t => solved.has(t.id)).length;
  const visible = traps.filter(t => filter === "All" || solved.has(t.id) === (filter === "Solved"));

  if (activeTrap) {
    return (
      <section className={css.panel} aria-label="Trap training">
        <button type="button" className={css.back} onClick={onCloseTrap}>
          <ArrowLeft size={15} /> Back to list
        </button>
        <div className={css.row}>
          <strong>{activeTrap.title}</strong>
          <b>{activeTrap.opponentMistakeSan}</b>
        </div>
        <div className={css.well}>
          <strong role="status" className={hasWrongMove ? css.warning : undefined}>{trapStatus}</strong>
          {trapOutcome === "playing" && stepIndex > 0 && (
            <code>{activeTrap.punishmentSan.slice(0, stepIndex).join(" ")}</code>
          )}
          {trapOutcome === "solved" && <>
            <code>{activeTrap.punishmentSan.join(" ")}</code>
            <p>{activeTrap.explanation}</p>
          </>}
        </div>
        <div className={css.actions}>
          <button type="button" onClick={onRetryTrap} disabled={isWaitingOpponent}>
            <RotateCcw size={14} />
            {hasWrongMove ? "Retry move" : trapOutcome === "solved" ? "Replay trap" : "Restart"}
          </button>
          {trapOutcome === "playing" && hintLevel !== "move" && (
            <button type="button" disabled={isWaitingOpponent}
              onClick={hintLevel === "piece" ? onRevealTrapMove : onHintTrap}>
              {hintLevel === "piece" ? <><Eye size={14} /> Reveal move</> : <><Lightbulb size={14} /> Hint</>}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className={css.panel} aria-label={`Trap practice in ${openingName}`}>
      <div className={css.row}>
        <strong>Trap practice</strong>
        <b>{count}/{traps.length} solved</b>
      </div>
      {!traps.length ? <p>Run the Stockfish scan in Stats to find traps in this position.</p> : <>
        <div className={css.segments} aria-hidden="true">
          {traps.map(t => <span key={t.id} data-done={solved.has(t.id)} />)}
        </div>
        <div role="group" aria-label="Filter traps" className={css.switch}>
          {["All", "Unsolved", "Solved"].map(name => (
            <button type="button" key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>
              {name}
            </button>
          ))}
        </div>
        {visible.map((trap, i) => {
          const done = solved.has(trap.id);
          return (
            <details className={css.disclosure} key={trap.id} open={i === 0}>
              <summary>{trap.title} · {trap.opponentMistakeSan}</summary>
              <div className={css.row}>
                <small>{trap.difficulty}</small>
                {done ? <b><CheckCircle2 size={14} /> Solved</b> :
                  trap.matchesVariation && <b>Current variation</b>}
              </div>
              <div className={css.tags}>
                {trap.motifs.map(motif => <span key={motif}>{motif}</span>)}
              </div>
              <p>Mistake · <b>{trap.opponentMistakeSan}</b></p>
              {done ? <>
                <code>{trap.punishmentSan.join(" ")}</code>
                <p>{trap.explanation}</p>
              </> : <p>Complete the line to unlock the tactical explanation.</p>}
              <button type="button" className={css.practice} onClick={() => onStartTrap(trap)}>
                <Play size={14} /> {done ? "Replay trap" : "Train this trap"}
              </button>
            </details>
          );
        })}
        {!visible.length && <p>{filter === "Solved" ? "Finish a trap to see it here." : "All traps solved."}</p>}
      </>}
    </section>
  );
}
