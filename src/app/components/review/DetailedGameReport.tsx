
"use client";

import axios from "axios";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import SpaceControlExplorer from "@/app/components/review/SpaceControlExplorer";
import EvaluationGraph from "@/app/components/review/EvaluationGraph";
import type { DevelopmentAnalysis } from "@/types/game-review";
import ChessBoard from "@/app/components/chess/ChessBoard";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  BookOpen,
  Brain,
  ChartNoAxesCombined,
  ChevronRight,
  Crown,
  Lightbulb,
  LoaderCircle,
  Shield,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";

import type {
  ClassificationCounts,
  CriticalMoment,
  GameAIReport,
  GameAnalysisBreakdown,
  GamePhase,
  GameReviewMove,
  MoveClassification,
  PawnStructureFeature,
  PawnStructureSnapshot,
  PieceActivityAnalysis,
  PlayerReview,
  DevelopmentSnapshot
} from "@/types/game-review";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface DetailedReview {
  _id: string;
  gameId: string;
  engineVersion: string;
  analysisVersion: number;
  depth: number;
  multiPV: number;
  status: "pending" | "processing" | "completed" | "failed";
  analyzedPositions: number;
  totalPositions: number;
  white: PlayerReview;
  black: PlayerReview;
  moves: GameReviewMove[];
  pawnStructures: PawnStructureSnapshot[];
  criticalMoments: CriticalMoment[];
  aiReport?: GameAIReport;
  createdAt?: string;
  updatedAt?: string;
}

interface DetailedGameReportProps {
  gameId: string;
}

type ReportState =
  | { status: "loading" }
  | { status: "ready"; review: DetailedReview }
  | { status: "error"; message: string };

type PlayerColor = "white" | "black";

// --------------------------------------------------
// CONSTANTS
// --------------------------------------------------

const CLASSIFICATION_ORDER: MoveClassification[] = [
  "brilliant",
  "great",
  "best",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
];

const CLASSIFICATION_COLORS: Record<
  MoveClassification,
  {
    color: string;
    background: string;
    symbol: ReactNode;
  }
