"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Cpu, Sparkles } from "lucide-react";
import { uciLineToSan, type AnalyzedPopularMove } from "@/app/hooks/openings/useOpeningMistakeAnalysis";
import css from "./OpeningPanels.module.css";
import type { OpeningAIAnalysis } from "@/backend/ai/openingAnalysis-validation";
import requestOpeningAnalysis from "@/backend/ai/requestOpeningAnalysis";
import type { EngineLine } from "@/types/engine";

interface OpeningWeaknessesAIPanelProps {
  openingName: string;
  ecoRange: string;
  primarySide: "white" | "black";
  fen: string;
  pgn: string;
  engineState: {
    positionEvaluation: number;
    possibleMate: string;
    depth: number;
    bestLine: string;
    topMoves: EngineLine[];
  };
  analyzedPopularMoves: AnalyzedPopularMove[];
}

export default function OpeningWeaknessesAIPanel({
  openingName,
  ecoRange,
  primarySide,
  fen,
  pgn,
  engineState,
  analyzedPopularMoves,
}: OpeningWeaknessesAIPanelProps) {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [currentAnalysis, setAnalysis] = useState<OpeningAIAnalysis | null>(null);
  const [visible, setVisible] = useState(true);
  const engineReady =
    engineState.depth >= 10 &&
    engineState.topMoves.some((line) => line.multipv === 1);

  const handleGenerate = async () => {
    try {
      setAiLoading(true);
      setAiError(null);

      const data = await requestOpeningAnalysis({
        openingName,
        ecoRange,
        primarySide,
        fen,
        pgn,
        analysis: {
          fen,
          positionEvaluation: engineState.positionEvaluation,
          possibleMate: engineState.possibleMate,
          depth: engineState.depth,
          bestLine: engineState.bestLine,
          topMoves: engineState.topMoves,
        },
        popularMoves: analyzedPopularMoves.map((m) => ({
          san: m.san,
          games: m.games,
          whitePct: m.whitePct,
          drawPct: m.drawPct,
          blackPct: m.blackPct,
          evalLoss: m.evalLoss,
          classification: m.classification,
        })),
      });

      setAnalysis(data);
      setVisible(true);
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : "Unable to generate AI opening breakdown.",
      );
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <section className={css.panel} aria-label="AI Coach">
      <div className={css.row}>
        <strong><Cpu size={16} /> Stockfish</strong>
        <b>{engineState.depth ? `Depth ${engineState.depth}` : "Analyzing…"}</b>
      </div>
      {engineState.topMoves.map(line => {
        const pv = uciLineToSan(fen, line.pv.trim().split(/\s+/));
        const evaluation = line.mate != null
          ? `${line.mate < 0 ? "−" : "+"}M${Math.abs(line.mate)}`
          : (line.evaluation > 0 ? "+" : "") + line.evaluation.toFixed(2);
        return (
          <div className={css.engine} key={line.multipv}>
            <b>{evaluation}</b>
            {pv.length > 6 ? (
              <details>
                <summary><code>{pv.slice(0, 6).join(" ")}</code></summary>
                <code>{pv.slice(6).join(" ")}</code>
              </details>
            ) : <code>{pv.join(" ") || line.pv || line.move}</code>}
          </div>
        );
      })}
      <div className={css.row}>
        <strong>Weaknesses &amp; plans</strong>
        <small>{ecoRange} · {primarySide === "white" ? "White" : "Black"}</small>
      </div>
      {!engineReady && <small role="status">Waiting for Stockfish to reach depth 10…</small>}
      {currentAnalysis && (
        <button type="button" className={css.practice} aria-expanded={visible} onClick={() => setVisible(!visible)}>
          <Sparkles size={16} /> {visible ? "Hide breakdown" : "Show breakdown"}
        </button>
      )}
      {aiError && <p role="alert">{aiError}</p>}
      {currentAnalysis && <GuidedReview report={currentAnalysis} visible={visible} />}
      <button type="button" className={css.practice} aria-busy={aiLoading}
        disabled={!engineReady || aiLoading} onClick={handleGenerate}>
        <Sparkles size={16} />
        {aiLoading ? "Analyzing the position…" : currentAnalysis ? "Regenerate breakdown" : "Analyze weaknesses & plans"}
      </button>
    </section>
  );
}

const chapters = ["Overview", "Weaknesses", "Mistakes", "Tactics", "Both plans", "Checklist"];

function GuidedReview({ report, visible }: { report: OpeningAIAnalysis; visible: boolean }) {
  const [chapter, choose] = useState(0);
  const [checked, setChecked] = useState<string[]>([]);
  const count = chapters.length;
  if (!visible) return null;

  return <>
    <div className={css.row}>
      <button type="button" className={css.arrow} aria-label="Previous topic"
        onClick={() => choose((chapter + count - 1) % count)}><ChevronLeft size={16} /></button>
      <strong aria-live="polite">{chapter + 1}/{count} · {chapters[chapter]}</strong>
      <button type="button" className={css.arrow} aria-label="Next topic"
        onClick={() => choose((chapter + 1) % count)}><ChevronRight size={16} /></button>
    </div>
    {chapter === 0 && <p>{report.overview}</p>}
    {chapter === 1 && report.weaknesses.map(item => (
      <div className={css.well} key={item.title}>
        <b>{item.vulnerableTargets}</b>
        <strong>{item.title}</strong>
        <p>{item.description}</p>
      </div>
    ))}
    {chapter === 2 && report.commonStrategicMistakes.map(item => (
      <div className={css.well} key={item.mistake}>
        <strong>{item.mistake}</strong>
        <p>{item.whyItHurts}</p>
        <p><b>Better plan</b> · {item.betterPlan}</p>
      </div>
    ))}
    {chapter === 3 && report.tacticalOpportunities.map(item => (
      <div className={css.well} key={item.pattern}>
        <strong>{item.pattern}</strong>
        <p>Trigger · {item.trigger}</p>
        <code>{item.execution}</code>
      </div>
    ))}
    {chapter === 4 && (["forWhite", "forBlack"] as const).map(side => (
      <div className={css.well} key={side}>
        <b>{side === "forWhite" ? "Plans for White" : "Plans for Black"}</b>
        {report.strategicPlans[side].map(plan => <p key={plan}>{plan}</p>)}
      </div>
    ))}
    {chapter === 5 && report.practicalRecommendations.map(tip => (
      <label key={tip} className={css.task}>
        <input type="checkbox" checked={checked.includes(tip)}
          onChange={event => setChecked(event.target.checked ? [...checked, tip] : checked.filter(t => t !== tip))} />
        {tip}
      </label>
    ))}
    <div role="group" aria-label="Review topics" className={css.switch}>
      {chapters.map((name, i) => (
        <button type="button" key={name} aria-label={name} title={name} aria-pressed={chapter === i}
          onClick={() => choose(i)}>{i + 1}</button>
      ))}
    </div>
  </>;
}
