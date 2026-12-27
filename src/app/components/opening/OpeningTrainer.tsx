"use client";

import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import { useBoardViewport } from "@/app/hooks/useBoardViewport";
import styles from "./Study.module.css";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  GraduationCap,
  Info,
  Lightbulb,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  Shuffle,
  Swords,
  Target,
  X,
} from "lucide-react";
import { Chess } from "chess.js";

import ChessBoard, {
  type MoveAccuracy,
  type PromotionPiece,
} from "@/app/components/chess/ChessBoard";
import EvalBar from "@/app/components/Engine/EvalBar";
import useChessEngine from "@/app/hooks/chess/useChessEngine";
import {
  useMoveClassification,
  type Classification,
} from "@/app/hooks/chess/useMoveClassification";
import { useOpeningExplorer } from "@/app/hooks/openings/useOpeningExplorer";
import {
  useOpeningMistakeAnalysis,
  type AnalyzedPopularMove,
} from "@/app/hooks/openings/useOpeningMistakeAnalysis";
import type {
  OpeningDetail,
  OpeningLineSummary,
} from "@/backend/lib/openings/openingCatalog";
import type { BestAgainstRecommendation } from "@/backend/lib/openings/openingInsights";
import type { OpeningTrap } from "@/backend/lib/openings/openingTraps";
import type { OpeningExplorerSource } from "@/types/opening-explorer";
import OpeningBestAgainstPanel from "./OpeningBestAgainstPanel";
import OpeningStatsAndMistakesPanel from "./OpeningStatsAndMistakesPanel";
import OpeningTraitBars from "./OpeningTraitBars";
import OpeningTrapsPanel, { type ActiveTrapItem } from "./OpeningTrapsPanel";
import OpeningWeaknessesAIPanel from "./OpeningWeaknessesAIPanel";

const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const ACCURACY_LABELS: Record<Classification, MoveAccuracy> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  book: "Book",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

type TrainerTab = "lines" | "best-against" | "stats" | "traps" | "ai";
type TrainerMode = "learn" | "test" | "random-test";
type HintLevel = "none" | "piece" | "move";
type PlyFilter = "all" | "short" | "deep";

interface LineStep {
  captured?: string;
  ply: number;
  color: "w" | "b";
  from: string;
  to: string;
  san: string;
  uci: string;
  promotion?: PromotionPiece;
  fenBefore: string;
  fenAfter: string;
}

function parseLineSteps(pgn: string): LineStep[] {
  try {
    const game = new Chess();
    game.loadPgn(pgn);
    const history = game.history({ verbose: true });

    return history.map((move, index) => ({
      ply: index,
      captured: move.captured,
      color: move.color,
      from: move.from,
      to: move.to,
      san: move.san,
      uci: `${move.from}${move.to}${move.promotion ?? ""}`,
      promotion: move.promotion as PromotionPiece | undefined,
      fenBefore: move.before,
      fenAfter: move.after,
    }));
  } catch {
    return [];
  }
}

function getFenFromPgn(pgn: string): {
  fen: string;
  lastMove: { from: string; to: string } | null;
} {
  try {
    const game = new Chess();
    game.loadPgn(pgn);
    const history = game.history({ verbose: true });
    const last = history[history.length - 1];
    return {
      fen: game.fen(),
      lastMove: last ? { from: last.from, to: last.to } : null,
    };
  } catch {
    return { fen: INITIAL_FEN, lastMove: null };
  }
}

function formatMoveLabel(step: LineStep): string {
  const moveNumber = Math.floor(step.ply / 2) + 1;
  return step.color === "w"
    ? `${moveNumber}. ${step.san}`
    : `${moveNumber}... ${step.san}`;
}

function sideCode(side: "white" | "black"): "w" | "b" {
  return side === "white" ? "w" : "b";
}

function buildInitialSession(
  line: OpeningLineSummary | undefined,
  userSide: "white" | "black",
) {
  if (!line) {
    return {
      steps: [] as LineStep[],
      stepIndex: 0,
      boardFen: INITIAL_FEN,
      lastMove: null as { from: string; to: string } | null,
      moveAccuracy: undefined as MoveAccuracy | undefined,
      isComplete: true,
      status: "No lines available for this opening.",
    };
  }

  const steps = parseLineSteps(line.pgn);
  const side = sideCode(userSide);

  if (steps.length === 0) {
    return {
      steps,
      stepIndex: 0,
      boardFen: INITIAL_FEN,
      lastMove: null,
      moveAccuracy: undefined,
      isComplete: true,
      status: "Line has no moves.",
    };
  }

  if (steps[0].color !== side) {
    const firstOpp = steps[0];
    const nextIndex = 1;
    const isComplete = nextIndex >= steps.length;
    const nextStep = steps[nextIndex];

    return {
      steps,
      stepIndex: nextIndex,
      boardFen: firstOpp.fenAfter,
      lastMove: { from: firstOpp.from, to: firstOpp.to },
      moveAccuracy: undefined as MoveAccuracy | undefined,
      isComplete,
      status: isComplete
        ? "Line reached. Switch to White to play this 1-move line."
        : `Play ${formatMoveLabel(nextStep)} (${nextStep.from} → ${nextStep.to})`,
    };
  }

  return {
    steps,
    stepIndex: 0,
    boardFen: INITIAL_FEN,
    lastMove: null,
    moveAccuracy: undefined as MoveAccuracy | undefined,
    isComplete: false,
    status: `Play ${formatMoveLabel(steps[0])} (${steps[0].from} → ${steps[0].to})`,
  };
}

function resolveInitialTab(tab?: string): TrainerTab {
  if (
    tab === "best-against" ||
    tab === "stats" ||
    tab === "traps" ||
    tab === "ai"
  ) {
    return tab;
  }
  return "lines";
}

interface OpeningTrainerProps {
  opening: OpeningDetail;
  recommendations: BestAgainstRecommendation[];
  traps: OpeningTrap[];
  initialTab?: string;
}

