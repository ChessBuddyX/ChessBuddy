"use client";

import { useState } from "react";
import { useOpeningExplorer } from "@/app/hooks/openings/useOpeningExplorer";
import type { OpeningExplorerData, OpeningExplorerSource } from "@/types/opening-explorer";
import css from "./OpeningPanels.module.css";

const counts = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
type Results = Pick<OpeningExplorerData, "white" | "draws" | "black">;

function games(result: Results) {
  return result.white + result.draws + result.black;
}

function ResultsBar({ result, compact = false }: { result: Results; compact?: boolean }) {
  const total = games(result);
  const values = [result.white, result.draws, result.black].map(n => total ? n * 100 / total : 0);
  return <span className={compact ? css.moveResults : undefined}>
    <span className={css.legend}>
      {["White", "Draw", "Black"].map((label, i) => <span key={label}>{label} {values[i].toFixed(compact ? 0 : 1)}%</span>)}
    </span>
    <span className={css.bar}>
      {values.map((value, i) => <span key={i} style={{ width: value + "%" }} />)}
    </span>
  </span>;
}

interface OpeningExplorerProps {
  fen: string;
  onPlayMove: (uci: string) => void;
  className?: string;
  moveList?: boolean;
}

export default function OpeningExplorer({ fen, onPlayMove, className = "", moveList }: OpeningExplorerProps) {
  const [source, setSource] = useState<OpeningExplorerSource>("lichess");
  const { data, status, error } = useOpeningExplorer(fen, source);
  const [, side, , , , number] = fen.split(" ");

  return (
    <section aria-label="Opening Explorer" className={`${css.panel} ${css.explorer} ${className}`}>
      <div role="group" aria-label="Opening database" className={css.switch}>
        {(["lichess", "masters"] as const).map(db => (
          <button key={db} aria-pressed={source === db} onClick={() => setSource(db)}>
            {db === "lichess" ? "Lichess" : "Masters"}
          </button>
        ))}
      </div>
      {status === "loading" && <p role="status">Loading opening statistics…</p>}
      {status === "error" && <p role="alert">{error}</p>}
      {data && status === "success" && (
        <Continuations key={source + fen} data={data} onPlayMove={onPlayMove} moveList={moveList}
          prefix={number + (side === "b" ? "…" : ".")} side={side === "b" ? "Black" : "White"} />
      )}
      <small>Statistics from Lichess Opening Explorer</small>
    </section>
  );
}

function Continuations({ data, side, prefix, onPlayMove, moveList }: {
  moveList?: boolean;
  data: OpeningExplorerData;
  side: string;
  prefix: string;
  onPlayMove: (uci: string) => void;
}) {
  const [index, select] = useState(0);
  const current = data.moves[index];
  const total = games(data);
  if (moveList) return <>
    <div className={css.row}><strong>{prefix} {side} to move</strong><small>{counts.format(total)} games</small></div>
    {current ? <>
      <div className={css.moveList} role="group" aria-label="Popular moves">
        {data.moves.map((move, i) => (
          <button key={move.uci} type="button" data-active={index === i}
            title={`Play ${prefix} ${move.san}`}
            onMouseEnter={() => select(i)} onFocus={() => select(i)}
            onClick={() => onPlayMove(move.uci)}>
            <b>{move.san}</b>
            <small>{counts.format(games(move))} · {total ? Math.round(games(move) * 100 / total) : 0}%</small>
            <ResultsBar result={move} compact />
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <strong>{current.opening?.name ?? data.opening?.name ?? current.san}</strong>
        <small className="block">{counts.format(games(current))} games · Avg. rating {current.averageRating || "—"}</small>
      </div>
    </> : <p>No opening statistics available for further moves.</p>}
  </>;
  return <>
    <div className={css.stack}>
      <div className={css.row}><strong>{side} to move</strong><small>{counts.format(total)} games</small></div>
      {data.opening && <p>{data.opening.eco} · {data.opening.name}</p>}
      {total > 0 && <ResultsBar result={data} />}
    </div>
    {current ? <>
      <div className={css.row}><strong>Popular moves</strong><small>Click to play</small></div>
      <div className={css.tiles}>
        {data.moves.map((move, i) => (
          <button key={move.uci} data-active={index === i}
            onMouseEnter={() => select(i)} onFocus={() => select(i)}
            onClick={() => onPlayMove(move.uci)}>
            <b>{move.san}</b>
            <small>{counts.format(games(move))} · {total ? Math.round(games(move) * 100 / total) : 0}%</small>
          </button>
        ))}
      </div>
      <div className={css.well} aria-live="polite">
        <p><b>{prefix}{current.san}</b> {current.opening?.name ?? data.opening?.name}</p>
        <small>{counts.format(games(current))} games · Avg. rating {current.averageRating || "—"}</small>
        <ResultsBar result={current} />
      </div>
    </> : <p>No opening statistics available for further moves.</p>}
  </>;
}