> = {
  brilliant: {
    color: "#38D9C5",
    background: "rgba(56, 217, 197, 0.20)",
    symbol: "!!",
  },
  great: {
    color: "#62A6D9",
    background: "rgba(98, 166, 217, 0.20)",
    symbol: "!",
  },
  best: {
    color: "#80B83D",
    background: "rgba(128, 184, 61, 0.20)",
    symbol: (
      <Crown
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  book: {
    color: "#D5A052",
    background: "rgba(213, 160, 82, 0.22)",
    symbol: (
      <BookOpen
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  good: {
    color: "#A4C77B",
    background: "rgba(164, 199, 123, 0.20)",
    symbol: (
      <TrendingUp
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  inaccuracy: {
    color: "#E9B84C",
    background: "rgba(233, 184, 76, 0.22)",
    symbol: "?!",
  },
  mistake: {
    color: "#E79538",
    background: "rgba(231, 149, 56, 0.22)",
    symbol: (
      <AlertTriangle
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
  },
  blunder: {
    color: "#D9534F",
    background: "rgba(217, 83, 79, 0.22)",
    symbol: "??",
  },
};

const PHASE_LABELS: Record<GamePhase, string> = {
  opening: "Opening",
  middlegame: "Middlegame",
  endgame: "Endgame",
};

const PAWN_FEATURE_LABELS: Record<
  PawnStructureFeature["type"],
  string
> = {
  doubledPawns: "Doubled pawns",
  isolatedPawns: "Isolated pawns",
  backwardPawns: "Backward pawns",
  passedPawns: "Passed pawns",
  connectedPawns: "Connected pawns",
  pawnIslands: "Pawn islands",
};

const EMPTY_CLASSIFICATION_COUNTS: ClassificationCounts = {
  brilliant: 0,
  great: 0,
  best: 0,
  good: 0,
  book: 0,
  inaccuracy: 0,
  mistake: 0,
  blunder: 0,
};

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function formatClassification(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatEvaluation(cp: number) {
  if (!Number.isFinite(cp)) return "—";

  const pawns = cp / 100;

  if (pawns > 0) return `+${pawns.toFixed(2)}`;

  return pawns.toFixed(2);
}

function getSideName(color: PlayerColor) {
  return color === "white" ? "White" : "Black";
}

function getMoveNumber(ply: number) {
  return Math.ceil(ply / 2);
}

function getSafeAccuracy(value: number) {
  if (!Number.isFinite(value)) return 0;

  return Math.min(100, Math.max(0, value));
}

function getSafeCount(value: number | undefined | null) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return 0;
  }

  return Math.max(0, Math.floor(value));
}

function normalizeCounts(
  counts?: Partial<ClassificationCounts> | null,
): ClassificationCounts {
  const normalized = { ...EMPTY_CLASSIFICATION_COUNTS };

  if (!counts) return normalized;

  for (const classification of CLASSIFICATION_ORDER) {
    normalized[classification] = getSafeCount(
      counts[classification],
    );
  }

  return normalized;
}

function normalizePhaseStats(
  stats?: Partial<PlayerReview["phases"]["opening"]> | null,
) {
  return {
    accuracy: getSafeAccuracy(stats?.accuracy ?? 0),
    moveCount: getSafeCount(stats?.moveCount),
    counts: normalizeCounts(stats?.counts),
  };
}

function getOptionalScore(
  value: unknown,
): number | undefined {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return undefined;
  }

  return Math.max(0, Math.min(100, value));
}

function normalizeGameAnalysis(
  analysis?: Partial<GameAnalysisBreakdown> | null,
): GameAnalysisBreakdown {
  const activity = analysis?.pieceActivity;
  const tactical = analysis?.tacticalPlay;
  const exchanges = analysis?.exchangeQuality;
  const pawnStructure = analysis?.pawnStructure;

  return {
    pieceActivity: {
      score: getOptionalScore(activity?.score) ?? 0,
      sampledPositions: getSafeCount(activity?.sampledPositions),
      mobility: getSafeAccuracy(activity?.mobility ?? 0),
      squareControl: getSafeAccuracy(activity?.squareControl ?? 0),
      centralization: getSafeAccuracy(activity?.centralization ?? 0),
      coordination: getSafeAccuracy(activity?.coordination ?? 0),
      outposts: getSafeAccuracy(activity?.outposts ?? 0),
      restriction: getSafeAccuracy(activity?.restriction ?? 0),
    },

    tacticalPlay: {
      score: getOptionalScore(tactical?.score) ?? null,

      opportunities: getSafeCount(tactical?.opportunities),
      successful: getSafeCount(tactical?.successful),
      missed: getSafeCount(tactical?.missed),
      defensiveResources: getSafeCount(tactical?.defensiveResources),
      tacticalErrors: getSafeCount(tactical?.tacticalErrors),

      offensive: getOptionalScore(tactical?.offensive) ?? null,
      defensive: getOptionalScore(tactical?.defensive) ?? null,
      accuracy: getOptionalScore(tactical?.accuracy) ?? null,
      punishment: getOptionalScore(tactical?.punishment) ?? null,

      sampledPositions: getSafeCount(tactical?.sampledPositions),

      events: Array.isArray(tactical?.events)
        ? tactical.events
        : [],
    },

    exchangeQuality: {
      ...(getOptionalScore(exchanges?.score) !== undefined
        ? { score: getOptionalScore(exchanges?.score) }
        : {}),
      totalExchanges: getSafeCount(exchanges?.totalExchanges),
      favorable: getSafeCount(exchanges?.favorable),
      equal: getSafeCount(exchanges?.equal),
      unfavorable: getSafeCount(exchanges?.unfavorable),
    },

    pawnStructure: {
      ...(getOptionalScore(pawnStructure?.score) !== undefined
        ? { score: getOptionalScore(pawnStructure?.score) }
        : {}),
      sampledPositions: getSafeCount(
        pawnStructure?.sampledPositions,
      ),
      doubledPawns: getSafeCount(pawnStructure?.doubledPawns),
      isolatedPawns: getSafeCount(pawnStructure?.isolatedPawns),
      backwardPawns: getSafeCount(pawnStructure?.backwardPawns),
      passedPawns: getSafeCount(pawnStructure?.passedPawns),
      connectedPawns: getSafeCount(pawnStructure?.connectedPawns),
      pawnIslands: getSafeCount(pawnStructure?.pawnIslands),
    },

    kingSafety: {
      ...(getOptionalScore(analysis?.kingSafety?.score) !== undefined
        ? { score: getOptionalScore(analysis?.kingSafety?.score) }
        : {}),
    },

    positionalPlay: {
      ...(getOptionalScore(analysis?.positionalPlay?.score) !== undefined
        ? { score: getOptionalScore(analysis?.positionalPlay?.score) }
        : {}),
    },

    spaceControl: {
      score: getOptionalScore(analysis?.spaceControl?.score) ?? 0,
      centralControl: getSafeAccuracy(
        analysis?.spaceControl?.centralControl ?? 0,
      ),
      territoryControl: getSafeAccuracy(
        analysis?.spaceControl?.territoryControl ?? 0,
      ),
      squareInfluence: getSafeAccuracy(
        analysis?.spaceControl?.squareInfluence ?? 0,
      ),
      controlStability: getSafeAccuracy(
        analysis?.spaceControl?.controlStability ?? 0,
      ),
      pieceCoordination: getSafeAccuracy(
        analysis?.spaceControl?.pieceCoordination ?? 0,
      ),
      pawnSpace: getSafeAccuracy(
        analysis?.spaceControl?.pawnSpace ?? 0,
      ),
      opponentRestriction: getSafeAccuracy(
        analysis?.spaceControl?.opponentRestriction ?? 0,
      ),
      sampledPositions: getSafeCount(
        analysis?.spaceControl?.sampledPositions,
      ),
      timeline: Array.isArray(analysis?.spaceControl?.timeline)
        ? analysis.spaceControl.timeline
        : [],
    },

    development: {
  score: getOptionalScore(analysis?.development?.score) ?? 0,
  sampledPositions: getSafeCount(
    analysis?.development?.sampledPositions,
  ),
  completed: analysis?.development?.completed ?? false,
  completionPly: analysis?.development?.completionPly ?? null,

  minorDevelopment: getSafeAccuracy(
    analysis?.development?.minorDevelopment ?? 0,
  ),
  kingSafety: getSafeAccuracy(
    analysis?.development?.kingSafety ?? 0,
  ),
  rookActivity: getSafeAccuracy(
    analysis?.development?.rookActivity ?? 0,
  ),
  queenActivity: getSafeAccuracy(
    analysis?.development?.queenActivity ?? 0,
  ),
  moveEfficiency: getSafeAccuracy(
    analysis?.development?.moveEfficiency ?? 0,
  ),

  minorPiecesDeveloped: getSafeCount(
    analysis?.development?.minorPiecesDeveloped,
  ),
  minorPiecesAvailable: getSafeCount(
    analysis?.development?.minorPiecesAvailable,
  ),

  castled: analysis?.development?.castled ?? false,
  rooksConnected: analysis?.development?.rooksConnected ?? false,
  queenDeveloped: analysis?.development?.queenDeveloped ?? false,
  repeatedPieceMoves: getSafeCount(
    analysis?.development?.repeatedPieceMoves,
  ),

  timeline: Array.isArray(analysis?.development?.timeline)
    ? analysis.development.timeline
    : [],
},
  };
}

function normalizePlayerReview(
  player?: Partial<PlayerReview> | null,
): PlayerReview {
  return {
    accuracy: getSafeAccuracy(player?.accuracy ?? 0),
    counts: normalizeCounts(player?.counts),
    phases: {
      opening: normalizePhaseStats(player?.phases?.opening),
      middlegame: normalizePhaseStats(
        player?.phases?.middlegame,
      ),
      endgame: normalizePhaseStats(player?.phases?.endgame),
    },
    analysis: normalizeGameAnalysis(player?.analysis),
  };
}

function normalizeMoves(moves: unknown): GameReviewMove[] {
  if (!Array.isArray(moves)) return [];

  return moves.map((move) => ({
    ...move,
    bestLineUci: Array.isArray(move?.bestLineUci)
      ? move.bestLineUci
      : [],
    expectedPointsLoss: Number.isFinite(
      move?.expectedPointsLoss,
    )
      ? move.expectedPointsLoss
      : 0,
    evaluationBeforeWhiteCp: Number.isFinite(
      move?.evaluationBeforeWhiteCp,
    )
      ? move.evaluationBeforeWhiteCp
      : 0,
    evaluationAfterWhiteCp: Number.isFinite(
      move?.evaluationAfterWhiteCp,
    )
      ? move.evaluationAfterWhiteCp
      : 0,
  }));
}

function normalizePawnStructures(
  snapshots: unknown,
): PawnStructureSnapshot[] {
  if (!Array.isArray(snapshots)) return [];

  return snapshots.map((snapshot) => ({
    ...snapshot,
    ply: getSafeCount(snapshot?.ply),
    features: Array.isArray(snapshot?.features)
      ? snapshot.features
      : [],
  }));
}

function normalizeCriticalMoments(
  moments: unknown,
): CriticalMoment[] {
  if (!Array.isArray(moments)) return [];

  return moments.map((moment) => ({
    ...moment,
    ply: getSafeCount(moment?.ply),
    evaluationBeforeWhiteCp: Number.isFinite(
      moment?.evaluationBeforeWhiteCp,
    )
      ? moment.evaluationBeforeWhiteCp
      : 0,
    evaluationAfterWhiteCp: Number.isFinite(
      moment?.evaluationAfterWhiteCp,
    )
      ? moment.evaluationAfterWhiteCp
      : 0,
  }));
}

function normalizeAIReport(
  report?: Partial<GameAIReport> | null,
): GameAIReport | undefined {
  if (!report) return undefined;

  return {
    summary:
      typeof report.summary === "string"
        ? report.summary
        : "",
    strengths: Array.isArray(report.strengths)
      ? report.strengths
      : [],
    weaknesses: Array.isArray(report.weaknesses)
      ? report.weaknesses
      : [],
    recommendations: Array.isArray(report.recommendations)
      ? report.recommendations
      : [],
    generatedAt: report.generatedAt ?? new Date(),
  };
}

function normalizeReview(
  review: Pick<
    DetailedReview,
    "_id" | "gameId" | "engineVersion" | "status"
  > &
    Partial<DetailedReview>,
): DetailedReview {
  return {
    ...review,
    white: normalizePlayerReview(review.white),
    black: normalizePlayerReview(review.black),
    moves: normalizeMoves(review.moves),
    pawnStructures: normalizePawnStructures(
      review.pawnStructures,
    ),
    criticalMoments: normalizeCriticalMoments(
      review.criticalMoments,
    ),
    aiReport: normalizeAIReport(review.aiReport),
    analyzedPositions: getSafeCount(
      review.analyzedPositions,
    ),
    totalPositions: getSafeCount(review.totalPositions),
    analysisVersion: getSafeCount(review.analysisVersion),
    depth: getSafeCount(review.depth),
    multiPV: getSafeCount(review.multiPV),
  };
}

function getTotalClassifications(counts: ClassificationCounts) {
  return CLASSIFICATION_ORDER.reduce(
    (total, classification) =>
      total + getSafeCount(counts[classification]),
    0,
  );
}

// --------------------------------------------------
// SMALL COMPONENTS
// --------------------------------------------------

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-5">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-purple">
        {eyebrow}
      </p>

      <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
        {title}
      </h2>

      {description && (
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
          {description}
        </p>
      )}
    </div>
  );
}

function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-border bg-surface p-4 sm:p-5 ${className}`}
    >
      {children}
    </div>
  );
}

// --------------------------------------------------
// ACCURACY CARD
// --------------------------------------------------

function AccuracyCard({
  color,
  player,
}: {
  color: PlayerColor;
  player: PlayerReview;
}) {
  const isWhite = color === "white";
  const accuracy = getSafeAccuracy(player.accuracy);
  const totalMoves = getTotalClassifications(player.counts);
  const strongMoves =
    player.counts.brilliant + player.counts.great + player.counts.best;
  const blunderCount = player.counts.blunder;

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (accuracy / 100) * circumference;

  return (
    <Panel className="relative overflow-hidden transition-colors hover:border-gold/30">
      <div
        className={`pointer-events-none absolute -right-10 -top-10 size-36 rounded-full blur-3xl ${isWhite ? "bg-purple/15" : "bg-gold/12"
          }`}
      />

      <div className="relative flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <div
              className={`size-3.5 rounded-full border ${isWhite
                  ? "border-white/50 bg-white"
                  : "border-white/30 bg-zinc-800"
                }`}
            />

            <span className="text-sm font-semibold text-foreground">
              {getSideName(color)}
            </span>

            <span className="rounded-full border border-border bg-background/80 px-2 py-0.5 text-[10px] font-medium text-muted">
              {totalMoves} moves
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums sm:text-4xl">
              {accuracy.toFixed(1)}
            </span>
            <span className="text-base font-semibold text-gold">%</span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-green/25 bg-green/10 px-2 py-0.5 text-[10px] font-semibold text-green tabular-nums">
              {strongMoves} sharp/best
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${blunderCount > 0
                  ? "border-red-400/25 bg-red-400/10 text-red-400"
                  : "border-border bg-background/70 text-muted"
                }`}
            >
              {blunderCount} {blunderCount === 1 ? "blunder" : "blunders"}
            </span>
          </div>
        </div>

        {/* Radial accuracy gauge */}
        <div className="relative flex size-22 shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 80 80"
            className="size-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="6"
            />
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke={isWhite ? "#facc15" : "#a855f7"}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>

          <span className="absolute font-mono text-xs font-bold text-foreground tabular-nums">
            {Math.round(accuracy)}%
          </span>
        </div>
      </div>
    </Panel>
  );
}