export default function OpeningTrainer({
  opening,
  recommendations,
  traps,
  initialTab,
}: OpeningTrainerProps) {
  const initialLine = opening.lines[0];
  const initialSession = useMemo(
    () => buildInitialSession(initialLine, opening.primarySide),
    // Initial state snapshot; subsequent changes run through startSession.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [activeTab, setActiveTab] = useState<TrainerTab>(() =>
    resolveInitialTab(initialTab),
  );

  // --- Lines / Learn / Test / Randomized Test State ---
  const [userSide, setUserSide] = useState<"white" | "black">(
    opening.primarySide,
  );
  const [selectedLine, setSelectedLine] =
    useState<OpeningLineSummary>(initialLine);
  const [mode, setMode] = useState<TrainerMode>("learn");

  const [steps, setSteps] = useState<LineStep[]>(initialSession.steps);
  const [stepIndex, setStepIndex] = useState<number>(initialSession.stepIndex);
  const [maxReachedStep, setMaxReachedStep] = useState<number>(
    initialSession.stepIndex,
  );
  const [hasUserNavigated, setHasUserNavigated] = useState(false);
  const [boardFen, setBoardFen] = useState<string>(initialSession.boardFen);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    initialSession.lastMove,
  );
  const [hasWrongMove, setHasWrongMove] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [hintLevel, setHintLevel] = useState<HintLevel>("none");
  const [isComplete, setIsComplete] = useState(initialSession.isComplete);
  const [lineStatus, setLineStatus] = useState(initialSession.status);

  const [searchQuery, setSearchQuery] = useState("");
  const [plyFilter, setPlyFilter] = useState<PlyFilter>("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [showOverview, setShowOverview] = useState(false);
  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>(
    () => (initialLine ? { [initialLine.variationTag]: true } : {}),
  );
  useBoardViewport();
  const mobile = useMediaQuery("(width < 64rem)");
  const [panelOpen, setPanelOpen] = useState(Boolean(initialTab));
  const boardRef = useRef<HTMLDivElement>(null);
  const showStudyBoard = useCallback(() => {
    if (window.matchMedia("(width < 64rem)").matches) {
      setPanelOpen(false);
    } else if (window.matchMedia("(max-width: 1279px)").matches) {
      boardRef.current?.scrollIntoView({ block: "start" });
    }
  }, []);

  const tagPickerContainerRef = useRef<HTMLDivElement | null>(null);
  const overviewContainerRef = useRef<HTMLDivElement | null>(null);

  const [masteredLineIds, setMasteredLineIds] = useState<string[]>([]);
  const [randomStats, setRandomStats] = useState({
    tested: 0,
    clean: 0,
    streak: 0,
  });

  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validFenRef = useRef<string>(initialSession.boardFen);
  const validStepRef = useRef<number>(initialSession.stepIndex);
  const validLastMoveRef = useRef<{ from: string; to: string } | null>(
    initialSession.lastMove,
  );
  const hadMistakeRef = useRef(false);

  // Active study position across Stats & Mistakes, Weaknesses & AI, and Traps:
  // tracks the current board step once the user moves or steps (< / >), or
  // defaults to the selected variation's position immediately on selection.
  const selectedLinePosition = useMemo(
    () => getFenFromPgn(selectedLine.pgn),
    [selectedLine.pgn],
  );

  const currentBoardPgn = useMemo(() => {
    if (stepIndex <= 0) return "";
    return steps
      .slice(0, stepIndex)
      .map((step) => {
        const moveNum = Math.floor(step.ply / 2) + 1;
        return step.color === "w" ? `${moveNum}. ${step.san}` : step.san;
      })
      .join(" ");
  }, [stepIndex, steps]);

  const useBoardStepPosition =
    hasUserNavigated && stepIndex > 0 && boardFen !== INITIAL_FEN;
  const studyFen = useBoardStepPosition ? boardFen : selectedLinePosition.fen;
  const studyPgn = useBoardStepPosition ? currentBoardPgn : selectedLine.pgn;
  const studyLastMove = useBoardStepPosition
    ? lastMove
    : selectedLinePosition.lastMove;
  const studyOpeningName =
    selectedLine.variationName === "Main Line"
      ? opening.name
      : `${opening.name}: ${selectedLine.variationName}`;

  // --- Popularity & Mistake Scanner State ---
  const [explorerSource, setExplorerSource] =
    useState<OpeningExplorerSource>("lichess");
  const [statsPreview, setStatsPreview] = useState<{
    fen: string;
    lastMove: { from: string; to: string } | null;
    accuracy?: MoveAccuracy;
    bestArrow?: string;
  } | null>(null);

  const {
    data: explorerData,
    status: explorerStatus,
    error: explorerError,
  } = useOpeningExplorer(
    studyFen,
    explorerSource,
    activeTab === "stats" || activeTab === "ai",
    10,
  );

  const mistakeAnalysis = useOpeningMistakeAnalysis();

  // --- Trap Identification & Trap Training State ---
  const [customDetectedTraps, setCustomDetectedTraps] = useState<
    ActiveTrapItem[]
  >([]);
  const [activeTrap, setActiveTrap] = useState<ActiveTrapItem | null>(null);
  const [trapFen, setTrapFen] = useState<string>(INITIAL_FEN);
  const [trapLastMove, setTrapLastMove] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [trapAccuracy, setTrapAccuracy] = useState<MoveAccuracy | undefined>(
    undefined,
  );
  const [trapStepIndex, setTrapStepIndex] = useState(0);
  const [trapHasWrong, setTrapHasWrong] = useState(false);
  const [trapWaitingOpp, setTrapWaitingOpp] = useState(false);
  const [trapHintLevel, setTrapHintLevel] = useState<HintLevel>("none");
  const [trapOutcome, setTrapOutcome] = useState<"idle" | "playing" | "solved">(
    "idle",
  );
  const [trapStatus, setTrapStatus] = useState(
    "Select a trap to train finding the strongest punishment.",
  );
  const [solvedTrapIds, setSolvedTrapIds] = useState<string[]>([]);

  const trapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trapChessRef = useRef<Chess | null>(null);
  const trapStepRef = useRef(0);
  const trapLastValidMoveRef = useRef<{ from: string; to: string } | null>(
    null,
  );
  const trapLastValidAccRef = useRef<MoveAccuracy | undefined>(undefined);

  const clearAutoTimer = useCallback(() => {
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  const clearTrapTimer = useCallback(() => {
    if (trapTimerRef.current) {
      clearTimeout(trapTimerRef.current);
      trapTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!showTagPicker) return;

    function handleMouseDown(event: MouseEvent) {
      if (
        tagPickerContainerRef.current &&
        !tagPickerContainerRef.current.contains(event.target as Node)
      ) {
        setShowTagPicker(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowTagPicker(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showTagPicker]);

  useEffect(() => {
    if (!showOverview) return;

    function handleMouseDown(event: MouseEvent) {
      if (
        overviewContainerRef.current &&
        !overviewContainerRef.current.contains(event.target as Node)
      ) {
        setShowOverview(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowOverview(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showOverview]);

  useEffect(() => {
    return () => {
      clearAutoTimer();
      clearTrapTimer();
    };
  }, [clearAutoTimer, clearTrapTimer]);

  // Combine curated traps with any dynamically detected mistakes from Stockfish scan,
  // prioritizing traps aligned with the currently selected variation.
  const allTraps: ActiveTrapItem[] = useMemo(() => {
    const tagKeyword = selectedLine.variationTag
      .toLowerCase()
      .replace(" variation", "")
      .replace(" defense", "")
      .trim();

    const curatedWithMatch: ActiveTrapItem[] = traps.map((t) => {
      const normalizedSetup = t.setupPgn.trim();
      const normalizedLine = selectedLine.pgn.trim();
      const pgnMatches =
        normalizedSetup.startsWith(normalizedLine) ||
        normalizedLine.startsWith(normalizedSetup);
      const nameMatches =
        selectedLine.variationTag !== "Main Line" &&
        tagKeyword.length >= 4 &&
        t.title.toLowerCase().includes(tagKeyword);

      return {
        ...t,
        matchesVariation: pgnMatches || nameMatches,
      };
    });

    curatedWithMatch.sort(
      (a, b) =>
        Number(Boolean(b.matchesVariation)) -
        Number(Boolean(a.matchesVariation)),
    );

    const merged: ActiveTrapItem[] = [...curatedWithMatch];
    const existingIds = new Set(merged.map((t) => t.id));

    if (mistakeAnalysis.scannedFen === studyFen) {
      for (const m of mistakeAnalysis.results) {
        if (m.evalLoss >= 1.0 && m.punishmentUci.length > 0) {
          const dynamicId = `detected-${m.uci}`;
          if (!existingIds.has(dynamicId)) {
            existingIds.add(dynamicId);
            merged.unshift({
              id: dynamicId,
              openingSlug: opening.slug,
              title: `Punish Popular Mistake: ${m.san}`,
              motifs: ["Stockfish Detected", `-${m.evalLoss.toFixed(1)} eval`],
              difficulty: m.evalLoss >= 2.5 ? "Beginner" : "Intermediate",
              setupPgn: studyPgn,
              opponentMistakeSan: m.san,
              punishmentUci: m.punishmentUci,
              punishmentSan: m.punishmentSan,
              explanation: `After ${m.san} (${m.classification}, losing ${m.evalLoss.toFixed(2)} pawns), the strongest Stockfish continuation is ${m.punishmentSan.join(" ")}.`,
              customStartFen: m.afterFen,
              customLastMove: {
                from: m.uci.slice(0, 2),
                to: m.uci.slice(2, 4),
              },
              matchesVariation: true,
            });
          }
        }
      }
    }

    for (const custom of customDetectedTraps) {
      if (!existingIds.has(custom.id)) {
        existingIds.add(custom.id);
        merged.unshift({ ...custom, matchesVariation: true });
      }
    }

    return merged;
  }, [
    customDetectedTraps,
    mistakeAnalysis.results,
    mistakeAnalysis.scannedFen,
    opening.slug,
    selectedLine.pgn,
    selectedLine.variationTag,
    studyFen,
    studyPgn,
    traps,
  ]);

  // --- Lines Trainer Handlers ---
  const startSession = useCallback(
    (
      line: OpeningLineSummary,
      nextMode: TrainerMode,
      nextSide: "white" | "black",
    ) => {
      clearAutoTimer();
      clearTrapTimer();

      const nextSteps = parseLineSteps(line.pgn);
      const targetColor = sideCode(nextSide);

      setSelectedLine(line);
      setMode(nextMode);
      setSteps(nextSteps);
      setHasWrongMove(false);
      setHintLevel("none");
      setHasUserNavigated(false);
      setStatsPreview(null);
      setActiveTrap(null);
      setTrapOutcome("idle");
      hadMistakeRef.current = false;
      setExpandedTags((previous) =>
        previous[line.variationTag]
          ? previous
          : { ...previous, [line.variationTag]: true },
      );

      if (nextSteps.length === 0) {
        validStepRef.current = 0;
        validFenRef.current = INITIAL_FEN;
        validLastMoveRef.current = null;
        setStepIndex(0);
        setMaxReachedStep(0);
        setBoardFen(INITIAL_FEN);
        setLastMove(null);
        setIsAutoPlaying(false);
        setIsComplete(true);
        setLineStatus("Line has no moves.");
        return;
      }

      validStepRef.current = 0;
      validFenRef.current = INITIAL_FEN;
      validLastMoveRef.current = null;

      setStepIndex(0);
      setMaxReachedStep(0);
      setBoardFen(INITIAL_FEN);
      setLastMove(null);
      setIsComplete(false);

      if (nextSteps[0].color !== targetColor) {
        setIsAutoPlaying(true);
        setLineStatus("Opponent is opening...");

        autoTimerRef.current = setTimeout(() => {
          const firstOpp = nextSteps[0];
          const oppPlayed = { from: firstOpp.from, to: firstOpp.to };
          const nextIdx = 1;
          const finished = nextIdx >= nextSteps.length;

          validStepRef.current = nextIdx;
          validFenRef.current = firstOpp.fenAfter;
          validLastMoveRef.current = oppPlayed;

          setStepIndex(nextIdx);
          setMaxReachedStep(nextIdx);
          setBoardFen(firstOpp.fenAfter);
          setLastMove(oppPlayed);
          setIsAutoPlaying(false);
          setIsComplete(finished);

          if (finished) {
            setLineStatus(
              "Opening position reached. Switch to White to play this 1-move line.",
            );
          } else if (nextMode === "learn") {
            const nextMove = nextSteps[nextIdx];
            setLineStatus(
              `Play ${formatMoveLabel(nextMove)} (${nextMove.from} → ${nextMove.to})`,
            );
          } else {
            setLineStatus(
              "Your move. Play the theory continuation from memory.",
            );
          }

          autoTimerRef.current = null;
        }, 350);

        return;
      }

      setIsAutoPlaying(false);
      if (nextMode === "learn") {
        const firstMove = nextSteps[0];
        setLineStatus(
          `Play ${formatMoveLabel(firstMove)} (${firstMove.from} → ${firstMove.to})`,
        );
      } else {
        setLineStatus("Your move. Play the theory line from memory.");
      }
    },
    [clearAutoTimer, clearTrapTimer],
  );

  const handleSelectLine = useCallback(
    (line: OpeningLineSummary) => {
      startSession(line, "learn", userSide);
      showStudyBoard();
    },
    [startSession, userSide, showStudyBoard],
  );

  const handleModeChange = useCallback(
    (nextMode: TrainerMode) => {
      if (nextMode === "random-test") {
        const minPlies = userSide === "white" ? 1 : 2;
        const eligible = opening.lines.filter(
          (line) => line.plyCount >= minPlies,
        );
        const withoutCurrent = eligible.filter(
          (line) => line.id !== selectedLine.id,
        );
        const pool = withoutCurrent.length > 0 ? withoutCurrent : eligible;
        const picked =
          pool[Math.floor(Math.random() * pool.length)] ?? selectedLine;

        startSession(picked, "random-test", userSide);
        return;
      }

      startSession(selectedLine, nextMode, userSide);
    },
    [opening.lines, selectedLine, startSession, userSide],
  );

  const handleSideChange = useCallback(
    (nextSide: "white" | "black") => {
      setUserSide(nextSide);
      startSession(selectedLine, mode, nextSide);
    },
    [mode, selectedLine, startSession],
  );

  const goToStep = useCallback(
    (targetIndex: number) => {
      clearAutoTimer();
      setIsAutoPlaying(false);

      const clamped = Math.max(0, Math.min(steps.length, targetIndex));
      const targetFen =
        clamped === 0 ? INITIAL_FEN : steps[clamped - 1].fenAfter;
      const targetLastMove =
        clamped === 0
          ? null
          : {
              from: steps[clamped - 1].from,
              to: steps[clamped - 1].to,
            };

      validStepRef.current = clamped;
      validFenRef.current = targetFen;
      validLastMoveRef.current = targetLastMove;

      setStepIndex(clamped);
      setBoardFen(targetFen);
      setLastMove(targetLastMove);
      setHasWrongMove(false);
      setHintLevel("none");
      setHasUserNavigated(true);
      setStatsPreview(null);

      const finished = clamped >= steps.length;
      setIsComplete(finished);

      if (finished) {
        setLineStatus(
          mode === "learn"
            ? "Line learned! Start Test mode or step back (<)."
            : "Line complete! Reset or step back (<) to review.",
        );
        return;
      }

      const nextStep = steps[clamped];
      const userColorCode = sideCode(userSide);
      if (nextStep.color !== userColorCode) {
        setLineStatus(
          `Opponent plays ${formatMoveLabel(nextStep)} next (click > to step forward).`,
        );
      } else if (mode === "learn") {
        setLineStatus(
          `Play ${formatMoveLabel(nextStep)} (${nextStep.from} → ${nextStep.to})`,
        );
      } else {
        setLineStatus("Your move. Play the theory line from memory.");
      }
    },
    [clearAutoTimer, mode, steps, userSide],
  );

  const handleStepBack = useCallback(() => {
    if (isAutoPlaying) return;
    if (hasWrongMove) {
      goToStep(validStepRef.current);
      return;
    }
    if (stepIndex > 0) {
      goToStep(stepIndex - 1);
    }
  }, [goToStep, hasWrongMove, isAutoPlaying, stepIndex]);

  const handleStepForward = useCallback(() => {
    const maxAllowed = mode === "learn" ? steps.length : maxReachedStep;
    if (isAutoPlaying || hasWrongMove || stepIndex >= maxAllowed) return;
    goToStep(stepIndex + 1);
  }, [
    goToStep,
    hasWrongMove,
    isAutoPlaying,
    maxReachedStep,
    mode,
    stepIndex,
    steps.length,
  ]);

  const handleReset = useCallback(() => {
    if (isAutoPlaying) return;
    startSession(selectedLine, mode, userSide);
  }, [isAutoPlaying, mode, selectedLine, startSession, userSide]);

  const handleRetry = useCallback(() => {
    if (isAutoPlaying) return;

    if (hasWrongMove) {
      setBoardFen(validFenRef.current);
      setStepIndex(validStepRef.current);
      setLastMove(validLastMoveRef.current);
      setHasWrongMove(false);
      setHintLevel("none");

      const expected = steps[validStepRef.current];
      if (mode === "learn" && expected) {
        setLineStatus(
          `Play ${formatMoveLabel(expected)} (${expected.from} → ${expected.to})`,
        );
      } else {
        setLineStatus("Try again. Play the correct theory move.");
      }
      return;
    }

    startSession(selectedLine, mode, userSide);
  }, [
    hasWrongMove,
    isAutoPlaying,
    mode,
    selectedLine,
    startSession,
    steps,
    userSide,
  ]);

  const handleHint = useCallback(() => {
    if (isAutoPlaying || isComplete || mode === "learn") return;

    if (hasWrongMove) {
      setBoardFen(validFenRef.current);
      setLastMove(validLastMoveRef.current);
      setHasWrongMove(false);
    }

    hadMistakeRef.current = true;
    setHintLevel("piece");
    setLineStatus("Hint: Move the highlighted piece.");
  }, [hasWrongMove, isAutoPlaying, isComplete, mode]);

  const handleRevealMove = useCallback(() => {
    if (isAutoPlaying || isComplete || hintLevel !== "piece") return;

    const expected = steps[validStepRef.current];
    setHintLevel("move");
    setLineStatus(
      expected
        ? `Move revealed: Play ${formatMoveLabel(expected)}.`
        : "Move revealed. Play it on the board.",
    );
  }, [hintLevel, isAutoPlaying, isComplete, steps]);

  const markLineMastered = useCallback((lineId: string) => {
    setMasteredLineIds((previous) =>
      previous.includes(lineId) ? previous : [...previous, lineId],
    );
  }, []);

  const handleLinePieceDrop = useCallback(
    (from: string, to: string, promotion: PromotionPiece = "q"): boolean => {
      if (isAutoPlaying || hasWrongMove || isComplete) {
        return false;
      }

      const expected = steps[stepIndex];
      const targetColor = sideCode(userSide);

      if (!expected || expected.color !== targetColor) {
        return false;
      }

      const playedUci = expected.promotion
        ? `${from}${to}${promotion}`
        : `${from}${to}`;
      const isCorrect = playedUci === expected.uci;

      if (!isCorrect) {
        const tempChess = new Chess(validFenRef.current);
        try {
          tempChess.move({ from, to, promotion });
        } catch {
          return false;
        }

        hadMistakeRef.current = true;
        setBoardFen(tempChess.fen());
        setLastMove({ from, to });
        setHasWrongMove(true);
        setHintLevel("none");
        setLineStatus(
          mode === "learn"
            ? `Wrong move — play ${formatMoveLabel(expected)}. Click Retry or <.`
            : "Wrong move! Click Retry or < to try again.",
        );
        return true;
      }

      const nextIndex = stepIndex + 1;
      const playerPlayed = { from, to };

      validStepRef.current = nextIndex;
      validFenRef.current = expected.fenAfter;
      validLastMoveRef.current = playerPlayed;

      setHasUserNavigated(true);
      setStatsPreview(null);
      setBoardFen(expected.fenAfter);
      setLastMove(playerPlayed);
      setStepIndex(nextIndex);
      setMaxReachedStep((prev) => Math.max(prev, nextIndex));
      setHintLevel("none");

      if (nextIndex >= steps.length) {
        setIsComplete(true);

        if (mode === "learn") {
          setLineStatus(
            "Line learned! Start Test mode to play it from memory.",
          );
        } else {
          markLineMastered(selectedLine.id);
          if (mode === "random-test") {
            setRandomStats((prev) => ({
              tested: prev.tested + 1,
              clean: prev.clean + (hadMistakeRef.current ? 0 : 1),
              streak: hadMistakeRef.current ? 0 : prev.streak + 1,
            }));
          }
          setLineStatus(
            mode === "random-test"
              ? "Line mastered! Try another randomized line."
              : "Line mastered!",
          );
        }

        return true;
      }

      const opponentStep = steps[nextIndex];
      if (opponentStep && opponentStep.color !== targetColor) {
        setIsAutoPlaying(true);
        setLineStatus("Opponent is responding...");

        autoTimerRef.current = setTimeout(() => {
          const afterOppIndex = nextIndex + 1;
          const oppPlayed = { from: opponentStep.from, to: opponentStep.to };
          const finished = afterOppIndex >= steps.length;

          validStepRef.current = afterOppIndex;
          validFenRef.current = opponentStep.fenAfter;
          validLastMoveRef.current = oppPlayed;

          setBoardFen(opponentStep.fenAfter);
          setLastMove(oppPlayed);
          setStepIndex(afterOppIndex);
          setMaxReachedStep((prev) => Math.max(prev, afterOppIndex));
          setIsAutoPlaying(false);

          if (finished) {
            setIsComplete(true);
            if (mode === "learn") {
              setLineStatus(
                "Line learned! Start Test mode to play it from memory.",
              );
            } else {
              markLineMastered(selectedLine.id);
              if (mode === "random-test") {
                setRandomStats((prev) => ({
                  tested: prev.tested + 1,
                  clean: prev.clean + (hadMistakeRef.current ? 0 : 1),
                  streak: hadMistakeRef.current ? 0 : prev.streak + 1,
                }));
              }
              setLineStatus(
                mode === "random-test"
                  ? "Line mastered! Try another randomized line."
                  : "Line mastered!",
              );
            }
          } else {
            const nextUserStep = steps[afterOppIndex];
            if (mode === "learn" && nextUserStep) {
              setLineStatus(
                `Play ${formatMoveLabel(nextUserStep)} (${nextUserStep.from} → ${nextUserStep.to})`,
              );
            } else {
              setLineStatus("Your move.");
            }
          }

          autoTimerRef.current = null;
        }, 450);
      }

      return true;
    },
    [
      hasWrongMove,
      isAutoPlaying,
      isComplete,
      markLineMastered,
      mode,
      selectedLine.id,
      stepIndex,
      steps,
      userSide,
    ],
  );

  // --- Best Against Practice Handler ---
  const handlePracticeRecommendation = useCallback(
    (rec: BestAgainstRecommendation) => {
      const counterSide: "white" | "black" =
        opening.primarySide === "white" ? "black" : "white";
      const customLine: OpeningLineSummary = {
        id: `rec-${rec.id}`,
        eco: opening.ecoRange,
        name: rec.recommendedName,
        variationName: rec.recommendedName,
        variationTag: "Best Against Weapon",
        subVariationName: rec.recommendedName,
        pgn: rec.pgn,
        plyCount: parseLineSteps(rec.pgn).length,
      };

      setUserSide(counterSide);
      setActiveTab("lines");
      startSession(customLine, "learn", counterSide);
    },
    [opening.ecoRange, opening.primarySide, startSession],
  );

  // --- Stats Preview Handler ---
  const handlePreviewExplorerMove = useCallback(
    (uci: string, accuracy?: MoveAccuracy, bestArrow?: string) => {
      const chess = new Chess(studyFen);
      try {
        chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          ...(uci[4] ? { promotion: uci[4].toLowerCase() } : {}),
        });
      } catch {
        return;
      }

      setStatsPreview({
        fen: chess.fen(),
        lastMove: { from: uci.slice(0, 2), to: uci.slice(2, 4) },
        accuracy,
        bestArrow,
      });
      showStudyBoard();
    },
    [studyFen, showStudyBoard],
  );

  // --- Trap Training Handlers ---
  const startTrapExercise = useCallback(
    (trap: ActiveTrapItem) => {
      clearTrapTimer();

      let startFen: string;
      let mistakeMove: { from: string; to: string } | null = null;

      if (trap.customStartFen) {
        startFen = trap.customStartFen;
        mistakeMove = trap.customLastMove ?? null;
      } else {
        const parsed = getFenFromPgn(trap.setupPgn);
        startFen = parsed.fen;
        mistakeMove = parsed.lastMove;
      }

      const chess = new Chess(startFen);
      trapChessRef.current = chess;
      trapStepRef.current = 0;
      trapLastValidMoveRef.current = mistakeMove;
      trapLastValidAccRef.current = mistakeMove ? "Blunder" : undefined;

      setActiveTrap(trap);
      setTrapFen(startFen);
      setTrapLastMove(mistakeMove);
      setTrapAccuracy(mistakeMove ? "Blunder" : undefined);
      setTrapStepIndex(0);
      setTrapHasWrong(false);
      setTrapWaitingOpp(false);
      setTrapHintLevel("none");
      setTrapOutcome("playing");
      setTrapStatus(
        `Opponent played ${trap.opponentMistakeSan}. Find the strongest punishment!`,
      );
      setActiveTab("traps");
    },
    [clearTrapTimer],
  );

  const handleTrainDetectedTrap = useCallback(
    (move: AnalyzedPopularMove) => {
      const trap: ActiveTrapItem = {
        id: `detected-${move.uci}`,
        openingSlug: opening.slug,
        title: `Punish Mistake: ${move.san}`,
        motifs: ["Stockfish Detected", `-${move.evalLoss.toFixed(2)} eval`],
        difficulty: move.evalLoss >= 2.5 ? "Beginner" : "Intermediate",
        setupPgn: studyPgn,
        opponentMistakeSan: move.san,
        punishmentUci: move.punishmentUci,
        punishmentSan: move.punishmentSan,
        explanation: `After ${move.san} (${move.classification}), Stockfish punishes it with ${move.punishmentSan.join(" ")}.`,
        customStartFen: move.afterFen,
        customLastMove: {
          from: move.uci.slice(0, 2),
          to: move.uci.slice(2, 4),
        },
        matchesVariation: true,
      };

      setCustomDetectedTraps((prev) =>
        prev.some((t) => t.id === trap.id) ? prev : [...prev, trap],
      );
      startTrapExercise(trap);
      showStudyBoard();
    },
    [opening.slug, startTrapExercise, studyPgn, showStudyBoard],
  );

  const handleRetryTrap = useCallback(() => {
    if (!activeTrap || !trapChessRef.current || trapWaitingOpp) return;

    if (trapHasWrong) {
      setTrapFen(trapChessRef.current.fen());
      setTrapLastMove(trapLastValidMoveRef.current);
      setTrapAccuracy(trapLastValidAccRef.current);
      setTrapHasWrong(false);
      setTrapHintLevel("none");
      setTrapStatus("Try again. Find the strongest punishment!");
      return;
    }

    startTrapExercise(activeTrap);
  }, [activeTrap, startTrapExercise, trapHasWrong, trapWaitingOpp]);

  const handleHintTrap = useCallback(() => {
    if (
      !activeTrap ||
      !trapChessRef.current ||
      trapOutcome !== "playing" ||
      trapWaitingOpp
    ) {
      return;
    }

    if (trapHasWrong) {
      setTrapFen(trapChessRef.current.fen());
      setTrapLastMove(trapLastValidMoveRef.current);
      setTrapAccuracy(trapLastValidAccRef.current);
      setTrapHasWrong(false);
    }

    setTrapHintLevel("piece");
    setTrapStatus("Hint: Move the highlighted piece.");
  }, [activeTrap, trapHasWrong, trapOutcome, trapWaitingOpp]);

  const handleRevealTrapMove = useCallback(() => {
    if (
      !activeTrap ||
      trapOutcome !== "playing" ||
      trapWaitingOpp ||
      trapHintLevel !== "piece"
    ) {
      return;
    }

    setTrapHintLevel("move");
    setTrapStatus("Move revealed. Play the punishment on the board.");
  }, [activeTrap, trapHintLevel, trapOutcome, trapWaitingOpp]);

  const handleTrapPieceDrop = useCallback(
    (from: string, to: string, promotion: PromotionPiece = "q"): boolean => {
      if (
        !activeTrap ||
        !trapChessRef.current ||
        trapOutcome !== "playing" ||
        trapHasWrong ||
        trapWaitingOpp
      ) {
        return false;
      }

      const expectedUci = activeTrap.punishmentUci[trapStepRef.current];
      if (!expectedUci) return false;

      const chess = trapChessRef.current;
      const playedUci =
        expectedUci.length === 5 ? `${from}${to}${promotion}` : `${from}${to}`;

      if (playedUci !== expectedUci) {
        const tempChess = new Chess(chess.fen());
        try {
          tempChess.move({ from, to, promotion });
        } catch {
          return false;
        }

        setTrapFen(tempChess.fen());
        setTrapLastMove({ from, to });
        setTrapAccuracy("Blunder");
        setTrapHasWrong(true);
        setTrapHintLevel("none");
        setTrapStatus(
          "Not the strongest punishment. Click Retry to try again.",
        );
        return true;
      }

      try {
        chess.move({
          from,
          to,
          ...(expectedUci[4]
            ? { promotion: expectedUci[4] as PromotionPiece }
            : {}),
        });
      } catch {
        return false;
      }

      const playerPlayed = { from, to };
      const nextStep = trapStepRef.current + 1;
      const isFinal = nextStep >= activeTrap.punishmentUci.length;
      const acc: MoveAccuracy = isFinal ? "Brilliant" : "Best";

      trapLastValidMoveRef.current = playerPlayed;
      trapLastValidAccRef.current = acc;
      trapStepRef.current = nextStep;

      setTrapFen(chess.fen());
      setTrapLastMove(playerPlayed);
      setTrapAccuracy(acc);
      setTrapStepIndex(nextStep);
      setTrapHintLevel("none");

      if (isFinal) {
        setTrapOutcome("solved");
        setTrapStatus("Trap solved! Tactical punishment executed.");
        setSolvedTrapIds((prev) =>
          prev.includes(activeTrap.id) ? prev : [...prev, activeTrap.id],
        );
        return true;
      }

      const oppMove = activeTrap.punishmentUci[nextStep];
      setTrapWaitingOpp(true);
      setTrapStatus("Correct! Opponent is responding...");

      trapTimerRef.current = setTimeout(() => {
        try {
          const oppFrom = oppMove.slice(0, 2);
          const oppTo = oppMove.slice(2, 4);
          chess.move({
            from: oppFrom,
            to: oppTo,
            ...(oppMove[4] ? { promotion: oppMove[4] as PromotionPiece } : {}),
          });

          const oppPlayed = { from: oppFrom, to: oppTo };
          const afterOpp = nextStep + 1;
          const finishedAfterOpp = afterOpp >= activeTrap.punishmentUci.length;

          trapLastValidMoveRef.current = oppPlayed;
          trapLastValidAccRef.current = "Best";
          trapStepRef.current = afterOpp;

          setTrapFen(chess.fen());
          setTrapLastMove(oppPlayed);
          setTrapAccuracy("Best");
          setTrapStepIndex(afterOpp);

          if (finishedAfterOpp) {
            setTrapOutcome("solved");
            setTrapStatus("Trap solved! Tactical punishment executed.");
            setSolvedTrapIds((prev) =>
              prev.includes(activeTrap.id) ? prev : [...prev, activeTrap.id],
            );
          } else {
            setTrapStatus("Find the follow-up move!");
          }
        } catch {
          setTrapStatus("Unable to continue trap sequence.");
        } finally {
          setTrapWaitingOpp(false);
          trapTimerRef.current = null;
        }
      }, 500);

      return true;
    },
    [activeTrap, trapHasWrong, trapOutcome, trapWaitingOpp],
  );

  // --- Variation Tag Grouping ---
  const allTagCounts = useMemo(() => {
    const counts = new Map<string, number>();

    for (const line of opening.lines) {
      counts.set(line.variationTag, (counts.get(line.variationTag) ?? 0) + 1);
    }

    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => {
        if (a.tag === "Main Line") return -1;
        if (b.tag === "Main Line") return 1;
        if (b.count !== a.count) return b.count - a.count;
        return a.tag.localeCompare(b.tag);
      });
  }, [opening.lines]);

  const filteredLines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return opening.lines.filter((line) => {
      if (selectedTag !== "all" && line.variationTag !== selectedTag) {
        return false;
      }
      if (plyFilter === "short" && line.plyCount > 6) return false;
      if (plyFilter === "deep" && line.plyCount <= 6) return false;

      if (!q) return true;

      return (
        line.variationName.toLowerCase().includes(q) ||
        line.variationTag.toLowerCase().includes(q) ||
        line.eco.toLowerCase().includes(q) ||
        line.pgn.toLowerCase().includes(q)
      );
    });
  }, [opening.lines, plyFilter, searchQuery, selectedTag]);

  const groupedLines = useMemo(() => {
    const groups = new Map<
      string,
      { tag: string; lines: OpeningLineSummary[]; masteredCount: number }
    >();

    for (const line of filteredLines) {
      let group = groups.get(line.variationTag);
      if (!group) {
        group = { tag: line.variationTag, lines: [], masteredCount: 0 };
        groups.set(line.variationTag, group);
      }
      group.lines.push(line);
      if (masteredLineIds.includes(line.id)) {
        group.masteredCount += 1;
      }
    }

    return Array.from(groups.values()).sort((a, b) => {
      if (a.tag === "Main Line") return -1;
      if (b.tag === "Main Line") return 1;
      if (b.lines.length !== a.lines.length) {
        return b.lines.length - a.lines.length;
      }
      return a.tag.localeCompare(b.tag);
    });
  }, [filteredLines, masteredLineIds]);

  const toggleTagGroup = useCallback((tag: string) => {
    setExpandedTags((previous) => ({
      ...previous,
      [tag]: !previous[tag],
    }));
  }, []);

  const currentStep = steps[stepIndex];
  const isUserTurn =
    !isComplete &&
    !isAutoPlaying &&
    !hasWrongMove &&
    Boolean(currentStep) &&
    currentStep?.color === sideCode(userSide);

  const lineHintSquares = useMemo(() => {
    if (!currentStep || isComplete || isAutoPlaying || hasWrongMove) {
      return null;
    }

    if (mode === "learn" || hintLevel === "move") {
      return { from: currentStep.from, to: currentStep.to };
    }

    if (hintLevel === "piece") {
      return { from: currentStep.from };
    }

    return null;
  }, [currentStep, hasWrongMove, hintLevel, isAutoPlaying, isComplete, mode]);

  const lineArrow =
    !isComplete &&
    !isAutoPlaying &&
    !hasWrongMove &&
    currentStep &&
    (mode === "learn" || hintLevel === "move")
      ? currentStep.uci
      : undefined;

  // Trap board computed props
  const trapExpectedUci = activeTrap?.punishmentUci[trapStepIndex];
  const trapHintSquares =
    activeTrap &&
    trapOutcome === "playing" &&
    trapExpectedUci &&
    trapHintLevel !== "none"
      ? {
          from: trapExpectedUci.slice(0, 2),
          ...(trapHintLevel === "move"
            ? { to: trapExpectedUci.slice(2, 4) }
            : {}),
        }
      : null;
  const trapArrow =
    activeTrap &&
    trapOutcome === "playing" &&
    trapExpectedUci &&
    trapHintLevel === "move"
      ? trapExpectedUci
      : undefined;
  const trapOrientation: "white" | "black" = activeTrap
    ? trapFen.split(" ")[1] === "b" && trapStepIndex === 0
      ? "black"
      : (
            activeTrap.customStartFen ?? getFenFromPgn(activeTrap.setupPgn).fen
          ).split(" ")[1] === "b"
        ? "black"
        : "white"
    : userSide;

  // Choose active board display based on tab
  const isTrapBoardActive = activeTab === "traps" && Boolean(activeTrap);
  const isTrapPreviewActive = activeTab === "traps" && !activeTrap;
  const isStatsBoardActive = activeTab === "stats";
  const isAiBoardActive = activeTab === "ai";

  const activeBoardFen = isTrapBoardActive
    ? trapFen
    : isStatsBoardActive
      ? (statsPreview?.fen ?? studyFen)
      : isAiBoardActive || isTrapPreviewActive
        ? studyFen
        : boardFen;

  const activeBoardTurn: "w" | "b" =
    activeBoardFen.split(" ")[1] === "b" ? "b" : "w";
  const captureHistory = useMemo(() => {
    if (activeBoardFen === INITIAL_FEN) return [];
    const index = steps.findIndex(step => step.fenAfter === activeBoardFen);
    return index >= 0 ? steps.slice(0, index + 1) : undefined;
  }, [activeBoardFen, steps]);
  const engineState = useChessEngine({
    fen: activeBoardFen,
    turn: activeBoardTurn,
  });

  // Classify the last valid played move along the opening line via Stockfish + Masters Book check.
  const lastLineStep =
    !hasWrongMove && stepIndex > 0 ? steps[stepIndex - 1] : null;
  const beforeLastLineFen =
    !hasWrongMove && stepIndex > 0
      ? stepIndex >= 2
        ? steps[stepIndex - 2].fenAfter
        : INITIAL_FEN
      : null;

  const classificationEngine = useChessEngine({
    fen: beforeLastLineFen ?? activeBoardFen,
    turn: lastLineStep?.color ?? activeBoardTurn,
  });

  const classificationMoves = useMemo(
    () =>
      classificationEngine.topMoves.map((move) => ({
        uci: move.move,
        score: move.evaluation * 100,
        mate: move.mate ?? null,
        pv: move.pv.split(" "),
      })),
    [classificationEngine.topMoves],
  );

  const classifiedLineMove = useMoveClassification({
    fen: beforeLastLineFen ?? activeBoardFen,
    playedMove: lastLineStep?.uci ?? "",
    color: lastLineStep?.color ?? activeBoardTurn,
    moves: classificationMoves,
    beforeEvaluation: classificationEngine.positionEvaluation * 100,
    beforeMate: classificationEngine.possibleMate
      ? Number(classificationEngine.possibleMate)
      : null,
    afterEvaluation: engineState.positionEvaluation * 100,
    afterMate: engineState.possibleMate
      ? Number(engineState.possibleMate)
      : null,
    scorePerspective: "white",
  });

  const genuineLineAccuracy: MoveAccuracy | undefined = hasWrongMove
    ? "Wrong"
    : lastLineStep && classifiedLineMove
      ? ACCURACY_LABELS[classifiedLineMove]
      : undefined;

  const canStepBack = !isAutoPlaying && (hasWrongMove || stepIndex > 0);
  const maxAllowedForward = mode === "learn" ? steps.length : maxReachedStep;
  const canStepForward =
    !isAutoPlaying && !hasWrongMove && stepIndex < maxAllowedForward;
  const canReset =
    !isAutoPlaying && (hasWrongMove || stepIndex > 0 || isComplete);

  const activeBoardProps = isTrapBoardActive
    ? {
        key: `trap-${activeTrap?.id}`,
        position: activeBoardFen,
        bestMove: trapArrow,
        moveAccuracy: trapAccuracy,
        lastMove: trapLastMove,
        hintSquares: trapHintSquares,
        boardOrientation: trapOrientation,
        isDraggable:
          trapOutcome === "playing" && !trapHasWrong && !trapWaitingOpp,
        onPieceDrop: handleTrapPieceDrop,
        showAccuracy: Boolean(trapAccuracy),
      }
    : isStatsBoardActive
      ? {
          key: `stats-${opening.slug}-${selectedLine.id}`,
          position: activeBoardFen,
          bestMove:
            statsPreview?.bestArrow ??
            (mistakeAnalysis.scannedFen === studyFen
              ? (mistakeAnalysis.baseBestMoveUci ?? undefined)
              : undefined),
          moveAccuracy: statsPreview?.accuracy,
          lastMove: statsPreview?.lastMove ?? studyLastMove,
          hintSquares: null,
          boardOrientation: userSide,
          isDraggable: false,
          onPieceDrop: undefined,
          showAccuracy: Boolean(statsPreview?.accuracy),
        }
      : isAiBoardActive || isTrapPreviewActive
        ? {
            key: `${activeTab}-${opening.slug}-${selectedLine.id}`,
            position: activeBoardFen,
            bestMove: undefined,
            moveAccuracy: undefined,
            lastMove: studyLastMove,
            hintSquares: null,
            boardOrientation: userSide,
            isDraggable: false,
            onPieceDrop: undefined,
            showAccuracy: false,
          }
        : {
            key: `${selectedLine.id}-${mode}-${userSide}`,
            position: activeBoardFen,
            bestMove: lineArrow,
            moveAccuracy: genuineLineAccuracy,
            lastMove,
            hintSquares: lineHintSquares,
            boardOrientation: userSide,
            isDraggable: isUserTurn,
            onPieceDrop: handleLinePieceDrop,
            showAccuracy: Boolean(genuineLineAccuracy),
          };

  const tabs: {
    id: TrainerTab;
    label: string;
    icon: typeof BookOpen;
  }[] = [
    { id: "lines", label: "Lines", icon: BookOpen },
    { id: "best-against", label: "Best Against", icon: ShieldAlert },
    { id: "stats", label: "Stats & Mistakes", icon: BarChart3 },
    { id: "traps", label: "Traps", icon: Swords },
    { id: "ai", label: "Weaknesses & AI", icon: Brain },
  ];

  return (
    <div className={styles.trainer} data-open={panelOpen}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 xl:min-h-0 xl:flex-1">
        {/* Compact Single-Row Header Bar + Expandable Overview & Traits Popover */}
        <div ref={overviewContainerRef} className="relative shrink-0">
          <header className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border bg-surface px-3.5 py-2.5 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Link
                href="/openings" aria-label="Openings"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold text-muted transition-colors hover:border-gold/40 hover:text-gold"
              >
                <ArrowLeft size={13} />
                <span>Openings</span>
              </Link>

              <span
                className="h-4 w-px shrink-0 bg-border"
                aria-hidden="true"
              />

              <h1 className="min-w-0 wrap-break-word text-lg font-semibold leading-tight sm:text-xl">
                {opening.name}
                {mobile && <small>{isTrapBoardActive ? activeTrap?.title : selectedLine.variationName}</small>}
              </h1>

              <span className="hidden shrink-0 rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] font-semibold text-muted sm:inline-flex">
                {opening.ecoRange}
              </span>

              <span className="hidden shrink-0 rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-gold tabular-nums md:inline-flex">
                {opening.lineCount} Lines
              </span>

              <span className="hidden shrink-0 rounded-full border border-purple/30 bg-purple/10 px-2.5 py-0.5 text-xs font-medium text-purple xl:inline-flex">
                {masteredLineIds.length} Mastered
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowOverview((prev) => !prev)}
              aria-label="Overview and traits"
              aria-expanded={showOverview}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                showOverview
                  ? "border-gold/50 bg-gold/15 text-gold"
                  : "border-border bg-background text-cream hover:border-purple/40 hover:text-foreground"
              }`}
            >
              <Info size={14} />
              <span>Overview &amp; Traits</span>
              <ChevronDown
                size={14}
                className={`transition-transform ${showOverview ? "rotate-180" : ""}`}
              />
            </button>
          </header>

          <div
            role="progressbar"
            aria-label="Opening lines mastered"
            aria-valuemin={0}
            aria-valuemax={opening.lineCount || 1}
            aria-valuenow={Math.min(masteredLineIds.length, opening.lineCount)}
            className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-elevated"
          >
            <div
              className="h-full rounded-full bg-linear-to-r from-purple to-gold"
              style={{
                width:
                  Math.min(
                    100,
                    (100 * masteredLineIds.length) / (opening.lineCount || 1),
                  ) + "%",
              }}
            />
          </div>
          {showOverview && (
            <div
              role="dialog"
              aria-label={`${opening.name} overview and traits`}
              className="absolute top-full right-0 z-40 mt-2 max-h-[64dvh] w-full overflow-y-auto max-w-2xl rounded-2xl border border-border bg-surface p-5 shadow-2xl shadow-black/50"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-border bg-background px-2.5 py-0.5 font-mono text-xs font-semibold text-muted">
                      {opening.ecoRange}
                    </span>
                    <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-gold tabular-nums">
                      {opening.lineCount} Named Lines
                    </span>
                    <span className="rounded-full border border-purple/30 bg-purple/10 px-2.5 py-0.5 text-xs font-medium text-purple">
                      {masteredLineIds.length} Mastered
                    </span>
                    <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-cream">
                      {opening.firstMoves}
                    </span>
                  </div>

                  <h2 className="mt-2.5 text-lg font-bold text-foreground">
                    {opening.name}
                  </h2>

                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {opening.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOverview(false)}
                  aria-label="Close opening overview"
                  className="shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1.5 text-muted transition-colors hover:border-gold/40 hover:text-foreground"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="mt-4 border-t border-border/80 pt-4">
                <OpeningTraitBars traits={opening.traits} compact />
              </div>
            </div>
          )}
        </div>

        {/* Main Workspace Grid */}
        <div className={styles.workspace}>
          {/* Left: Interactive Chessboard */}
          <div className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-3.5 sm:p-4 xl:h-full xl:min-h-0 xl:justify-between xl:overflow-y-auto">
            {/* Compact Board Context Toolbar + Mode & Side Controls */}
            <div className={`${styles.toolbar} flex shrink-0 flex-wrap items-center justify-between gap-2 pb-2.5`}>
              <div className="min-w-0 flex-1">
                {isTrapBoardActive && activeTrap ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-gold/35 bg-gold/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold">
                      Trap Exercise
                    </span>
                    <span className="rounded border border-red-400/30 bg-red-400/10 px-2 py-0.5 font-mono text-[10px] text-red-300">
                      {activeTrap.opponentMistakeSan}
                    </span>
                    <h2 className="truncate text-sm font-bold text-foreground sm:text-base">
                      {activeTrap.title}
                    </h2>
                  </div>
                ) : isStatsBoardActive ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-purple/35 bg-purple/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-purple">
                      Explorer Preview
                    </span>
                    <h2 className="truncate text-sm font-bold text-foreground sm:text-base">
                      {studyOpeningName} ({studyPgn})
                    </h2>
                    {statsPreview && (
                      <button
                        type="button"
                        onClick={() => setStatsPreview(null)}
                        className="cursor-pointer text-[11px] font-semibold text-gold hover:underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                ) : isAiBoardActive ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold">
                      Stockfish &amp; AI Position
                    </span>
                    <h2 className="truncate text-sm font-bold text-foreground sm:text-base">
                      {studyOpeningName} ({studyPgn})
                    </h2>
                  </div>
                ) : isTrapPreviewActive ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold">
                      Variation Traps
                    </span>
                    <h2 className="truncate text-sm font-bold text-foreground sm:text-base">
                      {studyOpeningName} ({studyPgn})
                    </h2>
                  </div>
                ) : (
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold text-purple">
                        {selectedLine.eco}
                      </span>

                      <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-cream">
                        {selectedLine.variationTag}
                      </span>

                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          mode === "learn"
                            ? "border-purple/30 bg-purple/10 text-purple"
                            : "border-gold/30 bg-gold/10 text-gold"
                        }`}
                      >
                        {mode === "learn"
                          ? "Learn"
                          : mode === "random-test"
                            ? "Random Test"
                            : "Test"}
                      </span>
                    </div>

                    <h2
                      className="mt-1 truncate text-sm font-bold text-foreground sm:text-base"
                      title={selectedLine.name}
                    >
                      {selectedLine.variationName}
                    </h2>
                  </div>
                )}
              </div>

              {/* Side & Mode controls only on Lines / Best Against board */}
              {!isTrapBoardActive &&
                !isTrapPreviewActive &&
                !isStatsBoardActive &&
                !isAiBoardActive && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Practice mode"
                      className="inline-flex rounded-xl border border-border bg-background p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleModeChange("learn")}
                        aria-pressed={mode === "learn"}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                          mode === "learn"
                            ? "bg-purple/20 text-purple"
                            : "text-muted hover:text-foreground"
                        }`}
                      >
                        <GraduationCap size={13} />
                        Learn
                      </button>

                      <button
                        type="button"
                        onClick={() => handleModeChange("test")}
                        aria-pressed={mode === "test"}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                          mode === "test"
                            ? "bg-gold/20 text-gold"
                            : "text-muted hover:text-foreground"
                        }`}
                      >
                        <Target size={13} />
                        Test
                      </button>
                    </div>

                    <div
                      role="group"
                      aria-label="Choose side to play"
                      className="inline-flex rounded-xl border border-border bg-background p-0.5"
                    >
                      {(["white", "black"] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() => handleSideChange(side)}
                          aria-pressed={userSide === side}
                          className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                            userSide === side
                              ? "bg-primary text-primary-foreground"
                              : "text-muted hover:text-foreground"
                          }`}
                        >
                          {side}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
            </div>

            {/* Board + EvalBar */}
            <div className={`${styles.stage} flex min-h-0 flex-1 items-center justify-center py-1`}>
              <div ref={boardRef} className="mx-auto flex w-full items-stretch">
                <div className="min-w-0 flex-1">
                  <ChessBoard
                    key={activeBoardProps.key}
                    captureHistory={captureHistory}
                    position={activeBoardProps.position}
                    bestMove={activeBoardProps.bestMove}
                    enableToT
                    moveAccuracy={activeBoardProps.moveAccuracy}
                    lastMove={activeBoardProps.lastMove}
                    hintSquares={activeBoardProps.hintSquares}
                    boardOrientation={activeBoardProps.boardOrientation}
                    isDraggable={activeBoardProps.isDraggable}
                    onPieceDrop={activeBoardProps.onPieceDrop}
                    showAccuracy={activeBoardProps.showAccuracy}
                    className="max-w-full"
                  />
                </div>

                <EvalBar
                  evaluation={engineState.positionEvaluation}
                  mate={
                    engineState.possibleMate
                      ? Number(engineState.possibleMate)
                      : null
                  }
                  height="auto"
                  orientation={activeBoardProps.boardOrientation}
                />
              </div>
            </div>

            {mobile && isTrapBoardActive && (
              <div className={styles.trapActions}>
                <p role="status">{trapStatus}</p>
                <button onClick={handleRetryTrap} disabled={trapWaitingOpp}>
                  {trapHasWrong ? "Retry" : "Restart"}
                </button>
                {trapOutcome === "playing" && (
                  <button
                    disabled={trapWaitingOpp || trapHintLevel === "move"}
                    onClick={trapHintLevel === "piece" ? handleRevealTrapMove : handleHintTrap}
                  >
                    {trapHintLevel === "piece" ? "Reveal" : "Hint"}
                  </button>
                )}
              </div>
            )}

            {/* Slim Status & Action Controls Row (Lines / Best Against mode) */}
            {!isTrapBoardActive &&
              !isTrapPreviewActive &&
              !isStatsBoardActive &&
              !isAiBoardActive && (
                <div className={`${styles.actions} shrink-0 pt-2.5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-surface-elevated px-3 py-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 max-lg:basis-full">
                      <p
                        role="status"
                        className={`wrap-break-word text-xs font-medium sm:text-sm ${
                          isComplete
                            ? "text-green"
                            : hasWrongMove
                              ? "text-red-400"
                              : mode === "learn" || hintLevel === "piece"
                                ? "text-purple"
                                : hintLevel === "move"
                                  ? "text-gold"
                                  : "text-foreground"
                        }`}
                        title={lineStatus}
                      >
                        {lineStatus}
                      </p>

                      <span className="shrink-0 rounded border border-border bg-background/70 px-1.5 py-0.5 font-mono text-[11px] text-muted tabular-nums">
                        {stepIndex}/{steps.length}
                      </span>
                    </div>

                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 xl:shrink-0">
                      <div
                        role="group"
                        aria-label="Step through opening moves"
                        className="inline-flex items-center rounded-lg border border-border bg-background p-0.5"
                      >
                        <button
                          type="button"
                          onClick={handleStepBack}
                          disabled={!canStepBack}
                          aria-label="Previous move"
                          title="1 move back (<)"
                          className="inline-flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-cream transition-colors hover:bg-surface-elevated hover:text-gold disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ChevronLeft size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={handleStepForward}
                          disabled={!canStepForward}
                          aria-label="Next move"
                          title="1 move forward (>)"
                          className="inline-flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-cream transition-colors hover:bg-surface-elevated hover:text-gold disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>

                      {hasWrongMove && (
                        <button
                          type="button"
                          onClick={handleRetry}
                          disabled={isAutoPlaying}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/55 bg-gold/15 px-2.5 py-1.5 text-xs font-semibold text-gold transition-all hover:bg-gold/25 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <RotateCcw size={13} />
                          Retry
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleReset}
                        disabled={!canReset}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-cream transition-all hover:border-purple/40 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <RotateCcw size={13} />
                        Reset
                      </button>

                      {mode !== "learn" && (
                        <button
                          type="button"
                          onClick={handleHint}
                          disabled={
                            isAutoPlaying || isComplete || hintLevel !== "none"
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-purple transition-all hover:border-purple/45 hover:bg-purple/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Lightbulb size={13} />
                          Hint
                        </button>
                      )}

                      {mode !== "learn" &&
                        hintLevel === "piece" &&
                        !isComplete && (
                          <button
                            type="button"
                            onClick={handleRevealMove}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gold/45 bg-gold/15 px-2.5 py-1.5 text-xs font-semibold text-gold transition-all hover:bg-gold/25"
                          >
                            <Eye size={13} />
                            Reveal Move
                          </button>
                        )}

                      {mode === "learn" && isComplete && (
                        <button
                          type="button"
                          onClick={() => handleModeChange("test")}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                        >
                          <Play size={13} />
                          Start Test
                        </button>
                      )}

                      {mode === "random-test" && (
                        <button
                          type="button"
                          onClick={() => handleModeChange("random-test")}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                        >
                          <Shuffle size={13} />
                          Next Random
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
          </div>

          {/* Right Column: Fixed-Height Tabbed Feature Panels */}
          <aside className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface xl:h-full">
            {/* Tab Bar */}
            <nav aria-label="Opening study sections" className={styles.tabs}>
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const compactLabel = {
                  lines: "Lines",
                  "best-against": "Counters",
                  stats: "Stats",
                  traps: "Traps",
                  ai: "AI coach",
                }[tab.id];
                const active = activeTab === tab.id && (!mobile || panelOpen);

                return (
                  <button
                    key={tab.id}
                    type="button"
                    title={tab.label}
                    aria-label={
                      compactLabel === tab.label
                        ? tab.label
                        : compactLabel + " · " + tab.label
                    }
                    aria-expanded={mobile ? active : undefined}
                    aria-controls={mobile ? "study-panel" : undefined}
                    onClick={() => {
                      setPanelOpen(!active);
                      setActiveTab(tab.id);
                    }}
                    aria-pressed={active}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1 border-b-2 px-1.5 py-2.5 text-[11px] font-semibold transition-colors ${
                      active
                        ? "border-gold bg-background/60 text-gold"
                        : "border-transparent text-muted hover:bg-background/35 hover:text-foreground"
                    }`}
                  >
                    {mobile && active ? <ChevronDown size={18} /> : <Icon size={mobile ? 18 : 15} />}
                    <span>{compactLabel}</span>
                  </button>
                );
              })}
            </nav>

            <div id="study-panel" key={activeTab} className={styles.content}>
            {/* TAB 1: LINE SEQUENCE, NAMED LINES & RANDOMIZED TEST */}
            {activeTab === "lines" && (
              <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 xl:overflow-y-auto">
                {/* Active Line Sequence Strip */}
                <div className="shrink-0 rounded-xl border border-border bg-background/50 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Line Sequence
                    </p>
                    <span className="font-mono text-[10px] text-muted tabular-nums">
                      {stepIndex}/{steps.length} plies
                    </span>
                  </div>

                  <div className="mt-1.5 flex max-h-16 flex-wrap gap-1 overflow-y-auto pr-1">
                    {steps.map((step, index) => {
                      const isDone = index < stepIndex;
                      const isCurrent = index === stepIndex && !isComplete;
                      const hideMove =
                        mode !== "learn" &&
                        !isDone &&
                        step.color === sideCode(userSide) &&
                        !(isCurrent && hintLevel === "move");

                      return (
                        <span
                          key={`${step.ply}-${step.uci}`}
                          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                            isCurrent
                              ? "border-gold/60 bg-gold/15 font-bold text-gold"
                              : isDone
                                ? "border-purple/30 bg-purple/10 text-cream"
                                : "border-border bg-surface text-muted"
                          }`}
                        >
                          {hideMove
                            ? `${step.color === "w" ? `${Math.floor(step.ply / 2) + 1}.` : `${Math.floor(step.ply / 2) + 1}...`} ?`
                            : formatMoveLabel(step)}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Named Lines Filter & Scrollable Accordion */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background/35">
                  <div className="shrink-0 border-b border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-foreground">
                        Named Lines ({opening.lineCount})
                      </h2>

                      <span className="font-mono text-[11px] text-muted tabular-nums">
                        {filteredLines.length} matching
                      </span>
                    </div>

                    {/* Search & Length Filters + Click-to-Show Variation Tags */}
                    <div ref={tagPickerContainerRef}>
                      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                        <div className="relative flex-1">
                          <Search
                            size={14}
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                          />
                          <input
                            type="search"
                            value={searchQuery}
                            onFocus={() => setShowTagPicker(true)}
                            onClick={() => setShowTagPicker(true)}
                            onChange={(event) =>
                              setSearchQuery(event.target.value)
                            }
                            placeholder="Filter lines by variation, ECO, or PGN..."
                            aria-label="Filter opening lines"
                            className="w-full rounded-xl border border-border bg-background py-1.5 pr-3 pl-8 text-xs text-foreground outline-none placeholder:text-muted focus:border-purple/60"
                          />
                        </div>

                        <div
                          role="group"
                          aria-label="Filter by line depth"
                          className="inline-flex self-start rounded-xl border border-border bg-background p-0.5"
                        >
                          {(
                            [
                              { value: "all", label: "All" },
                              { value: "short", label: "Short" },
                              { value: "deep", label: "Deep" },
                            ] as const
                          ).map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => setPlyFilter(option.value)}
                              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                plyFilter === option.value
                                  ? "bg-surface-elevated text-gold"
                                  : "text-muted hover:text-foreground"
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {!showTagPicker && selectedTag !== "all" && (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-purple/40 bg-purple/15 px-2.5 py-0.5 text-[11px] font-semibold text-purple">
                            Tag: {selectedTag}
                            <button
                              type="button"
                              onClick={() => setSelectedTag("all")}
                              aria-label="Clear selected tag"
                              className="cursor-pointer text-purple/80 hover:text-gold"
                            >
                              ×
                            </button>
                          </span>
                        </div>
                      )}

                      {/* Variation Tag Chips (shown when find input is clicked/focused) */}
                      {showTagPicker && (
                        <div className="mt-2.5 border-t border-border/70 pt-2.5">
                          <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted">
                            <span>Variation Tags ({allTagCounts.length})</span>
                            <div className="flex items-center gap-3">
                              {selectedTag !== "all" && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedTag("all")}
                                  className="cursor-pointer text-purple hover:text-gold"
                                >
                                  Clear tag
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setShowTagPicker(false)}
                                className="cursor-pointer text-muted hover:text-foreground"
                              >
                                Hide
                              </button>
                            </div>
                          </div>

                          <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto pr-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTag("all");
                                setShowTagPicker(false);
                              }}
                              className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                selectedTag === "all"
                                  ? "border-gold/50 bg-primary font-semibold text-primary-foreground"
                                  : "border-border bg-background text-muted hover:border-purple/40 hover:text-foreground"
                              }`}
                            >
                              All ({opening.lineCount})
                            </button>

                            {allTagCounts.map(({ tag, count }) => {
                              const active = selectedTag === tag;

                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => {
                                    const next = active ? "all" : tag;
                                    setSelectedTag(next);
                                    if (next !== "all") {
                                      setExpandedTags((prev) => ({
                                        ...prev,
                                        [next]: true,
                                      }));
                                    }
                                    setShowTagPicker(false);
                                  }}
                                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                    active
                                      ? "border-purple/60 bg-purple/20 font-semibold text-purple"
                                      : "border-border bg-background text-muted hover:border-purple/40 hover:text-foreground"
                                  }`}
                                >
                                  {tag}{" "}
                                  <span className="font-mono text-[10px] opacity-80">
                                    ({count})
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Grouped Scrollable Lines List */}
                  <div className="min-h-0 flex-1 divide-y divide-border xl:overflow-y-auto xl:min-h-44">
                    {groupedLines.length === 0 ? (
                      <div className="p-8 text-center text-xs text-muted">
                        No lines match your filter.
                      </div>
                    ) : (
                      groupedLines.map((group) => {
                        const forceOpen =
                          selectedTag !== "all" ||
                          searchQuery.trim() !== "" ||
                          plyFilter !== "all" ||
                          groupedLines.length <= 4;
                        const isOpen =
                          forceOpen || Boolean(expandedTags[group.tag]);

                        return (
                          <div key={group.tag}>
                            <button
                              type="button"
                              onClick={() => toggleTagGroup(group.tag)}
                              aria-expanded={isOpen}
                              className="flex w-full cursor-pointer items-center justify-between gap-3 bg-background/50 px-3.5 py-2 text-left transition-colors hover:bg-surface-elevated/70"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                {isOpen ? (
                                  <ChevronDown
                                    size={14}
                                    className="shrink-0 text-purple"
                                  />
                                ) : (
                                  <ChevronRight
                                    size={14}
                                    className="shrink-0 text-muted"
                                  />
                                )}

                                <span className="truncate text-xs font-bold text-cream">
                                  {group.tag}
                                </span>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {group.masteredCount > 0 && (
                                  <span className="font-mono text-[10px] font-semibold text-green tabular-nums">
                                    {group.masteredCount}/{group.lines.length}
                                  </span>
                                )}

                                <span className="rounded-full border border-purple/25 bg-purple/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-purple tabular-nums">
                                  {group.lines.length}
                                </span>
                              </div>
                            </button>

                            {isOpen && (
                              <div className="divide-y divide-border/50">
                                {group.lines.map((line) => {
                                  const isSelected =
                                    line.id === selectedLine.id;
                                  const isMastered = masteredLineIds.includes(
                                    line.id,
                                  );

                                  return (
                                    <button
                                      key={line.id}
                                      type="button"
                                      onClick={() => handleSelectLine(line)}
                                      className={`flex w-full cursor-pointer items-start justify-between gap-3 py-2 pr-3.5 pl-6.5 text-left transition-colors ${
                                        isSelected
                                          ? "bg-surface-elevated/90"
                                          : "hover:bg-surface-elevated/45"
                                      }`}
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                          <span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-purple">
                                            {line.eco}
                                          </span>

                                          <span
                                            className={`truncate text-xs font-semibold ${
                                              isSelected
                                                ? "text-gold"
                                                : "text-foreground"
                                            }`}
                                          >
                                            {line.subVariationName}
                                          </span>
                                        </div>

                                        <p className="mt-1 truncate font-mono text-[11px] text-muted">
                                          {line.pgn}
                                        </p>
                                      </div>

                                      <div className="flex shrink-0 items-center gap-2 pt-0.5">
                                        {isMastered && (
                                          <span
                                            title="Mastered"
                                            className="inline-flex items-center gap-1 rounded-full border border-green/30 bg-green/10 px-2 py-0.5 text-[10px] font-semibold text-green"
                                          >
                                            <CheckCircle2 size={11} />
                                            Mastered
                                          </span>
                                        )}

                                        <span className="font-mono text-[10px] text-muted tabular-nums">
                                          {line.plyCount}p
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Compact Randomized Test Footer Card */}
                <div className="shrink-0 rounded-xl border border-gold/30 bg-linear-to-br from-gold/10 via-surface to-surface p-3">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Shuffle size={14} className="shrink-0 text-gold" />
                        <span className="text-xs font-bold text-foreground">
                          Randomized Test
                        </span>
                        {randomStats.tested > 0 && (
                          <span className="font-mono text-[10px] text-muted tabular-nums">
                            {randomStats.clean}/{randomStats.tested} clean ·{" "}
                            <span className="text-gold">
                              {randomStats.streak} streak
                            </span>
                          </span>
                        )}
                      </div>

                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        Test any random line from all {opening.lineCount}{" "}
                        variations without guidance.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        handleModeChange("random-test");
                        showStudyBoard();
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      <Shuffle size={14} />
                      {mode === "random-test"
                        ? "Draw Another"
                        : "Start Random Test"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: BEST AGAINST RECOMMENDATIONS */}
            {activeTab === "best-against" && (
              <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                <OpeningBestAgainstPanel
                  openingName={opening.name}
                  recommendations={recommendations}
                  onPracticeLine={(line) => {
                    handlePracticeRecommendation(line);
                    showStudyBoard();
                  }}
                />
              </div>
            )}

            {/* TAB 3: POPULARITY STATISTICS & STOCKFISH MISTAKE SCAN */}
            {activeTab === "stats" && (
              <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                <OpeningStatsAndMistakesPanel
                  openingName={studyOpeningName}
                  explorerFen={studyFen}
                  source={explorerSource}
                  onSourceChange={(nextSource) => {
                    setExplorerSource(nextSource);
                    setStatsPreview(null);
                  }}
                  explorerData={explorerData}
                  explorerStatus={explorerStatus}
                  explorerError={explorerError}
                  onPreviewExplorerMove={handlePreviewExplorerMove}
                  mistakeAnalysis={{
                    ...mistakeAnalysis,
                    runScan: () => {
                      if (explorerData?.moves.length) {
                        void mistakeAnalysis.runScan(
                          studyFen,
                          explorerData.moves,
                        );
                      }
                    },
                  }}
                  onTrainDetectedTrap={handleTrainDetectedTrap}
                />
              </div>
            )}

            {/* TAB 4: TRAP IDENTIFICATION & TRAP TRAINING */}
            {activeTab === "traps" && (
              <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                <OpeningTrapsPanel
                  openingName={studyOpeningName}
                  traps={allTraps}
                  activeTrapId={activeTrap?.id ?? null}
                  trapStatus={trapStatus}
                  trapOutcome={trapOutcome}
                  hasWrongMove={trapHasWrong}
                  isWaitingOpponent={trapWaitingOpp}
                  hintLevel={trapHintLevel}
                  solvedTrapIds={solvedTrapIds}
                  onStartTrap={(trap) => {
                    startTrapExercise(trap);
                    showStudyBoard();
                  }}
                  onRetryTrap={handleRetryTrap}
                  onHintTrap={handleHintTrap}
                  onRevealTrapMove={handleRevealTrapMove}
                />
              </div>
            )}

            {/* TAB 5: WEAKNESSES & AI EXPLANATIONS */}
            {activeTab === "ai" && (
              <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
                <OpeningWeaknessesAIPanel
                  openingName={studyOpeningName}
                  ecoRange={selectedLine.eco}
                  primarySide={userSide}
                  fen={studyFen}
                  pgn={studyPgn}
                  engineState={engineState}
                  analyzedPopularMoves={
                    mistakeAnalysis.scannedFen === studyFen
                      ? mistakeAnalysis.results
                      : []
                  }
                />
              </div>
            )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
