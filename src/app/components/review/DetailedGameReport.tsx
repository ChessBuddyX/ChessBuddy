"use client";

import { api } from "@/app/apiClient";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useAccess } from "@/app/AccessSession";
import { TRIAL_LOCK_LABEL } from "@/types/access";
import { useReviewManager } from "@/app/providers/ReviewManagerProvider";
import { ADVANCED_REVIEW_DEPTH, reviewName } from "@/backend/lib/game-review/config";
import { visibleCriticalMoments } from "@/backend/lib/game-review/reportAccess";
import ReviewPractice from "./ReviewPractice";
import SpaceControlExplorer from "@/app/components/review/SpaceControlExplorer";
import DevelopmentExplorer from "@/app/components/review/DevelopmentExplorer";
import EvaluationGraph from "@/app/components/review/EvaluationGraph";
import PieceActivityExplorer from "./PieceActivityExplorer";
import TacticalPlayExplorer from "@/app/components/review/TacticalPlayExplorer";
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
  LockKeyhole,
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
  ReviewPosition,
  ReviewSide,
  PlayerReview,
} from "@/types/game-review";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface DetailedReview {
  breakdownLocked?: boolean;
  playerColor?: ReviewSide;
  puzzleCount?: number;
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
  mainlineSignature: string;
  positions: ReviewPosition[];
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

const PAWN_FEATURE_LABELS: Record<PawnStructureFeature["type"], string> = {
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
  if (typeof value !== "number" || !Number.isFinite(value)) {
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
    normalized[classification] = getSafeCount(counts[classification]);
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

function getOptionalScore(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }

  return Math.max(0, Math.min(100, value));
}

function normalizeGameAnalysis(
  analysis?: Partial<GameAnalysisBreakdown> | null,
): GameAnalysisBreakdown {
  const activity = analysis?.pieceActivity;
  const tactical = analysis?.tacticalPlay;
  const events = Array.isArray(tactical?.events)
    ? tactical.events.filter(
        (event) =>
          typeof event?.nodeId === "string" &&
          typeof event.fen === "string" &&
          event.fen.length > 0 &&
          Array.isArray(event.bestLineUci) &&
          Array.isArray(event.playedLineUci),
      )
    : [];
  const categoryScore = (type: "offensive" | "defensive" | "accuracy" | "punishment") =>
    events.some(event => event.type === type)
      ? getOptionalScore(tactical?.[type]) ?? null
      : null;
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
      score: tactical?.opportunities ? getOptionalScore(tactical.score) ?? null : null,

      opportunities: getSafeCount(tactical?.opportunities),
      successful: getSafeCount(tactical?.successful),
      missed: getSafeCount(tactical?.missed),
      defensiveResources: getSafeCount(tactical?.defensiveResources),
      tacticalErrors: getSafeCount(tactical?.tacticalErrors),

      offensive: categoryScore("offensive"),
      defensive: categoryScore("defensive"),
      accuracy: categoryScore("accuracy"),
      punishment: categoryScore("punishment"),

      sampledPositions: getSafeCount(tactical?.sampledPositions),

      events,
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
      sampledPositions: getSafeCount(pawnStructure?.sampledPositions),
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
  ? analysis.development.timeline.map((snapshot) => ({
      ...snapshot,

      highlightedSquares: Array.isArray(
        snapshot.highlightedSquares,
      )
        ? snapshot.highlightedSquares
        : [],

      highlightedSquaresByMetric: {
        minorDevelopment:
          snapshot.highlightedSquaresByMetric?.minorDevelopment ?? [],

        kingSafety:
          snapshot.highlightedSquaresByMetric?.kingSafety ?? [],

        rookActivity:
          snapshot.highlightedSquaresByMetric?.rookActivity ?? [],

        queenActivity:
          snapshot.highlightedSquaresByMetric?.queenActivity ?? [],

        moveEfficiency:
          snapshot.highlightedSquaresByMetric?.moveEfficiency ?? [],
      },
    }))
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
      middlegame: normalizePhaseStats(player?.phases?.middlegame),
      endgame: normalizePhaseStats(player?.phases?.endgame),
    },
    analysis: normalizeGameAnalysis(player?.analysis),
    aiReport: normalizeAIReport(player?.aiReport),
  };
}

