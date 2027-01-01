"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Chess } from "chess.js";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Cpu,
  Lightbulb,
  Puzzle,
  RotateCcw,
  Sparkles,
  Swords,
} from "lucide-react";

import ChessBoard, { type MoveAccuracy } from "@/app/components/chess/ChessBoard";
import EvalBar from "@/app/components/Engine/EvalBar";
import EngineLines from "@/app/components/Engine/EngineLines";
import OpeningMiniBoard from "@/app/components/opening/OpeningMiniBoard";
import OpeningTraitBars from "@/app/components/opening/OpeningTraitBars";
import OpeningTraitRadar from "@/app/components/opening/OpeningTraitRadar";
import type { OpeningTraitScores } from "@/backend/lib/openings/openingCatalog";

type LabPillar = "brilliant" | "openings" | "telemetry";

const FISCHER_CHALLENGE_FEN =
  "4q2k/2r1r1p1/4Pn1p/p1p2R2/P2pQ2P/1P1B1R2/6P1/6K1 w - - 9 38";

const CANDIDATE_MOVES = [
  {
    san: "Rxf6",
    label: "38. Rxf6!",
    accuracy: "Brilliant" as MoveAccuracy,
    evalScore: 5.2,
    verdict:
      "Brilliant! Eliminates Black's f6 knight, shatters the kingside pawn cover after 38...gxf6 39. Rxf6, and opens the b1-h7 diagonal.",
  },
  {
    san: "Bc4",
    label: "38. Bc4",
    accuracy: "Good" as MoveAccuracy,
    evalScore: 1.5,
    verdict:
      "Solid centralizing move, but Black holds f6 for now. Can you find the decisive sacrifice on the f-file?",
  },
  {
    san: "Qe5",
    label: "38. Qe5",
    accuracy: "Inaccuracy" as MoveAccuracy,
    evalScore: 0.9,
    verdict:
      "Centralizes the queen, yet lets Black regroup defensively. Look closer at the defender on f6!",
  },
] as const;

const OPENING_PREVIEWS: {
  slug: string;
  name: string;
  eco: string;
  side: "white" | "black";
  pgn: string;
  lineCount: number;
  styleTag: string;
  trapHighlight: string;
  traits: OpeningTraitScores;
}[] = [
  {
    slug: "sicilian-defense",
    name: "Sicilian Defense",
    eco: "B20–B99",
    side: "black",
    pgn: "1. e4 c5",
    lineCount: 280,
    styleTag: "Sharp Counterattack",
    trapHighlight:
      "Siberian Trap (Nd4! → Qh2#) punishes careless h3? in the Smith-Morra.",
    traits: {
      positional: 68,
      tactical: 92,
      aggressive: 90,
      defensive: 58,
      basic: 45,
      theory: 96,
    },
  },
  {
    slug: "italian-game",
    name: "Italian Game",
    eco: "C50–C59",
    side: "white",
    pgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4",
    lineCount: 95,
    styleTag: "Classical Pressure",
    trapHighlight:
      "Blackburne Shilling & Fried Liver motifs hinge on immediate tension at f7.",
    traits: {
      positional: 78,
      tactical: 80,
      aggressive: 76,
      defensive: 62,
      basic: 92,
      theory: 78,
    },
  },
  {
    slug: "ruy-lopez",
    name: "Ruy Lopez",
    eco: "C60–C99",
    side: "white",
    pgn: "1. e4 e5 2. Nf3 Nc6 3. Bb5",
    lineCount: 185,
    styleTag: "Strategic Squeeze",
    trapHighlight:
      "Noah's Ark Trap catches greedy bishops on b3 when Black locks c5-c4.",
    traits: {
      positional: 94,
      tactical: 74,
      aggressive: 72,
      defensive: 78,
      basic: 68,
      theory: 94,
    },
  },
];