// --------------------------------------------------
// CLASSIFICATIONS
// --------------------------------------------------

function ClassificationBadge({
  classification,
}: {
  classification: MoveClassification;
}) {
  const config = CLASSIFICATION_COLORS[classification];

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-bold uppercase tracking-wide"
      style={{
        color: config.color,
        backgroundColor: config.background,
        borderColor: config.color,
      }}
    >
      <span>{config.symbol}</span>
      <span>{classification}</span>
    </span>
  );
}

function ClassificationDistributionBar({
  label,
  counts,
  hoveredClassification,
  onHover,
}: {
  label: string;
  counts: ClassificationCounts;
  hoveredClassification: MoveClassification | null;
  onHover: (value: MoveClassification | null) => void;
}) {
  const total = getTotalClassifications(counts);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-semibold text-foreground">{label}</span>
        <span className="font-mono text-[11px] text-muted tabular-nums">
          {total} moves
        </span>
      </div>

      <div className="flex h-3 w-full overflow-hidden rounded-full border border-border/80 bg-background">
        {total === 0 ? (
          <div className="h-full w-full bg-surface-elevated" />
        ) : (
          CLASSIFICATION_ORDER.map((classification) => {
            const count = counts[classification];
            if (count <= 0) return null;

            const widthPct = (count / total) * 100;
            const dimmed =
              hoveredClassification !== null &&
              hoveredClassification !== classification;

            return (
              <div
                key={`${label}-${classification}`}
                onMouseEnter={() => onHover(classification)}
                onMouseLeave={() => onHover(null)}
                title={`${formatClassification(classification)}: ${count} (${widthPct.toFixed(1)}%)`}
                className="h-full transition-opacity duration-150"
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: CLASSIFICATION_COLORS[classification].color,
                  opacity: dimmed ? 0.25 : 1,
                }}
              />
            );
          })
        )}
      </div>
    </div>
  );
}

function ClassificationTable({
  white,
  black,
}: {
  white: ClassificationCounts;
  black: ClassificationCounts;
}) {
  const [hoveredClassification, setHoveredClassification] =
    useState<MoveClassification | null>(null);

  return (
    <Panel className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-border/70 bg-background/60 p-3.5 sm:grid-cols-2 sm:gap-5">
        <ClassificationDistributionBar
          label="White move mix"
          counts={white}
          hoveredClassification={hoveredClassification}
          onHover={setHoveredClassification}
        />
        <ClassificationDistributionBar
          label="Black move mix"
          counts={black}
          hoveredClassification={hoveredClassification}
          onHover={setHoveredClassification}
        />
      </div>

      <div>
        <div className="grid grid-cols-[1fr_64px_64px] gap-3 border-b border-border pb-3">
          <span className="text-xs font-semibold text-muted">
            Classification
          </span>

          <span className="text-center text-xs font-semibold text-foreground">
            White
          </span>

          <span className="text-center text-xs font-semibold text-foreground">
            Black
          </span>
        </div>

        <div className="space-y-0.5 pt-2">
          {CLASSIFICATION_ORDER.map((classification) => {
            const palette = CLASSIFICATION_COLORS[classification];
            const isHovered = hoveredClassification === classification;

            return (
              <div
                key={classification}
                onMouseEnter={() => setHoveredClassification(classification)}
                onMouseLeave={() => setHoveredClassification(null)}
                className={`grid grid-cols-[1fr_64px_64px] items-center gap-3 rounded-lg px-2.5 py-2 transition-colors ${isHovered ? "bg-surface-elevated" : "hover:bg-background"
                  }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: palette.color,
                      boxShadow: `0 0 0 3px ${palette.background}`,
                    }}
                  />

                  <span
                    className="text-sm font-medium capitalize"
                    style={{ color: isHovered ? palette.color : undefined }}
                  >
                    {formatClassification(classification)}
                  </span>
                </div>

                <span
                  className={`text-center text-sm font-semibold tabular-nums ${white[classification] > 0
                      ? "text-foreground"
                      : "text-muted/45"
                    }`}
                >
                  {white[classification]}
                </span>

                <span
                  className={`text-center text-sm font-semibold tabular-nums ${black[classification] > 0
                      ? "text-foreground"
                      : "text-muted/45"
                    }`}
                >
                  {black[classification]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}

// --------------------------------------------------
// PHASE ANALYSIS
// --------------------------------------------------

function PhaseCard({
  phase,
  white,
  black,
}: {
  phase: GamePhase;
  white: PlayerReview;
  black: PlayerReview;
}) {
  const whiteStats = white.phases[phase];
  const blackStats = black.phases[phase];

  const totalMoves =
    getSafeCount(whiteStats.moveCount) +
    getSafeCount(blackStats.moveCount);

  const whiteAcc = getSafeAccuracy(whiteStats.accuracy);
  const blackAcc = getSafeAccuracy(blackStats.accuracy);
  const bothPlayed =
    getSafeCount(whiteStats.moveCount) > 0 &&
    getSafeCount(blackStats.moveCount) > 0;
  const edgeDiff = whiteAcc - blackAcc;

  return (
    <Panel className="transition-colors hover:border-purple/35">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-foreground">
            {PHASE_LABELS[phase]}
          </h3>
          {bothPlayed && (
            <p className="mt-0.5 text-[11px] text-muted">
              {Math.abs(edgeDiff) < 1
                ? "Balanced accuracy"
                : `${edgeDiff > 0 ? "White" : "Black"} edge (+${Math.abs(edgeDiff).toFixed(1)}%)`}
            </p>
          )}
        </div>

        <span className="rounded-md border border-border bg-background px-2 py-1 text-[10px] font-medium text-muted tabular-nums">
          {totalMoves} moves
        </span>
      </div>

      <div className="space-y-4">
        {[
          {
            name: "White",
            stats: whiteStats,
            dot: "bg-white",
            barColor: "bg-gold",
          },
          {
            name: "Black",
            stats: blackStats,
            dot: "bg-zinc-600",
            barColor: "bg-purple",
          },
        ].map(({ name, stats, dot, barColor }) => {
          const accuracy = getSafeAccuracy(stats.accuracy);
          const moveCount = getSafeCount(stats.moveCount);

          return (
            <div key={name}>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${dot}`} />
                  <span className="text-xs font-medium text-muted">
                    {name}
                  </span>
                </div>

                <span className="text-sm font-bold tabular-nums text-foreground">
                  {moveCount > 0 ? `${accuracy.toFixed(1)}%` : "—"}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-background">
                <div
                  className={`h-full rounded-full transition-all ${barColor}`}
                  style={{
                    width: `${moveCount > 0 ? accuracy : 0}%`,
                  }}
                />
              </div>

              <p className="mt-1 text-[11px] text-muted">
                {moveCount} moves analyzed
              </p>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// --------------------------------------------------
// PLAYER COLOR SWITCH
// --------------------------------------------------

function PlayerColorSwitch({
  selectedColor,
  onChange,
}: {
  selectedColor: PlayerColor;
  onChange: (color: PlayerColor) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
      <div>
        <p className="text-sm font-semibold text-foreground">
          Analyze player
        </p>
        <p className="mt-1 text-xs text-muted">
          Choose whose game-wide analysis metrics to inspect.
        </p>
      </div>

      <div className="flex rounded-lg border border-border bg-background p-1">
        {(["white", "black"] as const).map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            className={`rounded-md px-5 py-2 text-xs font-semibold capitalize transition-colors ${selectedColor === color
              ? "bg-purple text-white"
              : "text-muted hover:text-foreground"
              }`}
          >
            {color}
          </button>
        ))}
      </div>
    </div>
  );
}

// --------------------------------------------------
// GAME ANALYSIS BREAKDOWN
// --------------------------------------------------


function PieceActivityCard({
  activity,
}: {
  activity: PieceActivityAnalysis;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const metrics = [
    {
      label: "Mobility",
      value: activity.mobility,
    },
    {
      label: "Square Control",
      value: activity.squareControl,
    },
    {
      label: "Centralization",
      value: activity.centralization,
    },
    {
      label: "Coordination",
      value: activity.coordination,
    },
    {
      label: "Outposts",
      value: activity.outposts,
    },
    {
      label: "Restriction",
      value: activity.restriction,
    },
  ];

  return (
    <div className="rounded-2xl border border-white/10 bg-[#151020] p-5">
      <button
        type="button"
        onClick={() => setIsExpanded((previous) => !previous)}
        className="flex w-full items-center justify-between gap-4 text-left"
        aria-expanded={isExpanded}
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white/60">
            Piece Activity
          </p>

          <p className="mt-1 text-xs text-white/40">
            Overall game-wide performance
          </p>

          {/* Overall performance bar */}
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#facc15] transition-all duration-500"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, activity.score),
                )}%`,
              }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="text-3xl font-semibold tabular-nums text-white">
            {Math.round(activity.score)}%
          </span>

          <ChevronRight
            className={`h-5 w-5 text-white/50 transition-transform duration-200 ${isExpanded ? "rotate-90" : ""
              }`}
          />
        </div>
      </button>

      {isExpanded && (
        <div className="mt-5 space-y-4 border-t border-white/10 pt-4">
          {metrics.map((metric) => (
            <div key={metric.label}>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm text-white/65">
                  {metric.label}
                </span>

                <span className="text-sm font-medium tabular-nums text-white">
                  {Math.round(metric.value)}%
                </span>
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#b99bff] transition-all duration-300"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, metric.value),
                    )}%`,
                  }}
                />
              </div>
            </div>
          ))}

          <p className="pt-1 text-xs text-white/35">
            Based on {activity.sampledPositions} sampled positions.
          </p>
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------
// TACTICAL PLAY CARD
// --------------------------------------------------