function normalizeMoves(moves: unknown): GameReviewMove[] {
  if (!Array.isArray(moves)) return [];

  return moves.map((move) => ({
    ...move,
    bestLineUci: Array.isArray(move?.bestLineUci) ? move.bestLineUci : [],
    expectedPointsLoss: Number.isFinite(move?.expectedPointsLoss)
      ? move.expectedPointsLoss
      : 0,
    evaluationBeforeWhiteCp: Number.isFinite(move?.evaluationBeforeWhiteCp)
      ? move.evaluationBeforeWhiteCp
      : 0,
    evaluationAfterWhiteCp: Number.isFinite(move?.evaluationAfterWhiteCp)
      ? move.evaluationAfterWhiteCp
      : 0,
  }));
}

function normalizePawnStructures(snapshots: unknown): PawnStructureSnapshot[] {
  if (!Array.isArray(snapshots)) return [];

  return snapshots.map((snapshot) => ({
    ...snapshot,
    ply: getSafeCount(snapshot?.ply),
    features: Array.isArray(snapshot?.features) ? snapshot.features : [],
  }));
}

function normalizeCriticalMoments(moments: unknown): CriticalMoment[] {
  if (!Array.isArray(moments)) return [];

  return moments.map((moment) => ({
    ...moment,
    ply: getSafeCount(moment?.ply),
    evaluationBeforeWhiteCp: Number.isFinite(moment?.evaluationBeforeWhiteCp)
      ? moment.evaluationBeforeWhiteCp
      : 0,
    evaluationAfterWhiteCp: Number.isFinite(moment?.evaluationAfterWhiteCp)
      ? moment.evaluationAfterWhiteCp
      : 0,
  }));
}

function normalizeAIReport(
  report?: Partial<GameAIReport> | null,
): GameAIReport | undefined {
  if (!report) return undefined;

  return {
    summary: typeof report.summary === "string" ? report.summary : "",
    strengths: Array.isArray(report.strengths) ? report.strengths : [],
    weaknesses: Array.isArray(report.weaknesses) ? report.weaknesses : [],
    recommendations: Array.isArray(report.recommendations)
      ? report.recommendations
      : [],
    generatedAt: report.generatedAt ?? new Date(),
  };
}

function normalizeReview(
  review: Pick<DetailedReview, "_id" | "gameId" | "engineVersion" | "status"> &
    Partial<DetailedReview>,
): DetailedReview {
  return {
    ...review,
    white: normalizePlayerReview(review.white),
    black: normalizePlayerReview(review.black),
    mainlineSignature: review.mainlineSignature ?? "",
    positions: review.positions ?? [],
    moves: normalizeMoves(review.moves),
    pawnStructures: normalizePawnStructures(review.pawnStructures),
    criticalMoments: normalizeCriticalMoments(review.criticalMoments),
    aiReport: normalizeAIReport(review.aiReport),
    analyzedPositions: getSafeCount(review.analyzedPositions),
    totalPositions: getSafeCount(review.totalPositions),
    analysisVersion: getSafeCount(review.analysisVersion),
    depth: getSafeCount(review.depth),
    multiPV: getSafeCount(review.multiPV),
  };
}