const SAMPLE_ENGINE_LINES = [
  {
    multipv: 1,
    move: "f5f6",
    pv: "f5f6 g7f6 f3f6 h8g8 d3c4",
    evaluation: 5.2,
    mate: null,
  },
  {
    multipv: 2,
    move: "d3c4",
    pv: "d3c4 f6e4 c4d3 e4f6 f5f6",
    evaluation: 1.5,
    mate: null,
  },
  {
    multipv: 3,
    move: "e4e5",
    pv: "e4e5 c7c6 e5e4 f6e4 f5f8",
    evaluation: 0.9,
    mate: null,
  },
];

const CLASSIFICATION_BADGES: {
  name: string;
  symbol: ReactNode;
  tone: string;
  exampleMove: string;
  evalDelta: string;
  note: string;
}[] = [
  {
    name: "Brilliant",
    symbol: "!!",
    tone: "border-cyan-400/40 bg-cyan-400/10 text-cyan-300",
    exampleMove: "38. Rxf6!!",
    evalDelta: "+5.2 winning",
    note: "Unexpected sacrifice that breaks open the king or flips evaluation cleanly.",
  },
  {
    name: "Best",
    symbol: "★",
    tone: "border-green/40 bg-green/10 text-green",
    exampleMove: "39. Rxf6+",
    evalDelta: "0.00 loss",
    note: "Matches Stockfish's top Multi-PV engine choice under exact calculation.",
  },
  {
    name: "Book Theory",
    symbol: (
      <BookOpen
        className="size-[58%] shrink-0"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    ),
    tone: "border-gold/40 bg-gold/10 text-gold",
    exampleMove: "3. Bb5",
    evalDelta: "Lichess Master",
    note: "Automatically detected via Lichess Opening Explorer before calculation begins.",
  },
  {
    name: "Blunder",
    symbol: "??",
    tone: "border-red-400/40 bg-red-400/10 text-red-300",
    exampleMove: "9. h3??",
    evalDelta: "-3.4 drop",
    note: "Flags costly tactical oversights and converts them into instant trap drills.",
  },
];

const STAGE_META: Record<
  LabPillar,
  { code: string; status: string; title: string }
> = {
  brilliant: {
    code: "01 / TACTICS",
    status: "INTERACTIVE BOARD",
    title: "Fischer vs. Spassky · Move 38",
  },
  openings: {
    code: "02 / REPERTOIRE",
    status: "TRAIT RADAR & TRAPS",
    title: "Signature Opening Blueprint",
  },
  telemetry: {
    code: "03 / ENGINE + AI",
    status: "STOCKFISH 19 LITE · DEPTH 20",
    title: "Multi-PV & Move Classification",
  },
};