function TacticalPlayCard({
  tactical,
}: {
  tactical: PlayerReview["analysis"]["tacticalPlay"];
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const score = tactical.score;

  const metrics = [
    {
      label: "Offensive",
      value: tactical.offensive,
      description: "Creating and executing tactical opportunities.",
    },
    {
      label: "Defensive",
      value: tactical.defensive,
      description: "Finding resources when under tactical pressure.",
    },
    {
      label: "Accuracy",
      value: tactical.accuracy,
      description: "Playing the correct moves in tactical positions.",
    },
    {
      label: "Punishment",
      value: tactical.punishment,
      description: "Taking advantage of the opponent's tactical errors.",
    },
  ];

  const statistics = [
    {
      label: "Opportunities",
      value: tactical.opportunities,
    },
    {
      label: "Successful",
      value: tactical.successful,
    },
    {
      label: "Missed",
      value: tactical.missed,
    },
    {
      label: "Defensive resources",
      value: tactical.defensiveResources,
    },
    {
      label: "Tactical errors",
      value: tactical.tacticalErrors,
    },
  ];

  const events = Array.isArray(tactical.events)
    ? tactical.events
    : [];

  const hasScore = score !== null && Number.isFinite(score);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#151020] p-5">
      <button
        type="button"
        onClick={() => setIsExpanded((previous) => !previous)}
        className="flex w-full items-center justify-between gap-4 text-left"
        aria-expanded={isExpanded}
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white/60">
            Tactical Play
          </p>

          <p className="mt-1 text-xs text-white/40">
            Tactical decision-making throughout the game
          </p>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#b99bff] transition-all duration-500"
              style={{
                width: `${hasScore ? getSafeAccuracy(score) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="text-3xl font-semibold tabular-nums text-white">
            {hasScore ? `${Math.round(score)}%` : "—"}
          </span>

          <ChevronRight
            className={`h-5 w-5 text-white/50 transition-transform duration-200 ${isExpanded ? "rotate-90" : ""
              }`}
          />
        </div>
      </button>

      {isExpanded && (
        <div className="mt-5 space-y-5 border-t border-white/10 pt-4">
          {/* CATEGORY SCORES */}

          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/40">
              Tactical performance
            </p>

            <div className="space-y-4">
              {metrics.map((metric) => {
                const hasMetricScore =
                  typeof metric.value === "number" &&
                  Number.isFinite(metric.value);
                const value = hasMetricScore
                  ? getSafeAccuracy(metric.value ?? 0)
                  : 0;

                return (
                  <div key={metric.label}>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm text-white/70">
                          {metric.label}
                        </p>

                        <p className="mt-0.5 text-[11px] text-white/35">
                          {metric.description}
                        </p>
                      </div>

                      <span className="shrink-0 text-sm font-medium tabular-nums text-white">
                        {hasMetricScore
                          ? `${Math.round(value)}%`
                          : "—"}
                      </span>
                    </div>

                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#b99bff] transition-all duration-300"
                        style={{
                          width: `${value}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* TACTICAL STATISTICS */}

          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/40">
              Tactical statistics
            </p>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {statistics.map((statistic) => (
                <div
                  key={statistic.label}
                  className="rounded-xl border border-white/5 bg-white/3 p-3"
                >
                  <p className="text-[11px] leading-relaxed text-white/45">
                    {statistic.label}
                  </p>

                  <p className="mt-1 text-xl font-semibold tabular-nums text-white">
                    {getSafeCount(statistic.value)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* RECORDED TACTICAL EVENTS */}

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/40">
                Tactical events
              </p>

              <span className="text-[11px] text-white/35">
                {events.length} recorded
              </span>
            </div>

            {events.length > 0 ? (
              <div className="space-y-2">
                {events.map((event, index) => (
                  <div
                    key={`${event.ply}-${event.type}-${index}`}
                    className="rounded-xl border border-white/5 bg-white/3 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-purple/15 px-2 py-1 text-[10px] font-semibold capitalize text-purple">
                          {event.type}
                        </span>

                        <span className="text-xs font-medium text-white/65">
                          Move {getMoveNumber(event.ply)}
                        </span>
                      </div>

                      <span className="text-xs font-semibold tabular-nums text-white/70">
                        {Math.round(getSafeAccuracy(event.score))}%
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-white/55">
                      {event.description}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-white/35">
                      <span>
                        Best: {event.bestMoveUci}
                      </span>

                      <span>
                        Played: {event.playedMoveUci}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-white/3 px-3 py-4 text-center text-xs text-white/40">
                No tactical events were recorded for this player.
              </p>
            )}
          </div>

          <p className="text-[11px] text-white/35">
            Based on {getSafeCount(tactical.sampledPositions)} sampled positions.
          </p>
        </div>
      )}
    </div>
  );
}


function ComingSoonMetricCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Panel className="flex min-h-36 flex-col justify-between">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          {title}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-muted">
          {description}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <span className="size-1.5 rounded-full bg-gold" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
          Analysis coming next
        </span>
      </div>
    </Panel>
  );
}


function DevelopmentCard({
  analysis,
}: {
  analysis: DevelopmentAnalysis;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const timeline = analysis.timeline ?? [];

  const latestSnapshot = timeline.at(-1) ?? null;

  const selectedSnapshot =
    timeline.find(
      (snapshot) =>
        `${snapshot.nodeId}-${snapshot.ply}` === selectedKey,
    ) ?? null;

  const latestKey = latestSnapshot
    ? `${latestSnapshot.nodeId}-${latestSnapshot.ply}`
    : null;

  const metrics = [
    {
      key: "minorDevelopment",
      label: "Minor-piece development",
      value: analysis.minorDevelopment,
      description:
        "Measures whether surviving knights and bishops have left their starting squares and have useful mobility, central influence and safety.",
    },
    {
      key: "kingSafety",
      label: "King safety",
      value: analysis.kingSafety,
      description:
        "Measures pawn shelter, enemy pressure around the king and the openness of the king's file.",
    },
    {
      key: "rookActivity",
      label: "Rook activity",
      value: analysis.rookActivity,
      description:
        "Measures rook mobility, open-file access, seventh-rank activity and safety.",
    },
    {
      key: "queenActivity",
      label: "Queen activity",
      value: analysis.queenActivity,
      description:
        "Measures queen mobility, central influence, safety and useful development.",
    },
    {
      key: "moveEfficiency",
      label: "Move efficiency",
      value: analysis.moveEfficiency,
      description:
        "Estimates how efficiently piece moves contribute to development, while accounting for repeated moves and early queen moves.",
    },
  ];

  const selectLatestPosition = () => {
    if (!latestKey) return;

    setSelectedKey((previous) =>
      previous === latestKey ? null : latestKey,
    );
  };

  const selectSnapshot = (snapshot: DevelopmentSnapshot) => {
    const key = `${snapshot.nodeId}-${snapshot.ply}`;

    setSelectedKey((previous) =>
      previous === key ? null : key,
    );
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#151020] p-5">
      <button
        type="button"
        onClick={() => setIsExpanded((previous) => !previous)}
        className="flex w-full items-center justify-between gap-4 text-left"
        aria-expanded={isExpanded}
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white/60">
            Development
          </p>

          <p className="mt-1 text-xs text-white/40">
            Piece activity, king safety and opening efficiency
          </p>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#b99bff] transition-all duration-500"
              style={{
                width: `${getSafeAccuracy(analysis.score)}%`,
              }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="text-3xl font-semibold tabular-nums text-white">
            {Math.round(analysis.score)}%
          </span>

          <ChevronRight
            className={`h-5 w-5 text-white/50 transition-transform ${
              isExpanded ? "rotate-90" : ""
            }`}
          />
        </div>
      </button>

      {isExpanded && (
        <div className="mt-5 space-y-5 border-t border-white/10 pt-4">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/40">
              Development dimensions
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {metrics.map((metric) => {
                const isSelected =
                  selectedKey !== null &&
                  selectedKey === latestKey;

                return (
                  <button
                    key={metric.key}
                    type="button"
                    onClick={selectLatestPosition}
                    disabled={!latestSnapshot}
                    className={`rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed ${
                      isSelected
                        ? "border-[#b99bff]/60 bg-[#b99bff]/10"
                        : "border-white/5 bg-white/3 hover:border-[#b99bff]/35 hover:bg-white/6"
                    }`}
                    title={metric.description}
                  >
                    <p className="text-[11px] leading-relaxed text-white/50">
                      {metric.label}
                    </p>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-xl font-semibold tabular-nums text-white">
                        {Math.round(
                          getSafeAccuracy(metric.value),
                        )}
                        %
                      </span>

                      <span className="text-[10px] text-[#b99bff]">
                        View position
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#b99bff]"
                        style={{
                          width: `${getSafeAccuracy(metric.value)}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-white/5 bg-white/3 p-3">
              <p className="text-[11px] text-white/45">
                Minor pieces developed
              </p>
              <p className="mt-1 text-lg font-semibold text-white">
                {analysis.minorPiecesDeveloped}/
                {analysis.minorPiecesAvailable}
              </p>
            </div>

            <div className="rounded-xl border border-white/5 bg-white/3 p-3">
              <p className="text-[11px] text-white/45">
                Castled
              </p>
              <p className="mt-1 text-lg font-semibold text-white">
                {analysis.castled ? "Yes" : "No"}
              </p>
            </div>

            <div className="rounded-xl border border-white/5 bg-white/3 p-3">
              <p className="text-[11px] text-white/45">
                Rooks connected
              </p>
              <p className="mt-1 text-lg font-semibold text-white">
                {analysis.rooksConnected ? "Yes" : "No"}
              </p>
            </div>

            <div className="rounded-xl border border-white/5 bg-white/3 p-3">
              <p className="text-[11px] text-white/45">
                Repeated piece moves
              </p>
              <p className="mt-1 text-lg font-semibold text-white">
                {analysis.repeatedPieceMoves}
              </p>
            </div>
          </div>

          {timeline.length > 0 && (
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/40">
                Position timeline
              </p>

              <div className="flex min-h-24 items-end gap-1.5 rounded-xl border border-white/5 bg-white/2 px-3 pb-7 pt-3">
                {timeline.map((snapshot) => {
                  const key = `${snapshot.nodeId}-${snapshot.ply}`;
                  const isSelected = selectedKey === key;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectSnapshot(snapshot)}
                      aria-label={`View position after ply ${snapshot.ply}`}
                      title={`Ply ${snapshot.ply} · ${Math.round(snapshot.score)}%`}
                      className="group relative flex h-16 min-w-0 flex-1 cursor-pointer items-end rounded-t-sm outline-none focus-visible:ring-2 focus-visible:ring-[#b99bff]"
                    >
                      <span
                        className={`w-full rounded-t-sm transition-colors ${
                          isSelected
                            ? "bg-[#e9d5ff]"
                            : "bg-[#b99bff]/65 group-hover:bg-[#d8baff]"
                        }`}
                        style={{
                          height: `${Math.max(
                            4,
                            getSafeAccuracy(snapshot.score),
                          )}%`,
                        }}
                      />

                      {isSelected && (
                        <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] text-[#e9d5ff]">
                          Selected
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-1 flex justify-between text-[9px] text-white/35">
                <span>Start</span>
                <span>
                  Move {Math.ceil((timeline.at(-1)?.ply ?? 0) / 2)}
                </span>
              </div>
            </div>
          )}

          {selectedSnapshot && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#b99bff]/20 bg-white/2.5 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Position explorer
                    </p>
                    <p className="mt-1 text-[11px] text-white/45">
                      After ply {selectedSnapshot.ply}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedKey(null)}
                    className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Clear
                  </button>
                </div>

                <ChessBoard
                  position={selectedSnapshot.fen}
                  highlightedSquares={selectedSnapshot.highlightedSquares}
                  isDraggable={false}
                  className="max-w-105"
                />

                <p className="mt-2 text-[10px] text-[#b99bff]/80">
                  Lavender squares identify pieces and king-safety areas
                  used by the Development calculation.
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/40">
                  Position evidence
                </p>

                <p className="text-xs leading-relaxed text-white/65">
                  {selectedSnapshot.explanation}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    ["Minor development", selectedSnapshot.minorDevelopment],
                    ["King safety", selectedSnapshot.kingSafety],
                    ["Rook activity", selectedSnapshot.rookActivity],
                    ["Queen activity", selectedSnapshot.queenActivity],
                    ["Move efficiency", selectedSnapshot.moveEfficiency],
                    ["Combined score", selectedSnapshot.score],
                  ].map(([label, value]) => (
                    <div
                      key={String(label)}
                      className="rounded-lg border border-white/5 bg-black/10 p-2"
                    >
                      <p className="text-[10px] text-white/40">
                        {label}
                      </p>
                      <p className="mt-1 text-sm font-semibold tabular-nums text-white">
                        {Math.round(Number(value))}%
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-white/5 bg-white/3 p-3">
            <p className="text-xs leading-relaxed text-white/55">
              {analysis.completed
                ? `All surviving minor pieces reached the development threshold by move ${
                    analysis.completionPly === null
                      ? "—"
                      : Math.ceil(analysis.completionPly / 2)
                  }.`
                : "All surviving minor pieces did not reach the development threshold during the measured opening phase."}
            </p>
          </div>

          <p className="text-[11px] text-white/35">
            Based on {analysis.sampledPositions} opening and early-middlegame
            positions. These are positional heuristics, not engine evaluations.
          </p>
        </div>
      )}
    </div>
  );
}

function GameAnalysisBreakdownSection({
  player,
  selectedColor,
}: {
  player: PlayerReview;
  selectedColor: PlayerColor;
}) {
  const analysis = player.analysis;

  return (
    <div className="space-y-4">
      {/* Full-width cards */}
      <PieceActivityCard
        activity={analysis.pieceActivity}
      />

      <TacticalPlayCard
        tactical={analysis.tacticalPlay}
      />

      {/* Three-column grid for remaining metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ComingSoonMetricCard
          title="Exchange Quality"
          description="How effectively the player evaluated and executed material exchanges."
        />

        <ComingSoonMetricCard
          title="Pawn Structure"
          description="Game-wide pawn weaknesses, passed pawns, pawn islands and structural strengths."
        />

        <ComingSoonMetricCard
          title="King Safety"
          description="King exposure, pawn shelter and attacking threats against the king."
        />

        <ComingSoonMetricCard
          title="Positional Play"
          description="Long-term positional decisions, piece placement and strategic improvements."
        />
      </div>

      {/* Full-width cards */}
      <SpaceControlExplorer
        analysis={analysis.spaceControl}
        color={selectedColor}
      />

      <DevelopmentCard
        analysis={analysis.development}
      />
    </div>
  );
}
// --------------------------------------------------
// PAWN STRUCTURES
// --------------------------------------------------

const PAWN_FEATURE_PRIORITY: Record<
  PawnStructureFeature["type"],
  number
> = {
  passedPawns: 5,
  isolatedPawns: 4,
  doubledPawns: 3,
  backwardPawns: 3,
  connectedPawns: 1,
  pawnIslands: 1,
};

const IMPORTANT_PAWN_FEATURES: PawnStructureFeature["type"][] = [
  "passedPawns",
  "isolatedPawns",
  "doubledPawns",
  "backwardPawns",
];

function PawnFeatureCard({
  feature,
}: {
  feature: PawnStructureFeature;
}) {
  const isStrength = feature.type === "passedPawns";

  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`size-2 rounded-full ${isStrength ? "bg-green" : "bg-orange-400"
              }`}
          />

          <span className="text-sm font-semibold text-foreground">
            {PAWN_FEATURE_LABELS[feature.type] ?? "Pawn feature"}
          </span>
        </div>

        <span
          className={`rounded-md px-2 py-1 text-[10px] font-semibold ${feature.color === "white"
            ? "bg-white/10 text-white"
            : "bg-zinc-700/60 text-zinc-300"
            }`}
        >
          {getSideName(feature.color)}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-muted">
        {feature.description}
      </p>

      {feature.squares?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {feature.squares.map((square) => (
            <span
              key={square}
              className="rounded-md border border-border bg-surface px-2 py-1 font-mono text-[10px] text-purple"
            >
              {square}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function getFirstPawnStructureOccurrences(
  snapshots: PawnStructureSnapshot[],
  selectedColor: PlayerColor,
): PawnStructureSnapshot[] {
  const sortedSnapshots = [...snapshots].sort(
    (a, b) => a.ply - b.ply,
  );

  const result: PawnStructureSnapshot[] = [];

  const activeFeatures = new Set<PawnStructureFeature["type"]>();

  for (const snapshot of sortedSnapshots) {
    const currentFeatures = snapshot.features.filter(
      (feature) => feature.color === selectedColor,
    );

    const currentKeys = new Set(
      currentFeatures.map((feature) => feature.type),
    );

    const newFeatures = currentFeatures.filter(
      (feature) => !activeFeatures.has(feature.type),
    );

    if (newFeatures.length > 0) {
      result.push({
        ...snapshot,
        features: newFeatures,
      });
    }

    for (const feature of activeFeatures) {
      if (!currentKeys.has(feature)) {
        activeFeatures.delete(feature);
      }
    }

    for (const feature of currentKeys) {
      activeFeatures.add(feature);
    }
  }

  return result;
}

function PawnStructureSection({
  gameId,
  snapshots,
  selectedColor,
}: {
  gameId: string;
  snapshots: PawnStructureSnapshot[];
  selectedColor: PlayerColor;
}) {
  const [showAllPositions, setShowAllPositions] = useState(false);
  const [showAdditional, setShowAdditional] = useState(false);

  const playerSnapshots = getFirstPawnStructureOccurrences(
    snapshots,
    selectedColor,
  );

  const preparedSnapshots = playerSnapshots.map((snapshot) => {
    const importantFeatures = snapshot.features
      .filter((feature) =>
        IMPORTANT_PAWN_FEATURES.includes(feature.type),
      )
      .sort(
        (a, b) =>
          PAWN_FEATURE_PRIORITY[b.type] -
          PAWN_FEATURE_PRIORITY[a.type],
      );

    const additionalFeatures = snapshot.features
      .filter(
        (feature) =>
          !IMPORTANT_PAWN_FEATURES.includes(feature.type),
      )
      .sort(
        (a, b) =>
          PAWN_FEATURE_PRIORITY[b.type] -
          PAWN_FEATURE_PRIORITY[a.type],
      );

    const score = importantFeatures.reduce(
      (total, feature) =>
        total + PAWN_FEATURE_PRIORITY[feature.type],
      0,
    );

    return {
      snapshot,
      importantFeatures,
      additionalFeatures,
      score,
    };
  });

  const rankedSnapshots = [...preparedSnapshots]
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .sort(
      (a, b) => a.snapshot.ply - b.snapshot.ply,
    );

  const visibleSnapshots = showAllPositions
    ? preparedSnapshots
    : rankedSnapshots;

  const importantPositionCount = preparedSnapshots.filter(
    (item) => item.score > 0,
  ).length;

  const totalWeaknesses = preparedSnapshots.reduce(
    (total, item) =>
      total +
      item.importantFeatures.filter(
        (feature) => feature.type !== "passedPawns",
      ).length,
    0,
  );

  const totalPassedPawns = preparedSnapshots.reduce(
    (total, item) =>
      total +
      item.importantFeatures.filter(
        (feature) => feature.type === "passedPawns",
      ).length,
    0,
  );

  if (playerSnapshots.length === 0) {
    return (
      <Panel>
        <p className="py-6 text-center text-sm text-muted">
          No notable pawn structures were recorded for{" "}
          {selectedColor}.
        </p>
      </Panel>
    );
  }

  if (importantPositionCount === 0) {
    return (
      <Panel>
        <div className="py-6 text-center">
          <p className="text-sm font-semibold text-foreground">
            No major pawn structure weaknesses or strengths found
          </p>

          <p className="mt-2 text-xs text-muted">
            No major pawn structure findings were recorded for{" "}
            {selectedColor}.
          </p>

          <button
            onClick={() => setShowAllPositions(!showAllPositions)}
            className="mt-4 text-xs font-semibold text-purple hover:text-purple/80"
          >
            {showAllPositions
              ? "Hide positions"
              : "Show recorded positions"}
          </button>
        </div>

        {showAllPositions && (
          <div className="mt-4 space-y-3">
            {preparedSnapshots.map(({ snapshot }, index) => (
              <div
                key={`${snapshot.nodeId}-${index}`}
                className="flex items-center justify-between rounded-lg bg-background p-3"
              >
                <span className="text-xs text-muted">
                  {snapshot.ply === 0
                    ? "Starting position"
                    : `After move ${getMoveNumber(snapshot.ply)}`}
                </span>

                <Link
                  href={`/games/${gameId}?nodeId=${encodeURIComponent(snapshot.nodeId)}`}
                  className="text-xs font-semibold text-purple"
                >
                  View position
                </Link>
              </div>
            ))}
          </div>
        )}
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Key pawn structure findings
            </p>

            <p className="mt-1 text-xs text-muted">
              {importantPositionCount} positions contain notable
              pawn structures for {selectedColor}.
            </p>
          </div>

          <span className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-gold">
            {Math.min(5, importantPositionCount)} shown
            {!showAllPositions && importantPositionCount > 5
              ? ` of ${importantPositionCount}`
              : ""}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-background p-3">
            <p className="text-xs text-muted">Pawn weaknesses</p>
            <p className="mt-1 text-xl font-bold text-orange-300">
              {totalWeaknesses}
            </p>
          </div>

          <div className="rounded-lg bg-background p-3">
            <p className="text-xs text-muted">Passed pawn findings</p>
            <p className="mt-1 text-xl font-bold text-green">
              {totalPassedPawns}
            </p>
          </div>
        </div>
      </Panel>

      {visibleSnapshots.map(
        ({ snapshot, importantFeatures, additionalFeatures }, index) => {
          const label =
            snapshot.ply === 0
              ? "Starting position"
              : `Position after move ${getMoveNumber(snapshot.ply)}`;

          const visibleFeatures = importantFeatures.slice(0, 3);
          const remainingImportant = importantFeatures.slice(3);

          return (
            <Panel key={`${snapshot.nodeId}-${index}`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {label}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    {importantFeatures.length} important findings
                  </p>
                </div>

                <Link
                  href={`/games/${gameId}?nodeId=${encodeURIComponent(snapshot.nodeId)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-purple transition-colors hover:border-purple/50"
                >
                  View position
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {visibleFeatures.map((feature, featureIndex) => (
                  <PawnFeatureCard
                    key={`${feature.type}-${feature.color}-${featureIndex}`}
                    feature={feature}
                  />
                ))}
              </div>

              {remainingImportant.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-muted">
                    {remainingImportant.length} more important findings
                    are hidden.
                  </p>
                </div>
              )}

              {showAdditional && additionalFeatures.length > 0 && (
                <div className="mt-4 border-t border-border pt-4">
                  <p className="mb-3 text-xs font-semibold text-muted">
                    Additional observations
                  </p>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {additionalFeatures.map((feature, featureIndex) => (
                      <PawnFeatureCard
                        key={`${feature.type}-${feature.color}-${featureIndex}`}
                        feature={feature}
                      />
                    ))}
                  </div>
                </div>
              )}
            </Panel>
          );
        },
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => setShowAllPositions(!showAllPositions)}
          className="rounded-lg border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-purple/50"
        >
          {showAllPositions
            ? "Show only key positions"
            : `Show all ${preparedSnapshots.length} positions`}
        </button>

        <button
          onClick={() => setShowAdditional(!showAdditional)}
          className="rounded-lg px-3 py-2.5 text-xs font-semibold text-purple transition-colors hover:bg-purple/10"
        >
          {showAdditional
            ? "Hide additional observations"
            : "Show additional observations"}
        </button>
      </div>
    </div>
  );
}

// --------------------------------------------------
// CRITICAL MOMENTS
// --------------------------------------------------

function getCriticalMomentHeading(
  classification?: MoveClassification,
) {
  switch (classification) {
    case "brilliant":
      return "Brilliant move";
    case "great":
      return "Great move";
    case "best":
      return "Best move";
    case "good":
      return "Good move";
    case "book":
      return "Opening theory";
    case "inaccuracy":
      return "Inaccuracy";
    case "mistake":
      return "Mistake";
    case "blunder":
      return "Critical blunder";
    default:
      return "Key moment";
  }
}

function CriticalMomentCard({
  gameId,
  moment,
}: {
  gameId: string;
  moment: CriticalMoment;
}) {
  const evalSwingCp =
    moment.evaluationAfterWhiteCp - moment.evaluationBeforeWhiteCp;
  const swingPawns = (evalSwingCp / 100).toFixed(2);
  const swingPositive = evalSwingCp >= 0;

  return (
    <Panel className="flex flex-col justify-between transition-colors hover:border-gold/35">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-border bg-background px-2 py-1 font-mono text-xs font-semibold text-gold">
                Move {getMoveNumber(moment.ply)}
              </span>

              <span className="text-xs text-muted">
                {moment.sideToMove === "white" ? "White" : "Black"} to move
              </span>

              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${swingPositive
                    ? "border-green/25 bg-green/10 text-green"
                    : "border-red-400/25 bg-red-400/10 text-red-400"
                  }`}
              >
                {swingPositive ? `+${swingPawns}` : swingPawns} swing
              </span>
            </div>

            {moment.classification && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <ClassificationBadge
                  classification={moment.classification}
                />

                <span className="text-sm font-semibold text-foreground">
                  {getCriticalMomentHeading(moment.classification)}
                </span>
              </div>
            )}
          </div>

          <Link
            href={`/games/${gameId}?nodeId=${encodeURIComponent(moment.nodeId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Review position
            <ArrowRight size={13} />
          </Link>
        </div>

        <p className="mt-3.5 text-sm leading-relaxed text-foreground">
          {moment.reason}
        </p>
      </div>

      <div className="mt-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-border/70 bg-background/80 p-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted">
              Before
            </p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground">
              {formatEvaluation(moment.evaluationBeforeWhiteCp)}
            </p>
          </div>

          <ArrowRight size={15} className="text-gold/70" aria-hidden="true" />

          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-muted">
              After
            </p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground">
              {formatEvaluation(moment.evaluationAfterWhiteCp)}
            </p>
          </div>
        </div>

        <p className="mt-1.5 text-[10px] text-muted">
          Evaluation from White&apos;s perspective
        </p>
      </div>
    </Panel>
  );
}

// --------------------------------------------------
// AI REPORT
// --------------------------------------------------

function AIReportSection({
  report,
}: {
  report?: GameAIReport;
}) {
  if (!report) {
    return (
      <Panel>
        <div className="py-6 text-center">
          <Brain className="mx-auto size-7 text-purple" />

          <p className="mt-3 text-sm font-semibold text-foreground">
            AI report not available yet
          </p>

          <p className="mt-1 text-xs text-muted">
            The engine review is available, but no AI summary has been
            saved.
          </p>
        </div>
      </Panel>
    );
  }

  const groups = [
    {
      title: "Strengths",
      items: report.strengths,
      icon: Shield,
      color: "text-green",
      background: "bg-green/10",
    },
    {
      title: "Areas to improve",
      items: report.weaknesses,
      icon: TrendingDown,
      color: "text-orange-300",
      background: "bg-orange-400/10",
    },
    {
      title: "Recommendations",
      items: report.recommendations,
      icon: Lightbulb,
      color: "text-gold",
      background: "bg-gold/10",
    },
  ];

  return (
    <div className="space-y-4">
      <Panel className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-purple/15 blur-3xl" />

        <div className="relative">
          <div className="mb-3 flex items-center gap-2">
            <Brain size={17} className="text-purple" />

            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-purple">
              AI coach summary
            </span>
          </div>

          <p className="text-sm leading-7 text-foreground">
            {report.summary || "No summary is available."}
          </p>
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-3">
        {groups.map((group) => {
          const Icon = group.icon;

          return (
            <Panel key={group.title}>
              <div className="mb-4 flex items-center gap-2">
                <div
                  className={`flex size-8 items-center justify-center rounded-lg ${group.background} ${group.color}`}
                >
                  <Icon size={16} />
                </div>

                <h3 className="text-sm font-semibold text-foreground">
                  {group.title}
                </h3>
              </div>

              {group.items.length > 0 ? (
                <ul className="space-y-3">
                  {group.items.map((item, index) => (
                    <li
                      key={`${group.title}-${index}`}
                      className="flex gap-2.5 text-xs leading-relaxed text-muted"
                    >
                      <ChevronRight
                        size={14}
                        className={`mt-0.5 shrink-0 ${group.color}`}
                      />

                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">
                  No observations recorded.
                </p>
              )}
            </Panel>
          );
        })}
      </div>
    </div>
  );
}

// --------------------------------------------------
// MAIN REPORT
// --------------------------------------------------

const REPORT_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "quality", label: "Move Quality" },
  { id: "phases", label: "Phases" },
  { id: "breakdown", label: "Breakdown" },
  { id: "pawns", label: "Pawn Structure" },
  { id: "moments", label: "Critical Moments" },
  { id: "coaching", label: "AI Report" },
] as const;

type ReportSectionId = (typeof REPORT_SECTIONS)[number]["id"];

function isReportSectionId(value: string): value is ReportSectionId {
  return REPORT_SECTIONS.some((section) => section.id === value);
}

export default function DetailedGameReport({
  gameId,
}: DetailedGameReportProps) {
  const [state, setState] = useState<ReportState>({
    status: "loading",
  });

  const [selectedColor, setSelectedColor] =
    useState<PlayerColor>("white");
  const [activeSection, setActiveSection] =
    useState<ReportSectionId>("overview");
  const [selectedGraphNodeId, setSelectedGraphNodeId] =
    useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchReport() {
      try {
        const response = await axios.get(
          `/api/games/${gameId}/review?view=details`,
        );

        const data = response.data;

        const rawReview =
          data?.review ??
          data?.data?.review ??
          data?.data ??
          data;

        if (
          !rawReview ||
          typeof rawReview !== "object" ||
          !Array.isArray(rawReview.moves)
        ) {
          throw new Error(
            "The detailed review response is invalid.",
          );
        }

        if (rawReview.status !== "completed") {
          throw new Error(
            "This game review is not completed yet.",
          );
        }

        if (
          !rawReview.white ||
          !rawReview.black ||
          typeof rawReview.white !== "object" ||
          typeof rawReview.black !== "object"
        ) {
          throw new Error(
            "The review is missing player statistics.",
          );
        }

        const review = normalizeReview(rawReview);

        if (active) {
          setState({
            status: "ready",
            review,
          });
        }
      } catch (error) {
        if (!active) return;

        const message = axios.isAxiosError(error)
          ? error.response?.data?.message ??
          "Unable to load the detailed game report."
          : error instanceof Error
            ? error.message
            : "Something went wrong while loading the report.";

        setState({
          status: "error",
          message,
        });
      }
    }

    void fetchReport();

    return () => {
      active = false;
    };
  }, [gameId]);

  useEffect(() => {
    if (state.status !== "ready") return;

    const elements = REPORT_SECTIONS.map(({ id }) =>
      document.getElementById(id),
    ).filter((element): element is HTMLElement => Boolean(element));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top,
          );

        const visibleSectionId = visible[0]?.target.id;

        if (visibleSectionId && isReportSectionId(visibleSectionId)) {
          setActiveSection(visibleSectionId);
        }
      },
      {
        rootMargin: "-18% 0px -65% 0px",
        threshold: 0.05,
      },
    );

    for (const element of elements) {
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, [state.status]);

  const biggestSwingMove = useMemo(() => {
    if (state.status !== "ready" || state.review.moves.length === 0) {
      return null;
    }

    return state.review.moves.reduce((best, candidate) => {
      const bestSwing = Math.abs(
        best.evaluationAfterWhiteCp - best.evaluationBeforeWhiteCp,
      );
      const candidateSwing = Math.abs(
        candidate.evaluationAfterWhiteCp - candidate.evaluationBeforeWhiteCp,
      );
      return candidateSwing > bestSwing ? candidate : best;
    }, state.review.moves[0]);
  }, [state]);

  const spotlightMove = useMemo(() => {
    if (state.status !== "ready") return null;
    const moves = state.review.moves;
    if (moves.length === 0) return null;

    if (selectedGraphNodeId) {
      const match = moves.find(
        (move) => move.nodeId === selectedGraphNodeId,
      );
      if (match) return match;
    }

    return biggestSwingMove ?? moves[0];
  }, [state, selectedGraphNodeId, biggestSwingMove]);

  const scrollToSection = (sectionId: ReportSectionId) => {
    setActiveSection(sectionId);
    const element = document.getElementById(sectionId);
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (state.status === "loading") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <LoaderCircle className="size-8 animate-spin text-gold" />

        <div className="text-center">
          <p className="font-semibold text-foreground">
            Preparing your game report
          </p>

          <p className="mt-1 text-sm text-muted">
            Loading detailed analysis...
          </p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // ERROR
  // --------------------------------------------------

  if (state.status === "error") {
    return (
      <div className="mx-auto max-w-xl py-20">
        <Panel>
          <AlertCircle className="mx-auto size-8 text-red-400" />

          <h1 className="mt-4 text-center text-lg font-semibold text-foreground">
            Unable to load report
          </h1>

          <p className="mt-2 text-center text-sm leading-relaxed text-muted">
            {state.message}
          </p>

          <Link
            href={`/games/${gameId}`}
            className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
          >
            <ArrowLeft size={15} />
            Return to game
          </Link>
        </Panel>
      </div>
    );
  }

  // --------------------------------------------------
  // READY
  // --------------------------------------------------

  const review = state.review;

  const playerCriticalMoments = review.criticalMoments.filter(
    (moment) => moment.sideToMove === selectedColor,
  );

  const phases: GamePhase[] = [
    "opening",
    "middlegame",
    "endgame",
  ];

  const totalReviewedMoves =
    getTotalClassifications(review.white.counts) +
    getTotalClassifications(review.black.counts);

  const whiteAcc = getSafeAccuracy(review.white.accuracy);
  const blackAcc = getSafeAccuracy(review.black.accuracy);
  const accuracyGap = Math.abs(whiteAcc - blackAcc);
  const leadingSide =
    accuracyGap < 0.5 ? "Balanced" : whiteAcc > blackAcc ? "White" : "Black";

  const biggestSwingPawns = biggestSwingMove
    ? (
      Math.abs(
        biggestSwingMove.evaluationAfterWhiteCp -
        biggestSwingMove.evaluationBeforeWhiteCp,
      ) / 100
    ).toFixed(2)
    : "0.00";

  return (
    <div className="space-y-8 pb-16">
      {/* HERO HEADER */}
      <header className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-gold/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-12 size-56 rounded-full bg-purple/12 blur-3xl" />

        <div className="relative">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Link
              href={`/games/${gameId}`}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-gold/40 hover:text-gold"
            >
              <ArrowLeft size={14} />
              Back to workspace
            </Link>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-background/70 px-3 py-1.5">
              <Sparkles size={13} className="text-gold" />
              <span className="font-mono text-[11px] font-semibold text-gold">
                Depth {review.depth}
              </span>
              <span className="text-[11px] text-muted">
                · {review.engineVersion}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="mb-1.5 flex items-center gap-2">
                <ChartNoAxesCombined size={16} className="text-gold" />
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">
                  ChessBuddy Analysis Report
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Detailed Game Report
              </h1>

              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-muted sm:text-sm">
                Explore turning points, phase momentum, positional themes, and
                actionable coaching takeaways.
              </p>
            </div>
          </div>

          {/* Quick Curiosity Pulse Strip */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-border/80 bg-background/75 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-muted">
                <Target size={13} className="text-purple" />
                <span className="text-[11px]">Moves reviewed</span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {totalReviewedMoves}
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-background/75 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-muted">
                <Award size={13} className="text-gold" />
                <span className="text-[11px]">Critical moments</span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {review.criticalMoments.length}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                if (biggestSwingMove) {
                  setSelectedGraphNodeId(biggestSwingMove.nodeId);
                  scrollToSection("overview");
                }
              }}
              className="cursor-pointer rounded-xl border border-border/80 bg-background/75 px-3.5 py-2.5 text-left transition-colors hover:border-gold/45"
            >
              <div className="flex items-center gap-1.5 text-muted">
                <Zap size={13} className="text-gold" />
                <span className="text-[11px]">Biggest swing</span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {biggestSwingMove
                  ? `Move ${getMoveNumber(biggestSwingMove.ply)} · ${biggestSwingPawns}`
                  : "—"}
              </p>
            </button>

            <div className="rounded-xl border border-border/80 bg-background/75 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-muted">
                <Crown size={13} className="text-purple" />
                <span className="text-[11px]">Accuracy lead</span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {leadingSide === "Balanced"
                  ? "Balanced"
                  : `${leadingSide} +${accuracyGap.toFixed(1)}%`}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* STICKY NAVIGATION & PLAYER SWITCHER */}
      <div className="sticky top-2 z-30 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border/90 bg-surface/90 px-3 py-2.5 shadow-[0_12px_30px_rgba(0,0,0,0.4)] backdrop-blur-md">
        <nav
          aria-label="Report sections"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pb-0.5"
        >
          {REPORT_SECTIONS.map((section) => {
            const active = activeSection === section.id;

            return (
              <button
                key={section.id}
                type="button"
                onClick={() => scrollToSection(section.id)}
                className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${active
                    ? "bg-gold/15 text-gold"
                    : "text-muted hover:bg-background/70 hover:text-foreground"
                  }`}
              >
                {section.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-background p-1">
          {(["white", "black"] as const).map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => setSelectedColor(color)}
              className={`cursor-pointer rounded-md px-3 py-1 text-[11px] font-semibold capitalize transition-colors ${selectedColor === color
                  ? "bg-purple text-white"
                  : "text-muted hover:text-foreground"
                }`}
            >
              {color}
            </button>
          ))}
        </div>
      </div>

      {/* 01 / OVERVIEW + EVALUATION STORYLINE */}
      <section id="overview" className="scroll-mt-24 space-y-4">
        <SectionHeading
          eyebrow="01 / Performance & Momentum"
          title="Overall performance"
          description="Compare accuracy across both sides and click any turning point along the graph to inspect what shifted the game."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <AccuracyCard color="white" player={review.white} />
          <AccuracyCard color="black" player={review.black} />
        </div>

        {review.moves.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-[1.45fr_0.95fr]">
            <EvaluationGraph
              moves={review.moves}
              currentNodeId={spotlightMove?.nodeId ?? ""}
              onSelectMove={(nodeId) => setSelectedGraphNodeId(nodeId)}
            />

            {spotlightMove && (
              <Panel className="flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-purple">
                      Move spotlight
                    </span>

                    <ClassificationBadge
                      classification={spotlightMove.classification}
                    />
                  </div>

                  <div className="mt-3 flex items-baseline gap-2">
                    <h3 className="text-lg font-bold text-foreground">
                      Move {getMoveNumber(spotlightMove.ply)}
                    </h3>
                    <span className="text-xs text-muted">
                      {spotlightMove.ply % 2 === 1 ? "White" : "Black"} ·{" "}
                      <span className="capitalize">{spotlightMove.phase}</span>
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-border/70 bg-background/75 p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-muted">
                        Before
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                        {formatEvaluation(
                          spotlightMove.evaluationBeforeWhiteCp,
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-background/75 p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-muted">
                        After
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                        {formatEvaluation(
                          spotlightMove.evaluationAfterWhiteCp,
                        )}
                      </p>
                    </div>
                  </div>

                  {spotlightMove.mistakeExplanation ? (
                    <p className="mt-3 text-xs leading-relaxed text-muted">
                      {spotlightMove.mistakeExplanation}
                    </p>
                  ) : (
                    <p className="mt-3 text-xs leading-relaxed text-muted">
                      Best continuation suggested:{" "}
                      <span className="font-mono font-semibold text-foreground">
                        {spotlightMove.bestMoveUci || "—"}
                      </span>
                    </p>
                  )}
                </div>

                <Link
                  href={`/games/${gameId}?nodeId=${encodeURIComponent(spotlightMove.nodeId)}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Inspect move on board
                  <ArrowRight size={14} />
                </Link>
              </Panel>
            )}
          </div>
        )}
      </section>

      {/* 02 / MOVE CLASSIFICATIONS */}
      <section id="quality" className="scroll-mt-24">
        <SectionHeading
          eyebrow="02 / Move quality"
          title="Move classifications"
          description="See the proportional move mix and hover any category to highlight it across both players."
        />

        <ClassificationTable
          white={review.white.counts}
          black={review.black.counts}
        />
      </section>

      {/* 03 / PHASE ANALYSIS */}
      <section id="phases" className="scroll-mt-24">
        <SectionHeading
          eyebrow="03 / Game phases"
          title="Phase-by-phase performance"
          description="Compare accuracy and momentum across the opening, middlegame, and endgame."
        />

        <div className="grid gap-4 lg:grid-cols-3">
          {phases.map((phase) => (
            <PhaseCard
              key={phase}
              phase={phase}
              white={review.white}
              black={review.black}
            />
          ))}
        </div>
      </section>

      {/* PLAYER SELECTION CONTEXT BANNER */}
      <PlayerColorSwitch
        selectedColor={selectedColor}
        onChange={setSelectedColor}
      />

      {/* 04 / GAME ANALYSIS BREAKDOWN */}
      <section id="breakdown" className="scroll-mt-24">
        <SectionHeading
          eyebrow="04 / Game-wide performance"
          title="Game Analysis Breakdown"
          description={`Inspecting ${getSideName(selectedColor)}'s piece activity, tactical precision, and positional factors.`}
        />

        <GameAnalysisBreakdownSection
          player={review[selectedColor]}
          selectedColor={selectedColor}
        />
      </section>

      {/* 05 / PAWN STRUCTURES */}
      <section id="pawns" className="scroll-mt-24">
        <SectionHeading
          eyebrow="05 / Positional understanding"
          title="Pawn structure analysis"
          description="Explore recorded pawn structures and the positional features identified in each position."
        />

        <PawnStructureSection
          gameId={gameId}
          snapshots={review.pawnStructures}
          selectedColor={selectedColor}
        />
      </section>

      {/* 06 / CRITICAL MOMENTS */}
      <section id="moments" className="scroll-mt-24">
        <SectionHeading
          eyebrow="06 / Key positions"
          title="Critical moments"
          description={`Important decisions for ${getSideName(selectedColor)} where the evaluation shifted sharply.`}
        />

        {playerCriticalMoments.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {playerCriticalMoments.map((moment, index) => (
              <CriticalMomentCard
                key={`${moment.nodeId}-${index}`}
                gameId={gameId}
                moment={moment}
              />
            ))}
          </div>
        ) : (
          <Panel>
            <p className="py-6 text-center text-sm text-muted">
              No critical moments were recorded for{" "}
              {getSideName(selectedColor)}.
            </p>
          </Panel>
        )}
      </section>

      {/* 07 / AI REPORT */}
      <section id="coaching" className="scroll-mt-24">
        <SectionHeading
          eyebrow="07 / Coaching"
          title="AI game report"
          description="A summary of your strengths, weaknesses and practical next steps."
        />

        <AIReportSection report={review.aiReport} />
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span>
            {review.analyzedPositions} / {review.totalPositions}{" "}
            positions analyzed · Analysis version {review.analysisVersion}
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-gold/40 hover:text-foreground"
            >
              <ArrowUp size={13} />
              Top
            </button>

            <Link
              href={`/games/${gameId}`}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <ArrowLeft size={13} />
              Return to workspace
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