function getTotalClassifications(counts: ClassificationCounts) {
  return CLASSIFICATION_ORDER.reduce(
    (total, classification) => total + getSafeCount(counts[classification]),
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
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple">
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

function LockedReportSection() {
  return (
    <Panel className="flex flex-col items-center gap-2 text-center">
      <LockKeyhole size={24} className="text-gold" aria-hidden />
      <strong className="text-sm">{TRIAL_LOCK_LABEL}</strong>
    </Panel>
  );
}

// --------------------------------------------------
// ACCURACY CARD
// --------------------------------------------------

function AccuracyCard({
  color,
  player,
  selected,
  onSelect,
}: {
  color: PlayerColor;
  player: PlayerReview;
  selected: boolean;
  onSelect: (color: PlayerColor) => void;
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
    <Panel className={`relative overflow-hidden transition-colors hover:border-gold/50 ${selected ? "ring-2 ring-gold/75" : ""}`}>
      <button
        type="button"
        aria-label={`Analyze ${getSideName(color)}`}
        aria-pressed={selected}
        onClick={() => onSelect(color)}
        className="absolute inset-0 z-10 cursor-pointer rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-gold"
      />
      <div
        className={`pointer-events-none absolute -right-10 -top-10 size-36 rounded-full blur-3xl ${isWhite ? "bg-purple/15" : "bg-gold/12"
          }`}
      />

      <div className="relative flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`size-3.5 rounded-full border ${isWhite
                  ? "border-white/50 bg-white"
                  : "border-white/30 bg-zinc-800"
                }`}
            />

            <span className="text-sm font-semibold text-foreground">
              {getSideName(color)}
            </span>

            <span className="rounded-full border border-border bg-background/80 px-2 py-0.5 text-xs font-medium text-muted">
              {totalMoves} moves
            </span>
            {selected && <span className="text-xs font-medium text-gold">Selected</span>}
          </div>

          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums sm:text-4xl">
              {totalMoves ? accuracy.toFixed(1) : "\u2014"}
            </span>
            {totalMoves > 0 && <span className="text-base font-semibold text-gold">%</span>}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-green/25 bg-green/10 px-2 py-0.5 text-xs font-semibold text-green tabular-nums">
              {strongMoves} sharp/best
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${
                blunderCount > 0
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
              stroke={isWhite ? "var(--gold)" : "var(--purple)"}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>

          <span className="absolute font-mono text-xs font-bold text-foreground tabular-nums">
            {totalMoves ? Math.round(accuracy) + "%" : "\u2014"}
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
      className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-bold uppercase tracking-wide"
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
        <span className="font-mono text-xs text-muted tabular-nums">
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

function PhasePerformance({ white, black }: { white: PlayerReview; black: PlayerReview }) {
  const [selected, setSelected] = useState<GamePhase>("opening");
  const phases: GamePhase[] = ["opening", "middlegame", "endgame"];

  return (
    <div className="grid gap-3 lg:grid-cols-3 lg:gap-4">
      <div
        role="group"
        aria-label="Game phase"
        className="relative isolate grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface p-1 lg:hidden"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 col-start-1 col-end-2 row-start-1 row-end-2 rounded-lg bg-gold shadow-[var(--neo-inset)] motion-safe:transition-transform motion-safe:duration-[650ms] motion-safe:ease-[cubic-bezier(0.42,0,0.22,1)]"
          style={{ transform: `translateX(calc(${phases.indexOf(selected)} * (100% + var(--spacing))))` }}
        />
        {phases.map(phase => (
          <button
            key={phase}
            type="button"
            aria-pressed={selected === phase}
            onClick={() => setSelected(phase)}
            className="relative min-h-11 rounded-[0.5rem] text-xs font-semibold text-muted motion-safe:transition-colors motion-safe:duration-500 motion-safe:ease-in-out aria-pressed:text-primary-foreground"
          >
            {PHASE_LABELS[phase]}
          </button>
        ))}
      </div>
      {phases.map(phase => (
        <div key={phase} className={selected === phase ? "contents" : "hidden lg:contents"}>
          <PhaseCard phase={phase} white={white} black={black} />
        </div>
      ))}
    </div>
  );
}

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
    getSafeCount(whiteStats.moveCount) + getSafeCount(blackStats.moveCount);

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
            <p className="mt-0.5 text-xs text-muted">
              {Math.abs(edgeDiff) < 1
                ? "Balanced accuracy"
                : `${edgeDiff > 0 ? "White" : "Black"} edge (+${Math.abs(edgeDiff).toFixed(1)}%)`}
            </p>
          )}
        </div>

        <span className="rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-muted tabular-nums">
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
                  <span className="text-xs font-medium text-muted">{name}</span>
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

              <p className="mt-1 text-xs text-muted">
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
        <p className="text-sm font-semibold text-foreground">Analyze player</p>
        <p className="mt-1 text-xs text-muted">
          Choose whose game-wide analysis metrics to inspect.
        </p>
      </div>

      <div className="flex rounded-lg border border-border bg-background p-1">
        {(["white", "black"] as const).map((color) => (
          <button
            key={color}
            type="button"
            aria-pressed={selectedColor === color}
            onClick={() => onChange(color)}
            className={`rounded-md px-5 py-2 text-xs font-semibold capitalize transition-colors ${
              selectedColor === color
                ? "bg-purple text-primary-foreground"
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


function GameAnalysisBreakdownSection({
  moves,
  positions,
  player,
  selectedColor,
  gameId,
}: {
  moves: { nodeId: string; ply: number }[];
  positions: ReviewPosition[];
  player: PlayerReview;
  selectedColor: PlayerColor;
  gameId: string;
}) {
  const analysis = player.analysis;

  return (
    <div className="space-y-4">
      <PieceActivityExplorer
        activity={analysis.pieceActivity}
        positions={positions}
        gameId={gameId}
        color={selectedColor}
      />

      <TacticalPlayExplorer
        moves={moves}
        analysis={analysis.tacticalPlay}
        color={selectedColor}
        gameId={gameId}
      />

      <SpaceControlExplorer
        analysis={analysis.spaceControl}
        color={selectedColor}
      />

      <DevelopmentExplorer
        analysis={analysis.development}
        color={selectedColor}
      />
    </div>
  );
}
// --------------------------------------------------
// PAWN STRUCTURES
// --------------------------------------------------

const PAWN_FEATURE_PRIORITY: Record<PawnStructureFeature["type"], number> = {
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

function PawnFeatureCard({ feature }: { feature: PawnStructureFeature }) {
  const isStrength = feature.type === "passedPawns";

  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`size-2 rounded-full ${
              isStrength ? "bg-green" : "bg-orange-400"
            }`}
          />

          <span className="text-sm font-semibold text-foreground">
            {PAWN_FEATURE_LABELS[feature.type] ?? "Pawn feature"}
          </span>
        </div>

        <span
          className={`rounded-md px-2 py-1 text-xs font-semibold ${
            feature.color === "white"
              ? "bg-foreground/10 text-foreground"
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
              className="rounded-md border border-border bg-surface px-2 py-1 font-mono text-xs text-purple"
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
  const sortedSnapshots = [...snapshots].sort((a, b) => a.ply - b.ply);

  const result: PawnStructureSnapshot[] = [];

  const activeFeatures = new Set<PawnStructureFeature["type"]>();

  for (const snapshot of sortedSnapshots) {
    const currentFeatures = snapshot.features.filter(
      (feature) => feature.color === selectedColor,
    );

    const currentKeys = new Set(currentFeatures.map((feature) => feature.type));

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
      .filter((feature) => IMPORTANT_PAWN_FEATURES.includes(feature.type))
      .sort(
        (a, b) => PAWN_FEATURE_PRIORITY[b.type] - PAWN_FEATURE_PRIORITY[a.type],
      );

    const additionalFeatures = snapshot.features
      .filter((feature) => !IMPORTANT_PAWN_FEATURES.includes(feature.type))
      .sort(
        (a, b) => PAWN_FEATURE_PRIORITY[b.type] - PAWN_FEATURE_PRIORITY[a.type],
      );

    const score = importantFeatures.reduce(
      (total, feature) => total + PAWN_FEATURE_PRIORITY[feature.type],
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
    .sort((a, b) => a.snapshot.ply - b.snapshot.ply);

  const visibleSnapshots = showAllPositions
    ? preparedSnapshots
    : rankedSnapshots;

  const importantPositionCount = preparedSnapshots.filter(
    (item) => item.score > 0,
  ).length;

  const totalWeaknesses = preparedSnapshots.reduce(
    (total, item) =>
      total +
      item.importantFeatures.filter((feature) => feature.type !== "passedPawns")
        .length,
    0,
  );

  const totalPassedPawns = preparedSnapshots.reduce(
    (total, item) =>
      total +
      item.importantFeatures.filter((feature) => feature.type === "passedPawns")
        .length,
    0,
  );

  if (playerSnapshots.length === 0) {
    return (
      <Panel>
        <p className="py-6 text-center text-sm text-muted">
          No notable pawn structures were recorded for {selectedColor}.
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
            No major pawn structure findings were recorded for {selectedColor}.
          </p>

          <button
            onClick={() => setShowAllPositions(!showAllPositions)}
            className="mt-4 text-xs font-semibold text-purple hover:text-purple/80"
          >
            {showAllPositions ? "Hide positions" : "Show recorded positions"}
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
              {importantPositionCount} positions contain notable pawn structures
              for {selectedColor}.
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
                    {remainingImportant.length} more important findings are
                    hidden.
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

function getCriticalMomentHeading(classification?: MoveClassification) {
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
                className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                  swingPositive
                    ? "border-green/25 bg-green/10 text-green"
                    : "border-red-400/25 bg-red-400/10 text-red-400"
                  }`}
              >
                {swingPositive ? `+${swingPawns}` : swingPawns} swing
              </span>
            </div>

            {moment.classification && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <ClassificationBadge classification={moment.classification} />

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
            <p className="text-xs uppercase tracking-wider text-muted">
              Before
            </p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground">
              {formatEvaluation(moment.evaluationBeforeWhiteCp)}
            </p>
          </div>

          <ArrowRight size={15} className="text-gold/70" aria-hidden="true" />

          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-muted">After</p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground">
              {formatEvaluation(moment.evaluationAfterWhiteCp)}
            </p>
          </div>
        </div>

        <p className="mt-1.5 text-xs text-muted">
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
  review,
  color,
}: {
  review: DetailedReview;
  color: PlayerColor;
}) {
  const [reports, setReports] = useState<Record<PlayerColor, GameAIReport> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { gameId, mainlineSignature, depth } = review;
  const cached = Boolean(review.white.aiReport && review.black.aiReport);
  const report = reports?.[color] ?? review[color].aiReport;

  useEffect(() => {
    if (cached || reports) return;
    const section = document.getElementById("coaching");
    if (!section) return;
    const controller = new AbortController();
    async function generate() {
      try {
        const response = await api.post<Record<PlayerColor, GameAIReport>>(
          `/api/games/${gameId}/review/coaching`,
          { mainlineSignature, depth },
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) setReports(response.data);
      } catch (cause) {
        if (controller.signal.aborted) return;
        const message = api.isAxiosError(cause) && cause.response?.data?.message;
        setError(typeof message === "string" ? message : "AI coaching is temporarily unavailable.");
      }
    }

    // Start once as the report comes into view, even if the player changes.
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        void generate();
      }
    }, { rootMargin: "350px" });
    observer.observe(section);
    return () => {
      controller.abort();
      observer.disconnect();
    };
  }, [attempt, cached, depth, gameId, mainlineSignature, reports]);

  if (!report) {
    return (
      <Panel>
        <div className="py-6 text-center" role="status">
          {error ? (
            <>
              <p className="text-sm text-muted">{error}</p>
              <button type="button" onClick={() => {
                setError(null);
                setAttempt(value => value + 1);
              }} className="mt-3 cursor-pointer rounded-lg bg-purple px-4 py-2 text-xs font-semibold text-primary-foreground">
                Retry AI report
              </button>
            </>
          ) : (
            <>
              <LoaderCircle className="mx-auto size-6 animate-spin text-purple" />
              <p className="mt-3 text-sm text-muted">Preparing coaching notes from the engine review…</p>
            </>
          )}
        </div>
        {review.aiReport && (
          <details className="text-sm text-muted">
            <summary className="cursor-pointer">Previous game summary</summary>
            <p className="mt-2">{review.aiReport.summary}</p>
          </details>
        )}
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
      title: "Weaknesses",
      items: report.weaknesses,
      icon: TrendingDown,
      color: "text-orange-300",
      background: "bg-orange-400/10",
    },
    {
      title: "What to practice",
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

            <span className="text-xs font-bold uppercase tracking-[0.18em] text-purple">
              {getSideName(color)} · AI coach summary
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
                <p className="text-xs text-muted">No observations recorded.</p>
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
  const access = useAccess();
  const canUpgrade = access?.limited === false;
  const limited = access?.limited === true;
  const { jobs } = useReviewManager();
  const latestCompletion = jobs.findLast(
    (job) => job.gameId === gameId && job.status === "completed",
  )?.createdAt;
  const [state, setState] = useState<ReportState>({
    status: "loading",
  });

  const [viewColor, setSelectedColor] = useState<PlayerColor>();
  const [activeSection, setActiveSection] =
    useState<ReportSectionId>("overview");
  const [selectedGraphNodeId, setSelectedGraphNodeId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    async function fetchReport() {
      try {
        const response = await api.get(
          `/api/games/${gameId}/review?view=details`,
        );

        const data = response.data;

        const rawReview =
          data?.review ?? data?.data?.review ?? data?.data ?? data;

        if (
          !rawReview ||
          typeof rawReview !== "object" ||
          !Array.isArray(rawReview.moves)
        ) {
          throw new Error("The detailed review response is invalid.");
        }

        if (rawReview.status !== "completed") {
          throw new Error("This game review is not completed yet.");
        }

        if (
          !rawReview.white ||
          !rawReview.black ||
          typeof rawReview.white !== "object" ||
          typeof rawReview.black !== "object"
        ) {
          throw new Error("The review is missing player statistics.");
        }

        const review = normalizeReview(rawReview);

        if (active) {
          setSelectedColor(undefined);
          setState({
            status: "ready",
            review,
          });
        }
      } catch (error) {
        if (!active) return;

        const message = api.isAxiosError(error)
          ? (error.response?.data?.message ??
            "Unable to load the detailed game report.")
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
  }, [gameId, latestCompletion, limited]);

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
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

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
      const match = moves.find((move) => move.nodeId === selectedGraphNodeId);
      if (match) return match;
    }

    return biggestSwingMove ?? moves[0];
  }, [state, selectedGraphNodeId, biggestSwingMove]);

  const scrollToSection = (sectionId: ReportSectionId) => {
    setActiveSection(sectionId);
    const element = document.getElementById(sectionId);
    element?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
  };

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (state.status === "loading") {
    return (
      <div className="cb-loading" role="status">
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
            href={`/games/${gameId}?tab=review`}
            className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
          >
            <ArrowLeft size={15} />
            Open review options
          </Link>
        </Panel>
      </div>
    );
  }

  // --------------------------------------------------
  // READY
  // --------------------------------------------------

  const review = state.review;
  // Inspecting the other player's analysis never changes the saved account side.
  const selectedColor = viewColor ?? (review.playerColor === "black" ? "black" : "white");

  const moments = visibleCriticalMoments(review, selectedColor);
  const index = moments.findIndex(
    (moment) => moment.nodeId === spotlightMove?.nodeId,
  );
  const current = moments[index];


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
    <div className="cb-report space-y-5">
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

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background/70 px-3 py-1.5">
              <Sparkles size={13} className="text-gold" />
              <span className="font-mono text-xs font-semibold text-gold">
                {reviewName(review.depth)} · Depth {review.depth}
              </span>
              <span className="text-xs text-muted">
                · {review.engineVersion}
              </span>
              {canUpgrade && !review.breakdownLocked && review.depth !== ADVANCED_REVIEW_DEPTH && (
                <Link
                  href={`/games/${gameId}?tab=review`}
                  className="text-xs font-semibold text-purple hover:underline"
                >
                  Upgrade to Advanced
                </Link>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="mb-1.5 flex items-center gap-2">
                <ChartNoAxesCombined size={16} className="text-gold" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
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

          <div className="mt-4">
            <ReviewPractice gameId={gameId} side={review.playerColor} count={review.puzzleCount}
              onSaved={(playerColor, puzzleCount) => {
                if (playerColor !== review.playerColor) setSelectedColor(undefined);
                setState({ status: "ready", review: { ...review, playerColor, puzzleCount } });
              }} />
          </div>

          {/* Quick Curiosity Pulse Strip */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-border/80 bg-background/75 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-muted">
                <Target size={13} className="text-purple" />
                <span className="text-xs">Moves reviewed</span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {totalReviewedMoves}
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-background/75 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-muted">
                {review.breakdownLocked
                  ? <LockKeyhole size={13} className="text-gold" aria-hidden />
                  : <Award size={13} className="text-gold" aria-hidden />}
                <span className="text-xs">Critical moments</span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {review.breakdownLocked ? "Locked" : (
                  <>
                    {moments.length}{" "}
                    <span className="text-xs font-medium text-muted">for {getSideName(selectedColor)}</span>
                  </>
                )}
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
                <span className="text-xs">Biggest swing</span>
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
                <span className="text-xs">Accuracy lead</span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {!getTotalClassifications(review.white.counts) || !getTotalClassifications(review.black.counts)
                  ? "No comparison" : leadingSide === "Balanced"
                  ? "Balanced"
                  : `${leadingSide} +${accuracyGap.toFixed(1)}%`}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* STICKY NAVIGATION & PLAYER SWITCHER */}
      <div className="sticky top-16 lg:top-2 z-30 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border/90 bg-surface/90 px-3 py-2.5 shadow-[0_12px_30px_rgba(0,0,0,0.4)] backdrop-blur-md">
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
                aria-current={active ? "location" : undefined}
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

        <div className="hidden shrink-0 items-center gap-1 rounded-lg border border-border bg-background p-1 lg:flex">
          {(["white", "black"] as const).map((color) => (
            <button
              key={color}
              type="button"
              aria-pressed={selectedColor === color}
              onClick={() => setSelectedColor(color)}
              className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                selectedColor === color
                  ? "bg-purple text-primary-foreground"
                  : "text-muted hover:text-foreground"
                }`}
            >
              {color}
            </button>
          ))}
        </div>
      </div>

      {/* 01 / OVERVIEW + EVALUATION STORYLINE */}
      <section id="overview" className="scroll-mt-44 lg:scroll-mt-24 space-y-4">
        <SectionHeading
          eyebrow="01 / Performance & Momentum"
          title="Overall performance"
          description={review.breakdownLocked
            ? "Select White or Black to explore that player’s pawn structure and AI coaching."
            : "Select White or Black to explore that player’s pieces, key moments and AI coaching."}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          {(["white", "black"] as const).map(color => (
            <AccuracyCard
              key={color}
              color={color}
              player={review[color]}
              selected={selectedColor === color}
              onSelect={setSelectedColor}
            />
          ))}
        </div>

        {moments.length > 0 && (
          <div className="rounded-xl border border-purple/25 bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold">
                Key decisions · {getSideName(selectedColor)}
              </h3>
              <div className="flex items-center gap-2 text-sm">
                <button
                  className="cb-tool"
                  disabled={index <= 0}
                  onClick={() =>
                    setSelectedGraphNodeId(moments[index - 1].nodeId)
                  }
                >
                  Back
                </button>
                <span className="tabular-nums">
                  {index + 1} / {moments.length}
                </span>
                <button
                  className="cb-tool"
                  onClick={() =>
                    setSelectedGraphNodeId(
                      moments[(index + 1) % moments.length].nodeId,
                    )
                  }
                >
                  {index < 0
                    ? "Start"
                    : index === moments.length - 1
                      ? "Restart"
                      : "Next"}
                </button>
              </div>
            </div>
            <p
              aria-live="polite"
              className="mt-2 wrap-break-word text-sm text-muted"
            >
              {current
                ? `Move ${getMoveNumber(current.ply)} · ${current.moveUci} — ${current.reason}`
                : "Step through this side’s critical moves on the graph."}
            </p>
          </div>
        )}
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
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-purple">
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
                      <p className="text-xs uppercase tracking-wider text-muted">
                        Before
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                        {formatEvaluation(
                          spotlightMove.evaluationBeforeWhiteCp,
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-background/75 p-2.5">
                      <p className="text-xs uppercase tracking-wider text-muted">
                        After
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                        {formatEvaluation(spotlightMove.evaluationAfterWhiteCp)}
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
      <section id="quality" className="scroll-mt-44 lg:scroll-mt-24">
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
      <section id="phases" className="scroll-mt-44 lg:scroll-mt-24">
        <SectionHeading
          eyebrow="03 / Game phases"
          title="Phase-by-phase performance"
          description="Accuracy measures estimated score lost per move. Each phase uses its own evaluation swings. Material, development and move number determine the boundaries."
        />

        <PhasePerformance key={gameId} white={review.white} black={review.black} />
      </section>

      {/* PLAYER SELECTION CONTEXT BANNER */}
      {!review.breakdownLocked && (
        <PlayerColorSwitch selectedColor={selectedColor} onChange={setSelectedColor} />
      )}

      {/* 04 / GAME ANALYSIS BREAKDOWN */}
      <section id="breakdown" className="scroll-mt-44 lg:scroll-mt-24">
        <SectionHeading
          eyebrow="04 / Game-wide performance"
          title="Game Analysis Breakdown"
          description={review.breakdownLocked ? undefined : `Inspecting ${getSideName(selectedColor)}'s piece activity, tactical precision, and positional factors.`}
        />

        {review.breakdownLocked ? (
          <LockedReportSection />
        ) : (
          <GameAnalysisBreakdownSection
            key={selectedColor}
            moves={review.moves}
            positions={review.positions}
            player={review[selectedColor]}
            selectedColor={selectedColor}
            gameId={gameId}
          />
        )}
      </section>

      {/* 05 / PAWN STRUCTURES */}
      <section id="pawns" className="scroll-mt-44 lg:scroll-mt-24">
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
      <section id="moments" className="scroll-mt-44 lg:scroll-mt-24">
        <SectionHeading
          eyebrow="06 / Key positions"
          title="Critical moments"
          description={review.breakdownLocked ? undefined : `Important decisions for ${getSideName(selectedColor)} where the evaluation shifted sharply.`}
        />

        {review.breakdownLocked ? (
          <LockedReportSection />
        ) : moments.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {moments.map((moment, index) => (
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
              No critical moments were recorded for {getSideName(selectedColor)}
              .
            </p>
          </Panel>
        )}
      </section>

      {/* 07 / AI REPORT */}
      <section id="coaching" className="scroll-mt-44 lg:scroll-mt-24">
        <SectionHeading
          eyebrow="07 / Coaching"
          title="AI game report"
          description={`Strengths, weaknesses and training ideas for ${getSideName(selectedColor)}.`}
        />

        <AIReportSection
          key={`${review._id}:${review.mainlineSignature}:${review.depth}`}
          review={review}
          color={selectedColor}
        />
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border pt-3 pr-12">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            {review.analyzedPositions} / {review.totalPositions} positions
            analyzed · Analysis version {review.analysisVersion}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: window.matchMedia(
                    "(prefers-reduced-motion: reduce)",
                  ).matches
                    ? "instant"
                    : "smooth",
                })
              }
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
