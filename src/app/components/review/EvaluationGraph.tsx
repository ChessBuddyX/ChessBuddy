"use client";

import { useState } from "react";
import type { GameReviewMove } from "@/types/game-review";
import { palette } from "./classification";

export type EvaluationGraphMove = Pick<GameReviewMove,
  "nodeId" | "ply" | "classification" | "evaluationBeforeWhiteCp" | "evaluationAfterWhiteCp"
> & { notation?: string };

interface Props {
  moves: EvaluationGraphMove[];
  currentNodeId: string;
  onSelectMove: (nodeId: string, ply: number) => void;
}

function describe(move: EvaluationGraphMove) {
  const cp = move.evaluationAfterWhiteCp;
  const label = move.notation ?? Math.ceil(move.ply / 2) + (move.ply % 2 ? ". White" : "… Black");
  const score = label.endsWith("#") || Math.abs(cp) === 10000 ? "Checkmate" : (cp > 0 ? "+" : "") + (cp / 100).toFixed(2);
  return label + " · " + move.classification + " · " + score;
}

export default function EvaluationGraph({ moves, currentNodeId, onSelectMove }: Props) {
  const [hover, setHover] = useState<number>();
  const selected = moves.findIndex(move => move.nodeId === currentNodeId);
  const last = moves.length - 1;
  if (last < 0) return <p>No evaluations recorded.</p>;

  const active = hover ?? selected;
  const x = (i: number) => last ? i * 100 / last : 50;
  const y = (i: number) => 50 - Math.max(-1000, Math.min(1000, moves[i].evaluationAfterWhiteCp)) / 20;
  const points = moves.map((_, i) => x(i) + "," + y(i)).join(" ");
  function jump(index: number) {
    const move = moves[index];
    setHover(undefined);
    if (move?.nodeId) onSelectMove(move.nodeId, move.ply);
  }
  function indexAt(event: React.MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(last, Math.round(last * (event.clientX - rect.left) / rect.width)));
  }
  const keys: Record<string, number> = {
    ArrowRight: selected + 1, ArrowLeft: selected - 1, ArrowUp: selected + 1,
    ArrowDown: selected - 1, Home: 0, End: last,
  };
  return <section className="space-y-3 py-2 text-xs">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <h3 className="text-sm font-semibold">Evaluation</h3>
      <span className="text-muted">White ↑ · Black ↓</span>
    </div>
    <p className="min-h-10 tabular-nums" aria-live="polite">
      {moves[active] ? describe(moves[active]) : "Select a move or use the arrow keys."}
    </p>
    <div className="relative ml-8 mr-2">
      {[5, 0, -5].map(n => <span key={n} className="absolute right-full mr-2 -translate-y-1/2 whitespace-nowrap text-muted" style={{ top: (50-n*5)+"%" }}>{n > 0 ? "+" : ""}{n}</span>)}
      <div role="slider" aria-label="Game evaluation by move" aria-valuemin={selected < 0 ? 0 : 1} aria-valuemax={moves.length}
        aria-valuenow={selected+1} aria-valuetext={selected < 0 ? "Outside reviewed moves" : describe(moves[selected])}
        tabIndex={0} className="relative h-36 cursor-crosshair touch-pan-y rounded-md bg-surface-elevated outline-offset-4 focus-visible:outline-2 focus-visible:outline-gold"
        onPointerMove={event => { if (event.pointerType === "mouse") setHover(indexAt(event)); }} onMouseLeave={() => setHover(undefined)}
        onClick={event => jump(indexAt(event))}
        onKeyDown={event => {
          if (Object.hasOwn(keys, event.key)) {
            event.preventDefault();
            event.stopPropagation();
            jump(keys[event.key]);
          }
        }}>
        <svg aria-hidden="true" className="pointer-events-none absolute size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0 25H100 M0 75H100" stroke="var(--muted)" strokeOpacity=".4" strokeDasharray="3 4" vectorEffect="non-scaling-stroke"/>
          <path d="M0 50H100" stroke="var(--muted)" vectorEffect="non-scaling-stroke"/>
          <polygon points={"0,100 0,"+y(0)+" "+points+" 100,"+y(last)+" 100,100"} fill="var(--purple)" opacity=".22"/>
          <polyline points={points} stroke="var(--purple)" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
        </svg>
        {moves.map((move,i) => {
          const current = i === selected;
          const highlight = i === active || current;
          if (!highlight && (!["blunder","mistake","brilliant"].includes(move.classification) || last > 50)) return null;
          return <span key={move.ply} className="pointer-events-none absolute inset-y-0" style={{left:x(i)+"%"}}>
            {highlight && <span className={"absolute h-full border-l-2 " + (current ? "border-foreground" : "border-dashed border-muted")}/>}
            <span className={"absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-surface " + (highlight ? "size-3 ring-2" : "size-1.5 ring-1")}
              style={{top:y(i)+"%", background:palette[move.classification]}}/>
          </span>;
        })}
      </div>
      <div className="mt-2 flex justify-between text-muted">
        {[...new Set([0,Math.floor(last/2),last])].map(i => <span key={i}>{moves[i].notation?.split(" ")[0] ?? Math.ceil(moves[i].ply/2) + (moves[i].ply%2 ? "." : "…")}</span>)}
      </div>
    </div>
    <p className="text-muted">White’s score in pawns · Plot capped at ±10</p>
    {last <= 50 && <div className="flex flex-wrap gap-3">{(["brilliant","mistake","blunder"] as const).map(key =>
      <span key={key} className="capitalize"><i className="mr-1 inline-block size-2 rounded-full" style={{background:palette[key]}}/>{key}</span>)}</div>}
    <div className="flex gap-2">
      <button className="cb-tool flex-1" disabled={selected <= 0} onClick={() => jump(selected-1)}>Previous move</button>
      <button className="cb-tool flex-1" disabled={selected >= last} onClick={() => jump(selected+1)}>Next move</button>
    </div>
  </section>;
}
