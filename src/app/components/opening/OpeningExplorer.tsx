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

function ResultsBar({ result }: { result: Results }) {
  const total = games(result);
  const values = [result.white, result.draws, result.black].map(n => total ? n * 100 / total : 0);
  return <div>
    <div className={css.legend}>
      {["White", "Draw", "Black"].map((label, i) => <span key={label}>{label} {values[i].toFixed(1)}%</span>)}
    </div>
    <div className={css.bar}>
      {values.map((value, i) => <span key={i} style={{ width: value + "%" }} />)}
    </div>
  </div>;
}

interface OpeningExplorerProps {
  fen: string;
  onPlayMove: (uci: string) => void;
  className?: string;
}

export default function OpeningExplorer({ fen, onPlayMove, className = "" }: OpeningExplorerProps) {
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
        <Continuations key={source + fen} data={data} onPlayMove={onPlayMove}
          prefix={number + (side === "b" ? "…" : ".")} side={side === "b" ? "Black" : "White"} />
      )}
      <small>Statistics from Lichess Opening Explorer</small>
    </section>
  );
}

function Continuations({ data, side, prefix, onPlayMove }: {
  data: OpeningExplorerData;
  side: string;
  prefix: string;
  onPlayMove: (uci: string) => void;
}) {
  const [index, select] = useState(0);
  const current = data.moves[index];
  const total = games(data);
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
