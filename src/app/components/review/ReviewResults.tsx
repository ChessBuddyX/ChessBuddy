import { useState } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import type { GameReviewSummary, ReviewGraphMove } from "@/app/hooks/review/useGameReview";
import { CLASSIFICATIONS, type MoveClassification } from "@/types/game-review";
import { reviewName } from "@/backend/lib/game-review/config";
import EvaluationGraph from "./EvaluationGraph";
import { palette, meanings } from "./classification";

type Move = ReviewGraphMove & { notation?: string; before?: string; side: "white" | "black" };
type Filter = MoveClassification | "errors" | "all";
type Props = {
  gameId: string;
  names?: { white?: string; black?: string };
  review: GameReviewSummary;
  moves: Move[];
  current: string;
  jump: (id: string) => void;
};

function bestMove(move: Move) {
  if (!move.before || !move.bestMoveUci) return move.bestMoveUci;
  try { return new Chess(move.before).move(move.bestMoveUci).san; }
  catch { return move.bestMoveUci; }
}

export default function ReviewResults({ gameId, names, review, moves, current, jump }: Props) {
  const [side, setSide] = useState("both");
  const [filter, setFilter] = useState<Filter>("errors");
  const [showEmpty, setShowEmpty] = useState(false);
  const sides = ["white", "black"] as const;
  const matches = moves.filter(m => m.nodeId && (side === "both" || m.side === side) &&
    (filter === "all" || (filter === "errors" ? ["mistake","blunder","inaccuracy"].includes(m.classification) : m.classification === filter)));
  const ply = moves.find(m => m.nodeId === current)?.ply ?? 0;
  const active = matches.findIndex(m => m.nodeId === current);
  const selected = matches[active];
  const next = matches.find(m => m.ply > ply);
  const previous = matches.findLast(m => m.ply < ply);
  const total = (color: typeof sides[number]) => moves.filter(m => m.side === color).length;
  const chosen = review.playerColor;
  const categories = CLASSIFICATIONS.filter(key => showEmpty || review.white.counts[key] || review.black.counts[key]);
  return <>
    <div className="sticky top-0 z-10 space-y-2 border-b border-border bg-surface py-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="font-semibold">{reviewName(review.depth)} review</h2>
        <span className="text-xs text-muted">Depth {review.depth} · {moves.length} half-moves</span>
      </div>
      <nav className="flex flex-wrap items-center gap-3 text-xs font-semibold">
        <Link href={"/games/"+gameId+"/review"} className="rounded-lg bg-primary px-3 py-2.5 text-primary-foreground">Detailed report →</Link>
        {["Moves","Graph","Counts"].map(label => <button key={label} onClick={e => {
          e.currentTarget.closest(".review-panel")?.querySelector('[data-section="'+label+'"]')?.scrollIntoView({block:"start"});
        }}>{label}</button>)}
      </nav>
    </div>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-3">
      {sides.map(color => {
        const value = review[color].accuracy;
        return <div key={color} className="min-w-0">
          <p className="text-xs capitalize">{color}{chosen === color && <b className="text-purple"> · You</b>}</p>
          {names?.[color] && <p className="break-words text-xs text-muted">{names[color]}</p>}
          <strong className={"text-xl tabular-nums " + (value > review[color === "white" ? "black" : "white"].accuracy ? "text-green" : "")}>{value.toFixed(1)}%</strong>
          <p className="text-xs text-muted">Accuracy</p>
          <div className="mt-2 h-1.5 rounded-full bg-border"><div className="h-full rounded-full bg-purple" style={{width:value+"%"}}/></div>
        </div>;
      })}
    </div>
    <section data-section="Moves" className="space-y-3 border-y border-border py-4">
      <h3 className="font-semibold">Review moves</h3>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Player" value={side} onChange={e => setSide(e.target.value)}>
          <option value="both">Both sides</option><option value="white">White</option><option value="black">Black</option>
        </select>
        <select aria-label="Move quality" value={filter} onChange={e => setFilter(e.target.value as Filter)}>
          <option value="errors">All errors</option><option value="all">All moves</option>
          {CLASSIFICATIONS.map(key => <option key={key} value={key}>{key}</option>)}
        </select>
      </div>
      {!matches.length ? <p role="status" className="text-green">{filter === "errors" ? "No inaccuracies, mistakes or blunders here." : "No matching moves."}</p> :
        <>
          <div aria-live="polite" className="space-y-1 text-sm">
            {selected ? <>
              <p>{active+1} of {matches.length} · <span className="capitalize">{selected.side}</span> · <b>{selected.notation}</b></p>
              <p className="font-semibold capitalize" style={{color:palette[selected.classification]}}>{selected.classification}</p>
              {selected.bestMoveUci && <p>Best move <b>{bestMove(selected)}</b></p>}
              {selected.expectedPointsLoss != null && <p className="text-muted">Expected score lost · {(100*selected.expectedPointsLoss).toFixed(1)} pts</p>}
              <p>{selected.mistakeExplanation || meanings[selected.classification]}</p>
            </> : <p>{matches.length} matching {matches.length === 1 ? "move" : "moves"} · Navigate from the current position.</p>}
          </div>
          <div className="flex gap-2">
            <button className="cb-tool flex-1" disabled={!previous} onClick={() => previous && jump(previous.nodeId)}>Previous</button>
            <button className="flex-1 rounded-lg bg-primary font-semibold text-primary-foreground" onClick={() => jump((next ?? matches[0]).nodeId)}>
              {next ? "Next" : "First move"}
            </button>
          </div>
        </>}
    </section>
    <div data-section="Graph"><EvaluationGraph moves={moves} currentNodeId={current} onSelectMove={jump}/></div>
    <section data-section="Counts" className="border-t border-border pt-4">
      <table className="w-full text-right text-xs tabular-nums">
        <caption className="mb-2 text-left text-sm font-semibold">Move quality</caption>
        <thead><tr><th className="text-left">Jump to first</th>{sides.map(color =>
          <th key={color} className="capitalize">{color}{chosen === color && " (you)"}</th>)}</tr></thead>
        <tbody>{categories.map(key => <tr key={key} className="border-b border-border">
          <th className="py-2 text-left font-medium"><span className="capitalize" style={{color:palette[key]}}>{key}</span>
            <span className="block max-w-36 text-muted">{meanings[key]}</span></th>
          {sides.map(color => {
            const count = review[color].counts[key];
            const first = moves.find(m => m.side === color && m.classification === key && m.nodeId);
            return <td key={color}>{first ? <button className="min-w-11 underline" aria-label={"Review "+color+" "+key+" moves"} onClick={e => {
              setSide(color); setFilter(key); jump(first.nodeId);
              e.currentTarget.closest(".review-panel")?.querySelector('[data-section="Moves"]')?.scrollIntoView({block:"start"});
            }}>{count}<span className="block text-muted">{Math.round(count*100/total(color))}%</span></button> : <span className="opacity-60">{count}</span>}</td>;
          })}
        </tr>)}</tbody>
        <tfoot><tr><th className="pt-3 text-left">Total</th>{sides.map(color => <td key={color}>{total(color)}</td>)}</tr></tfoot>
      </table>
      <button className="text-purple" aria-pressed={showEmpty} onClick={() => setShowEmpty(!showEmpty)}>{showEmpty ? "Hide empty categories" : "Show all categories"}</button>
    </section>
  </>;
}