export default function HomeDiscoveryLab() {
  const [activePillar, setActivePillar] = useState<LabPillar>("brilliant");

  // Pillar 1: Interactive 38. Rxf6! Mini Challenge
  const [challengeFen, setChallengeFen] = useState(FISCHER_CHALLENGE_FEN);
  const [challengeLastMove, setChallengeLastMove] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [challengeAccuracy, setChallengeAccuracy] = useState<
    MoveAccuracy | undefined
  >(undefined);
  const [challengeEval, setChallengeEval] = useState(1.6);
  const [challengeStatus, setChallengeStatus] = useState(
    "White to move. Play 38. Rxf6! directly on the board or test a candidate move.",
  );
  const [solvedChallenge, setSolvedChallenge] = useState(false);

  // Pillar 2: Opening Preview Selection
  const [selectedOpeningIdx, setSelectedOpeningIdx] = useState(0);
  const currentOpening = OPENING_PREVIEWS[selectedOpeningIdx];

  // Pillar 3: Selected Badge Inspector
  const [selectedBadgeIdx, setSelectedBadgeIdx] = useState(0);
  const activeBadge = CLASSIFICATION_BADGES[selectedBadgeIdx];

  const resetChallenge = () => {
    setChallengeFen(FISCHER_CHALLENGE_FEN);
    setChallengeLastMove(null);
    setChallengeAccuracy(undefined);
    setChallengeEval(1.6);
    setSolvedChallenge(false);
    setChallengeStatus(
      "White to move. Play 38. Rxf6! directly on the board or test a candidate move.",
    );
  };

  const applyCandidateMove = (san: string) => {
    const chess = new Chess(FISCHER_CHALLENGE_FEN);
    const played = chess.move(san);
    if (!played) return;

    const matched = CANDIDATE_MOVES.find((item) => item.san === played.san);
    setChallengeFen(chess.fen());
    setChallengeLastMove({ from: played.from, to: played.to });

    if (played.san === "Rxf6") {
      setChallengeAccuracy("Brilliant");
      setChallengeEval(5.2);
      setSolvedChallenge(true);
      setChallengeStatus(
        matched?.verdict ?? "38. Rxf6!! Decisive exchange sacrifice.",
      );
      return;
    }

    setSolvedChallenge(false);
    setChallengeAccuracy(matched?.accuracy ?? "Inaccuracy");
    setChallengeEval(matched?.evalScore ?? 0.8);
    setChallengeStatus(
      matched?.verdict ??
        `${played.san} keeps tension, but Black can still defend. Try resetting and finding the sacrifice!`,
    );
  };

  const handleBoardDrop = (from: string, to: string): boolean => {
    const chess = new Chess(FISCHER_CHALLENGE_FEN);
    try {
      const move = chess.move({ from, to, promotion: "q" });
      applyCandidateMove(move.san);
      return true;
    } catch {
      return false;
    }
  };

  const pillarButtonClass = useMemo(
    () => (pillar: LabPillar) =>
      `group relative flex w-full cursor-pointer items-start gap-3 overflow-hidden rounded-2xl border p-4 md:max-[72rem]:flex-col 2xl:gap-4 2xl:p-5 text-left transition-all duration-200 ${
        activePillar === pillar
          ? "border-border border-l-2 border-l-gold bg-surface-elevated shadow-[0_14px_38px_rgba(0,0,0,0.4)]"
          : "border-border bg-surface/75 hover:border-purple/40 hover:bg-surface-elevated/55"
      }`,
    [activePillar],
  );

  const currentStage = STAGE_META[activePillar];

  return (
    <section
      id="analysis"
      aria-label="Interactive ChessBuddy Lab"
      className="relative overflow-x-clip border-t border-border bg-background px-4 py-14 text-foreground sm:px-6 sm:py-16 lg:px-0"
    >
      {/* Subtle ambient glow matching site palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 left-1/4 size-80 rounded-full bg-purple/10 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-1/5 bottom-12 size-72 rounded-full bg-gold/8 blur-[120px]"
      />

      <div className="relative mx-auto w-full max-w-380 lg:w-[92%]">
        <div className="discovery-heading mb-9">
          <span className="section-label">INTERACTIVE DISCOVERY LAB</span>

          <h2>
            Test an idea.
            <br />
            <em>Feel the difference.</em>
          </h2>

          <p>
            Try a real grandmaster sacrifice, inspect 6-axis opening radars, and
            preview how Stockfish and AI decode every critical move.
          </p>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 min-[72rem]:grid-cols-[clamp(20rem,30%,26.875rem)_minmax(0,1fr)] 2xl:gap-8">
          {/* Left: 3 Discovery Pillars */}
          <div className="flex min-w-0 flex-col justify-between gap-4">
            <div className="grid gap-4 md:grid-cols-3 min-[72rem]:grid-cols-1">
              <button
                type="button"
                onClick={() => setActivePillar("brilliant")}
                className={pillarButtonClass("brilliant")}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -bottom-4 font-serif text-7xl text-foreground/3"
                >
                  ♜
                </span>

                <div
                  className={`flex size-12 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    activePillar === "brilliant"
                      ? "border-gold/45 bg-gold/15 text-gold"
                      : "border-border bg-background text-muted group-hover:text-gold"
                  }`}
                >
                  <Sparkles size={20} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-purple">
                      01 · Try It Live
                    </p>
                    {activePillar === "brilliant" && (
                      <span className="size-1.5 rounded-full bg-gold shadow-[0_0_8px_var(--gold)]" />
                    )}
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold text-foreground">
                    Spot Fischer&apos;s Sacrifice
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    Play Move 38 directly on the board and watch the evaluation
                    leap.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActivePillar("openings")}
                className={pillarButtonClass("openings")}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -bottom-4 font-serif text-7xl text-foreground/3"
                >
                  ♞
                </span>

                <div
                  className={`flex size-12 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    activePillar === "openings"
                      ? "border-purple/50 bg-purple/15 text-purple"
                      : "border-border bg-background text-muted group-hover:text-purple"
                  }`}
                >
                  <BookOpen size={20} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-purple">
                      02 · Repertoire Explorer
                    </p>
                    {activePillar === "openings" && (
                      <span className="size-1.5 rounded-full bg-purple shadow-[0_0_8px_var(--purple)]" />
                    )}
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold text-foreground">
                    Openings, Radars &amp; Traps
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    Inspect 6-axis tactical profiles, traps, and named lines at a
                    glance.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActivePillar("telemetry")}
                className={pillarButtonClass("telemetry")}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -bottom-4 font-serif text-7xl text-foreground/3"
                >
                  ♚
                </span>

                <div
                  className={`flex size-12 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    activePillar === "telemetry"
                      ? "border-gold/45 bg-gold/15 text-gold"
                      : "border-border bg-background text-muted group-hover:text-gold"
                  }`}
                >
                  <Cpu size={20} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-purple">
                      03 · Engine + AI Coach
                    </p>
                    {activePillar === "telemetry" && (
                      <span className="size-1.5 rounded-full bg-gold shadow-[0_0_8px_var(--gold)]" />
                    )}
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold text-foreground">
                    Stockfish Multi-PV &amp; Badges
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    Inspect engine candidate lines and move accuracy
                    classifications.
                  </p>
                </div>
              </button>
            </div>

            {/* Quick Workspace Jumps */}
            <div className="rounded-2xl border border-border/80 bg-surface/65 p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                Jump Straight Into Training
              </p>

              <div className="mt-3 flex flex-wrap gap-2.5">
                <Link
                  href="/openings"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-purple/35 bg-purple/10 px-3.5 py-2 text-xs font-semibold text-purple transition-colors hover:bg-purple/20"
                >
                  <BookOpen size={14} />
                  Openings
                </Link>

                <Link
                  href="/puzzles"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gold/35 bg-gold/10 px-3.5 py-2 text-xs font-semibold text-gold transition-colors hover:bg-gold/20"
                >
                  <Puzzle size={14} />
                  Daily Puzzle
                </Link>

                <Link
                  href="/games"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
                >
                  <Brain size={14} />
                  My Games
                </Link>
              </div>
            </div>
          </div>

          {/* Right: Live Interactive Stage */}
          <div className="relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-[0_24px_65px_rgba(0,0,0,0.5)]">
            {/* Top gradient accent bar */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-purple/50 via-gold/75 to-purple/50"
            />

            {/* Stage Top Chrome Bar */}
            <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-background/50 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] font-bold tracking-widest text-purple">
                  {currentStage.code}
                </span>
                <span className="h-3.5 w-px bg-border" aria-hidden="true" />
                <span className="text-sm font-semibold text-foreground">
                  {currentStage.title}
                </span>
              </div>

              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-[11px] font-semibold text-cream">
                <span className="status-dot" />
                {currentStage.status}
              </span>
            </div>

            {/* Stage Body */}
            <div className="@container relative flex flex-1 flex-col justify-center p-4 sm:p-6 2xl:p-8">
              {/* Subtle chessboard lattice accent */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-4 right-5 hidden grid-cols-4 gap-0.5 opacity-[0.04] sm:grid"
              >
                {Array.from({ length: 16 }).map((_, idx) => {
                  const row = Math.floor(idx / 4);
                  const col = idx % 4;
                  return (
                    <span
                      key={idx}
                      className={`size-4 rounded-xs ${
                        (row + col) % 2 === 0 ? "bg-cream" : "bg-purple"
                      }`}
                    />
                  );
                })}
              </div>

              {activePillar === "brilliant" && (
                <div className="relative grid grid-cols-1 items-center gap-5 @min-[39rem]:grid-cols-[minmax(0,1.25fr)_minmax(17rem,1fr)] @min-[50rem]:gap-8">
                  <div className="mx-auto w-full max-w-120 rounded-2xl border border-purple/25 bg-background/70 p-2.5 @min-[45rem]:p-3.5 shadow-[0_18px_45px_rgba(0,0,0,0.45)]">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1 px-1">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                        White to move
                      </span>
                      <span
                        className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                          solvedChallenge
                            ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-300"
                            : "border-gold/30 bg-gold/10 text-gold"
                        }`}
                      >
                        EVAL +{challengeEval.toFixed(1)}
                        {solvedChallenge ? " !!" : ""}
                      </span>
                    </div>

                    <div className="mx-auto flex w-full items-stretch gap-3 [&>[role=meter]]:my-9">
                      <div className="min-w-0 flex-1">
                        <ChessBoard
                          position={challengeFen}
                          bestMove={solvedChallenge ? undefined : "f5f6"}
                          moveAccuracy={challengeAccuracy}
                          lastMove={challengeLastMove}
                          isDraggable={!solvedChallenge}
                          onPieceDrop={handleBoardDrop}
                          showAccuracy={Boolean(challengeAccuracy)}
                        />
                      </div>

                      <EvalBar evaluation={challengeEval} height="auto" />
                    </div>
                  </div>

                  <div className="flex flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-gold">
                        {solvedChallenge ? (
                          <>
                            <CheckCircle2 size={12} />
                            Sacrifice Found
                          </>
                        ) : (
                          "World Championship · 1972"
                        )}
                      </span>

                      <button
                        type="button"
                        onClick={resetChallenge}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-gold/40 hover:text-gold"
                      >
                        <RotateCcw size={13} />
                        Reset
                      </button>
                    </div>

                    <h3 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
                      Can you find White&apos;s breakthrough?
                    </h3>

                    <div
                      className={`mt-4 rounded-xl border p-4 text-sm leading-relaxed ${
                        solvedChallenge
                          ? "border-green/35 bg-green/10 text-cream"
                          : challengeAccuracy
                            ? "border-gold/35 bg-gold/10 text-cream"
                            : "border-border bg-background/70 text-muted"
                      }`}
                    >
                      <p>{challengeStatus}</p>
                    </div>

                    <div className="mt-5">
                      <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                        Test a Candidate Move
                      </p>

                      <div className="flex flex-wrap gap-2.5">
                        {CANDIDATE_MOVES.map((candidate) => (
                          <button
                            key={candidate.san}
                            type="button"
                            onClick={() => applyCandidateMove(candidate.san)}
                            className={`cursor-pointer rounded-xl border px-3.5 py-2 font-mono text-xs font-semibold transition-all ${
                              candidate.san === "Rxf6" && solvedChallenge
                                ? "border-gold bg-primary text-primary-foreground shadow-[0_0_20px_rgba(250,204,21,0.25)]"
                                : "border-border bg-background text-cream hover:border-purple/50 hover:text-gold"
                            }`}
                          >
                            {candidate.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-5">
                      <span className="flex items-center gap-1.5 text-xs text-muted">
                        <Lightbulb size={14} className="text-gold" />
                        Drag Rook f5 → f6 to verify
                      </span>

                      <Link
                        href="/puzzles"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                      >
                        Daily Puzzle
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {activePillar === "openings" && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                    <div className="flex flex-wrap gap-2">
                      {OPENING_PREVIEWS.map((item, idx) => (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => setSelectedOpeningIdx(idx)}
                          className={`cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold transition-all ${
                            idx === selectedOpeningIdx
                              ? "border-gold/55 bg-primary text-primary-foreground"
                              : "border-border bg-background text-muted hover:border-purple/40 hover:text-foreground"
                          }`}
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>

                    <span className="font-mono text-xs font-semibold text-gold tabular-nums">
                      {currentOpening.lineCount} Named Lines
                    </span>
                  </div>

                  <div className="mt-6 grid grid-cols-1 items-center gap-6 @min-[37rem]:grid-cols-[minmax(0,18rem)_minmax(18rem,1fr)]">
                    <div className="mx-auto w-full max-w-72 rounded-2xl border border-purple/25 bg-background/75 p-3 shadow-inner">
                      <OpeningMiniBoard
                        pgn={currentOpening.pgn}
                        orientation={currentOpening.side}
                        className="w-full"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-border bg-background px-2.5 py-0.5 font-mono text-xs font-semibold text-muted">
                          {currentOpening.eco}
                        </span>
                        <span className="rounded-full border border-purple/35 bg-purple/10 px-3 py-0.5 text-xs font-semibold text-purple">
                          {currentOpening.styleTag}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-4">
                        <div className="min-w-0 flex-1 basis-40">
                          <h3 className="text-2xl font-bold text-foreground">
                            {currentOpening.name}
                          </h3>
                          <p className="mt-1 font-mono text-sm text-gold-soft">
                            {currentOpening.pgn}
                          </p>
                        </div>

                        <OpeningTraitRadar
                          traits={currentOpening.traits}
                          accent={
                            currentOpening.side === "white" ? "gold" : "purple"
                          }
                          className="size-24 shrink-0"
                        />
                      </div>

                      <div className="mt-4 rounded-xl border border-border/80 bg-background/55 p-4">
                        <OpeningTraitBars traits={currentOpening.traits} compact />
                      </div>

                      <div className="mt-4 rounded-xl border border-gold/25 bg-gold/10 p-3.5 text-xs text-cream">
                        <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gold">
                          <Swords size={12} />
                          Trap Spotlight
                        </p>
                        <p className="text-sm leading-relaxed text-cream/90">
                          {currentOpening.trapHighlight}
                        </p>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-1">
                        <Link
                          href={`/openings/${currentOpening.slug}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                        >
                          Train {currentOpening.name}
                          <ArrowRight size={14} />
                        </Link>

                        <Link
                          href="/openings"
                          className="text-sm font-semibold text-purple hover:text-gold"
                        >
                          All Openings →
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePillar === "telemetry" && (
                <div className="grid grid-cols-1 gap-6 @min-[36rem]:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="flex flex-col justify-between space-y-5">
                    <div className="overflow-hidden rounded-2xl border border-border bg-background/65">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
                        <span className="text-sm font-semibold text-foreground">
                          Top Engine Continuations
                        </span>
                        <span className="rounded-full border border-purple/30 bg-purple/10 px-2.5 py-0.5 font-mono text-[11px] text-purple">
                          Depth 20 / 20
                        </span>
                      </div>

                      <EngineLines
                        lines={SAMPLE_ENGINE_LINES}
                        className="bg-transparent"
                      />
                    </div>

                    {/* Interactive Move Accuracy Inspector */}
                    <div className="rounded-2xl border border-border bg-background/60 p-5">
                      <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted">
                        Click a Classification Badge to Inspect
                      </p>

                      <div className="grid grid-cols-1 gap-2.5 @min-[20rem]:grid-cols-2 @min-[42rem]:grid-cols-4">
                        {CLASSIFICATION_BADGES.map((badge, idx) => {
                          const selected = idx === selectedBadgeIdx;
                          return (
                            <button
                              key={badge.name}
                              type="button"
                              onClick={() => setSelectedBadgeIdx(idx)}
                              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-all ${
                                selected
                                  ? "border-gold/55 bg-surface-elevated"
                                  : "border-border bg-surface/60 hover:border-purple/40"
                              }`}
                            >
                              <span
                                className={`inline-flex size-6 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-bold ${badge.tone}`}
                              >
                                {badge.symbol}
                              </span>
                              <span className="text-xs font-semibold text-foreground">
                                {badge.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple/25 bg-purple/10 p-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-gold">
                              {activeBadge.exampleMove}
                            </span>
                            <span className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-purple">
                              {activeBadge.evalDelta}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-cream/90">
                            {activeBadge.note}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="hidden @min-[36rem]:flex">
                    <EvalBar evaluation={5.2} height="auto" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
