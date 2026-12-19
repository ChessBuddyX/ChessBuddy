"use client";

import { useState } from "react";
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Cpu,
  Lightbulb,
  LoaderCircle,
  ShieldAlert,
  Sparkles,
  Swords,
} from "lucide-react";

import EngineLines from "@/app/components/Engine/EngineLines";
import type { OpeningAIAnalysis } from "@/backend/ai/openingAnalysis-validation";
import requestOpeningAnalysis from "@/backend/ai/requestOpeningAnalysis";
import type { AnalyzedPopularMove } from "@/app/hooks/openings/useOpeningMistakeAnalysis";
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
  const [aiResult, setAiResult] = useState<{
    fen: string;
    data: OpeningAIAnalysis;
  } | null>(null);

  const currentAnalysis = aiResult?.fen === fen ? aiResult.data : null;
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

      setAiResult({ fen, data });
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
    <div className="space-y-4">
      {/* Live Concrete Stockfish Card */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2 text-purple">
            <Cpu size={15} />
            <span className="text-xs font-bold uppercase tracking-[0.16em]">
              Concrete Stockfish Analysis
            </span>
          </div>

          <span className="font-mono text-[11px] text-muted tabular-nums">
            {engineReady ? `Depth ${engineState.depth}` : "Analyzing..."}
          </span>
        </div>

        <EngineLines
          lines={engineState.topMoves}
          depth={engineState.depth > 0 ? engineState.depth : undefined}
          isAnalyzing={!engineReady}
          collapsible={false}
          className="border-0 bg-transparent"
        />
      </div>

      {/* AI Weaknesses & Strategic Breakdown Card */}
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center gap-2 text-gold">
          <Brain size={16} />
          <span className="text-xs font-bold uppercase tracking-[0.16em]">
            Weaknesses &amp; AI Coach
          </span>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Combines live Stockfish evaluation with an AI coach to explain typical
          weaknesses, common strategic mistakes, vulnerable squares, and
          practical plans.
        </p>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={!engineReady || aiLoading}
          className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {aiLoading ? (
            <>
              <LoaderCircle size={14} className="animate-spin" />
              Generating Opening Breakdown...
            </>
          ) : (
            <>
              <Sparkles size={14} />
              {currentAnalysis
                ? "Regenerate AI Breakdown"
                : "Analyze Weaknesses & Plans"}
            </>
          )}
        </button>

        {!engineReady && (
          <p className="mt-2 text-center text-[11px] text-muted">
            Waiting for Stockfish to reach depth 10...
          </p>
        )}

        {aiError && (
          <div className="mt-3 flex gap-2 rounded-xl border border-red-400/25 bg-red-400/10 p-3 text-xs text-red-300">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <p>{aiError}</p>
          </div>
        )}
      </div>

      {/* Rendered AI Analysis */}
      {currentAnalysis && (
        <div className="space-y-4">
          {/* Overview */}
          <div className="rounded-2xl border border-gold/30 bg-linear-to-br from-gold/10 via-surface to-surface p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">
              Opening Overview
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-foreground">
              {currentAnalysis.overview}
            </p>
          </div>

          {/* Typical Weaknesses */}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-red-300">
              <ShieldAlert size={14} />
              Typical Weaknesses &amp; Vulnerable Positions
            </p>

            <div className="space-y-2.5">
              {currentAnalysis.weaknesses.map((w, idx) => (
                <div
                  key={`${w.title}-${idx}`}
                  className="rounded-xl border border-border bg-background/50 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-foreground">
                      {w.title}
                    </h4>
                    <span className="rounded-md border border-red-400/25 bg-red-400/10 px-2 py-0.5 font-mono text-[10px] text-red-300">
                      {w.vulnerableTargets}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {w.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Common Strategic Mistakes */}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-gold">
              <AlertCircle size={14} />
              Common Strategic Mistakes
            </p>

            <div className="space-y-2.5">
              {currentAnalysis.commonStrategicMistakes.map((item, idx) => (
                <div
                  key={`${item.mistake}-${idx}`}
                  className="rounded-xl border border-border bg-background/50 p-3 text-xs"
                >
                  <p className="font-semibold text-cream">{item.mistake}</p>
                  <p className="mt-1 leading-relaxed text-muted">
                    <strong className="text-red-300">Why it hurts: </strong>
                    {item.whyItHurts}
                  </p>
                  <p className="mt-1 leading-relaxed text-green">
                    <strong>Better plan: </strong>
                    {item.betterPlan}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Tactical Opportunities */}
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-purple">
              <Swords size={14} />
              Tactical Opportunities
            </p>

            <div className="space-y-2.5">
              {currentAnalysis.tacticalOpportunities.map((tac, idx) => (
                <div
                  key={`${tac.pattern}-${idx}`}
                  className="rounded-xl border border-border bg-background/50 p-3 text-xs"
                >
                  <p className="font-bold text-purple">{tac.pattern}</p>
                  <p className="mt-1 text-muted">
                    <strong className="text-cream">Trigger: </strong>
                    {tac.trigger}
                  </p>
                  <p className="mt-1 text-muted">
                    <strong className="text-gold-soft">Execution: </strong>
                    {tac.execution}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Strategic Plans */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-cream">
                Plans for White
              </p>
              <ul className="space-y-1.5 text-xs leading-relaxed text-muted">
                {currentAnalysis.strategicPlans.forWhite.map((plan, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="text-gold">•</span>
                    <span>{plan}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-purple">
                Plans for Black
              </p>
              <ul className="space-y-1.5 text-xs leading-relaxed text-muted">
                {currentAnalysis.strategicPlans.forBlack.map((plan, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="text-purple">•</span>
                    <span>{plan}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Practical Recommendations */}
          <div className="rounded-2xl border border-green/25 bg-surface p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-green">
              <Lightbulb size={14} />
              Practical Recommendations
            </p>
            <ul className="space-y-2 text-xs leading-relaxed text-cream/90">
              {currentAnalysis.practicalRecommendations.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2
                    size={13}
                    className="mt-0.5 shrink-0 text-green"
                  />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
