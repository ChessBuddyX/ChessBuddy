"use client";

import { Cpu, Swords } from "lucide-react";
import css from "./OpeningPanels.module.css";

import type { MoveAccuracy } from "@/app/components/chess/ChessBoard";
import type { Classification } from "@/app/hooks/chess/useMoveClassification";
import type { AnalyzedPopularMove } from "@/app/hooks/openings/useOpeningMistakeAnalysis";
import type {
  OpeningExplorerData,
  OpeningExplorerSource,
} from "@/types/opening-explorer";

interface OpeningStatsAndMistakesPanelProps {
  openingName: string;
  explorerFen: string;
  source: OpeningExplorerSource;
  onSourceChange: (source: OpeningExplorerSource) => void;
  explorerData: OpeningExplorerData | null;
  explorerStatus: "idle" | "loading" | "success" | "error";
  explorerError: string | null;
  previewUci?: string;
  onPreviewExplorerMove: (
    uci: string,
    accuracy?: MoveAccuracy,
    bestArrow?: string,
  ) => void;
  mistakeAnalysis: {
    scanning: boolean;
    progress: { done: number; total: number };
    scannedFen: string | null;
    baseBestMoveSan: string | null;
    baseBestMoveUci: string | null;
    baseEval: number;
    results: AnalyzedPopularMove[];
    error: string | null;
    runScan: () => void;
    cancelScan: () => void;
  };
  onTrainDetectedTrap: (move: AnalyzedPopularMove) => void;
}

const CLASSIFICATION_MAP: Record<Classification, MoveAccuracy> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  book: "Book",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

type Counts = Pick<OpeningExplorerData, "white" | "draws" | "black">;
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function games(row: Counts) {
  return row.white + row.draws + row.black;
}

function Results({ row }: { row: Counts }) {
  const total = games(row);
  const [white, draw, black] = [row.white, row.draws, row.black].map(n => total ? 100 * n / total : 0);
  return (
    <span className={css.results}>
      <span className={css.bar}>
        <span style={{ width: white + "%" }} />
        <span style={{ width: draw + "%" }} />
        <span style={{ width: black + "%" }} />
      </span>
      <span className={css.legend}>
        <span>W {white.toFixed(1)}%</span>
        <span>D {draw.toFixed(1)}%</span>
        <span>B {black.toFixed(1)}%</span>
      </span>
    </span>
  );
}

function isMistake(move: AnalyzedPopularMove) {
  return move.evalLoss >= 0.6 || ["inaccuracy", "mistake", "blunder"].includes(move.classification);
}

function formatScore(value: number) {
  return (value > 0 ? "+" : "") + value.toFixed(2);
}

export default function OpeningStatsAndMistakesPanel({
  openingName, explorerFen, source, onSourceChange, explorerData, explorerStatus,
  explorerError, previewUci, onPreviewExplorerMove, mistakeAnalysis, onTrainDetectedTrap,
}: OpeningStatsAndMistakesPanelProps) {
  const { scanning, progress, baseBestMoveSan, baseEval, error, runScan, cancelScan } = mistakeAnalysis;
  const current = mistakeAnalysis.scannedFen === explorerFen;
  const moves = [...(explorerData?.moves ?? [])].sort((a, b) => games(b) - games(a)).slice(0, 10);
  const analyzed = new Map(current ? mistakeAnalysis.results.map(m => [m.uci, m]) : []);
  const mistakes = moves.flatMap(move => {
    const result = analyzed.get(move.uci);
    return result && isMistake(result) ? [result] : [];
  });
  const total = explorerData ? games(explorerData) : 0;

  function practice(move: AnalyzedPopularMove) {
    return move.punishmentUci.length > 0 && (
      <button type="button" className={css.practice} onClick={() => onTrainDetectedTrap(move)}>
        <Swords size={14} /> Practice punishment
      </button>
    );
  }

  return (
    <section className={css.panel} aria-label={`Popularity and common mistakes in ${openingName}`}>
      <div role="group" aria-label="Opening explorer source" className={css.switch}>
        {(["lichess", "masters"] as const).map(db => (
          <button type="button" key={db} aria-pressed={db === source}
            onClick={() => { if (db !== source) onSourceChange(db); }}>
            {db === "lichess" ? "Lichess" : "Masters"}
          </button>
        ))}
      </div>
      {explorerStatus === "loading" && <p role="status">Loading opening statistics…</p>}
      {explorerStatus === "error" && <p role="alert">{explorerError}</p>}
      {explorerStatus === "success" && explorerData && <>
        <div className={css.stack}>
          <div className={css.row}>
            <strong>{total.toLocaleString("en-US")} games</strong>
            <small>{explorerFen.split(" ")[1] === "w" ? "White" : "Black"} to move</small>
          </div>
          {total > 0 && <Results row={explorerData} />}
        </div>
        {moves.length === 0 ? <p>No continuations recorded for this position.</p> : <>
          <div className={css.scanner}>
            <div>
              <strong><Cpu size={15} /> Stockfish</strong>
              <small role="status">{scanning ? `Evaluating ${progress.done}/${progress.total}` :
                current && baseBestMoveSan ? `Best · ${baseBestMoveSan} ${formatScore(baseEval)}` : "Find common mistakes"}</small>
            </div>
            <button type="button" onClick={scanning ? cancelScan : runScan}>
              {scanning ? "Stop" : current ? "Re-scan" : `Scan top ${moves.length}`}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          {mistakes.length > 0 && (
            <details className={css.disclosure}>
              <summary>Common mistakes · {mistakes.length}</summary>
              {mistakes.map(move => (
                <div className={css.well} key={move.uci}>
                  <div className={css.row}>
                    <strong>{move.san} · {CLASSIFICATION_MAP[move.classification]}</strong>
                    <b>−{move.evalLoss.toFixed(2)}</b>
                  </div>
                  <small>{move.games.toLocaleString("en-US")} games</small>
                  {move.punishmentSan.length > 0 && <code>{move.punishmentSan.join(" ")}</code>}
                  {practice(move)}
                </div>
              ))}
            </details>
          )}
          {current && !scanning && analyzed.size === moves.length && !mistakes.length &&
            <small>No common mistakes detected.</small>}
          <div className={css.row}><strong>Top {moves.length} moves</strong><small>Tap to preview</small></div>
          {moves.map((move, i) => {
            const result = analyzed.get(move.uci);
            const selected = previewUci === move.uci;
            const count = games(move);
            return (
              <div className={css.stack} key={move.uci}>
                <button type="button" className={css.ranked} aria-pressed={selected}
                  onClick={() => onPreviewExplorerMove(move.uci,
                    result && CLASSIFICATION_MAP[result.classification], result?.punishmentUci[0])}>
                  <span className={css.row}>
                    <b>#{i + 1} · {move.san}</b>
                    <small>{(total ? 100 * count / total : 0).toFixed(1)}%</small>
                  </span>
                  <small>{compact.format(count)} games · Avg {move.averageRating || "—"}</small>
                  {result && <span className={css.grade} data-warning={isMistake(result)}>
                    {CLASSIFICATION_MAP[result.classification]}{result.evalLoss > 0 && ` −${result.evalLoss.toFixed(2)}`}
                  </span>}
                  <Results row={move} />
                </button>
                {selected && <div className={css.well}>
                  <strong>{move.san} · {move.opening?.name ?? openingName}</strong>
                  {result && <code>{formatScore(result.evalAfter)} · {result.punishmentSan.join(" ")}</code>}
                  {result && isMistake(result) && practice(result)}
                </div>}
              </div>
            );
          })}
        </>}
      </>}
    </section>
  );
}
