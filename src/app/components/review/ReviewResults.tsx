import { useState } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import { ArrowUpRight, ChevronLeft, ChevronRight, ClipboardCheck } from "lucide-react";
import type { GameReviewSummary, ReviewGraphMove } from "@/app/hooks/review/useGameReview";
import { CLASSIFICATIONS, type MoveClassification } from "@/types/game-review";
import { reviewName } from "@/backend/lib/game-review/config";
import EvaluationGraph from "./EvaluationGraph";
import { palette, meanings } from "./classification";
import css from "./ReviewResults.module.css";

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

const views = ["Moves", "Graph", "Counts"] as const;
const sides = ["white", "black"] as const;

function bestMove(move: Move) {
  if (!move.before || !move.bestMoveUci) return move.bestMoveUci;
  try { return new Chess(move.before).move(move.bestMoveUci).san; }
  catch { return move.bestMoveUci; }
}

function matchesFilter(move: Move, side: string, filter: Filter) {
  if (!move.nodeId || (side !== "both" && move.side !== side)) return false;
  if (filter === "errors") return ["mistake", "blunder", "inaccuracy"].includes(move.classification);
  return filter === "all" || move.classification === filter;
}

export default function ReviewResults({ gameId, names, review, moves, current, jump }: Props) {
  const [view, setView] = useState<(typeof views)[number]>("Moves");
  const [side, setSide] = useState("both");
  const [filter, setFilter] = useState<Filter>("errors");
  const [showEmpty, setShowEmpty] = useState(false);
  const matches = moves.filter(move => matchesFilter(move, side, filter));
  const ply = moves.find(move => move.nodeId === current)?.ply ?? 0;
  const active = matches.findIndex(move => move.nodeId === current);
  const selected = matches[active];
  const next = matches.find(move => move.ply > ply);
  const previous = matches.findLast(move => move.ply < ply);
  const categories = CLASSIFICATIONS.filter(key => showEmpty || review.white.counts[key] || review.black.counts[key]);

  function changeFilter(color: string, quality: Filter) {
    setSide(color);
    setFilter(quality);
    const first = moves.find(move => matchesFilter(move, color, quality));
    if (first) jump(first.nodeId);
  }

  function selectGraphMove(id: string) {
    if (!matches.some(move => move.nodeId === id)) {
      setSide("both");
      setFilter("all");
    }
    jump(id);
  }

  return (
    <div className={css.inspector}>
      <header className={css.header}>
        <ClipboardCheck size={19} aria-hidden />
        <div>
          <h2>{reviewName(review.depth)} review</h2>
          <p>Depth {review.depth} · {moves.length} half-moves</p>
        </div>
        <Link href={`/games/${gameId}/review`} title="Detailed report" aria-label="Detailed report">
          <span>Report</span><ArrowUpRight size={17} aria-hidden />
        </Link>
      </header>

      <div className={css.accuracy} role="group" aria-label="Player accuracy">
        {sides.map(color => {
          const value = review[color].accuracy;
          return (
            <div className={css.score} key={color}>
              <div>
                <span>{color}{review.playerColor === color && " · You"}</span>
                {names?.[color] && <small title={names[color]}>{names[color]}</small>}
              </div>
              <div className={css.track}><div style={{ width: value + "%" }} /></div>
              <strong>{value.toFixed(1)}%</strong>
            </div>
          );
        })}
      </div>

      <nav className={css.tabs} aria-label="Review sections">
        {views.map(label => (
          <button key={label} aria-pressed={view === label} onClick={() => setView(label)}>{label}</button>
        ))}
      </nav>

      {view === "Graph" && (
        <div className={css.graph}>
          <EvaluationGraph moves={moves} currentNodeId={current} onSelectMove={selectGraphMove} />
        </div>
      )}

      {view !== "Counts" ? (
        <section className={css.moves} aria-label="Review moves">
          <div className={css.filters}>
            <select aria-label="Player" value={side} onChange={e => changeFilter(e.target.value, filter)}>
              <option value="both">Both sides</option>
              <option value="white">White</option>
              <option value="black">Black</option>
            </select>
            <select aria-label="Move quality" value={filter} onChange={e => changeFilter(side, e.target.value as Filter)}>
              <option value="errors">All errors</option>
              <option value="all">All moves</option>
              {CLASSIFICATIONS.map(key => <option key={key} value={key}>{key}</option>)}
            </select>
          </div>

          <div className={css.detail} aria-live="polite">
            {selected ? (
              <>
                <div className={css.notation}>
                  <strong>{selected.notation || "Move " + selected.ply}</strong>
                  <b style={{ color: palette[selected.classification] }}>{selected.classification}</b>
                </div>
                <p>{selected.mistakeExplanation || meanings[selected.classification]}</p>
                {selected.bestMoveUci && <small>Best move <b>{bestMove(selected)}</b></small>}
                {selected.expectedPointsLoss != null && (
                  <small>Expected score lost · {(100 * selected.expectedPointsLoss).toFixed(1)} pts</small>
                )}
              </>
            ) : matches.length ? (
              <p>{matches.length} matching {matches.length === 1 ? "move" : "moves"}. Select {next ? "Next" : "First"} to inspect one.</p>
            ) : (
              <p>{filter === "errors" ? "No inaccuracies, mistakes or blunders here." : "No matching moves."}</p>
            )}
          </div>

          {matches.length > 0 && (
            <div className={css.step}>
              <button aria-label="Previous move" title="Previous move" disabled={!previous} onClick={() => previous && jump(previous.nodeId)}>
                <ChevronLeft size={18} aria-hidden />
              </button>
              <span>{selected ? `${active + 1} of ${matches.length} · ${selected.side}` : "Review moves"}</span>
              <button onClick={() => jump((next ?? matches[0]).nodeId)} disabled={!!selected && matches.length === 1}>
                {next ? "Next" : "First"} <ChevronRight size={16} aria-hidden />
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className={css.counts}>
          <table>
            <caption>Move quality</caption>
            <thead>
              <tr>
                <th>Jump to first</th>
                {sides.map(color => <th key={color}>{color}{review.playerColor === color && " (you)"}</th>)}
              </tr>
            </thead>
            <tbody>
              {categories.map(key => (
                <tr key={key}>
                  <th><span style={{ color: palette[key] }}>{key}</span><small>{meanings[key]}</small></th>
                  {sides.map(color => {
                    const count = review[color].counts[key];
                    const total = moves.filter(move => move.side === color).length;
                    const available = moves.some(move => matchesFilter(move, color, key));
                    return (
                      <td key={color}>
                        <button disabled={!available} aria-label={`Review ${color} ${key} moves, ${count}`}
                          onClick={() => { changeFilter(color, key); setView("Moves"); }}>
                          {count}
                          {available && <small>{Math.round(count * 100 / total)}%</small>}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th>Total</th>{sides.map(color => <td key={color}>{moves.filter(move => move.side === color).length}</td>)}</tr>
            </tfoot>
          </table>
          <button className={css.showAll} aria-pressed={showEmpty} onClick={() => setShowEmpty(!showEmpty)}>
            {showEmpty ? "Hide empty categories" : "Show all categories"}
          </button>
        </section>
      )}
    </div>
  );
}
