"use client";

import { Allowance, refreshAccess, refreshActivity, useAccess } from "@/app/AccessSession";
import { useGuest } from "@/app/components/guest/GuestProvider";
import GuestPuzzles from "./GuestPuzzles";
import styles from "./Puzzles.module.css";
import { api } from "@/app/apiClient";
import Link from "next/link";
import { Chess, type Square } from "chess.js";
import {
  ArrowRight,
  ChevronDown,
  House,
  CalendarDays,
  MapPinned,
  Check,
  Eye,
  Lightbulb,
  LoaderCircle,
  Play,
  RotateCcw,
  ScanSearch,
} from "lucide-react";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import ChessBoard, {
  type MoveAccuracy,
  type PromotionPiece,
} from "@/app/components/chess/ChessBoard";

import PracticeVillage from "@/app/components/puzzles/PracticeVillage";
import LevelUnlock from "@/app/components/puzzles/LevelUnlock";
import { loadRewardProgress } from "@/app/useTheme";
import { achievementsChanged } from "@/app/components/AchievementNotices";
import { levels } from "@/app/components/puzzles/village";
import ReviewPractice from "@/app/components/review/ReviewPractice";
import { useReviewManager } from "@/app/providers/ReviewManagerProvider";

import {
  normalizePuzzle,
  normalizeBatchPuzzle,
} from "@/backend/lib/puzzles/puzzleHelpers";

import { classifyPuzzleMove } from "@/backend/lib/puzzles/puzzleMoveClassification";

import type {
  PuzzleData,
  PracticeBatchPuzzle,
  PracticeBatchResponse,
  DailyCompleteResponse,
  PuzzleCompleteResponse,
  PuzzleKind,
  HintLevel,
  PuzzleOutcome,
  MainTab,
  VillagePuzzle,
  VillageStatus,
} from "@/types/puzzle";

type LevelCelebration = {
  completed: number;
  finalPosition?: string;
  attempts?: number;
  hints?: number;
};

function analysisQuery(puzzle: PuzzleData, side: "white" | "black") {
  const fen = puzzle.initialFen || puzzle.fen;
  if (fen === puzzle.fen || !puzzle.lastMove) return { fen, side };

  const { from, to } = puzzle.lastMove;
  // Puzzle records keep only the two squares, so recover any promotion from the resulting board.
  const promotion = /[18]$/.test(to) && new Chess(fen).get(from as Square)?.type === "p"
    ? new Chess(puzzle.fen).get(to as Square)?.type ?? "q" : "";
  return { fen, side, move: from + to + promotion };
}

function PuzzlesPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const access = useAccess();
  const practiceLeft = access?.remaining?.practice;
  const windowKey = access && (access.limited ? access.period : "unlimited");
  const previousWindow = useRef(windowKey);

  const requestedTab: MainTab =
    searchParams.get("tab") === "practice" ? "practice" : "daily";

  const requestedLevel = searchParams.get("level");
  const villageHref = requestedLevel
    ? `/puzzles?tab=practice&level=${encodeURIComponent(requestedLevel)}`
    : "/puzzles?tab=practice";

  const activeTab: MainTab = requestedTab;
  const { jobs } = useReviewManager();
  const finishedReviews = jobs.filter((job) => job.status === "completed").map((job) => job.id).join();
  const previousReviews = useRef(finishedReviews);

  const [activePuzzleKind, setActivePuzzleKind] = useState<PuzzleKind>("daily");

  const [puzzle, setPuzzle] = useState<PuzzleData | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingNext, setLoadingNext] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [practicePuzzles, setPracticePuzzles] = useState<PracticeBatchResponse["puzzles"]>(
    [],
  );

  // Wait for the village request to finish before revealing cards, including on retry.
  const pendingCompletion = useRef<LevelCelebration | null>(null);
  const [celebration, setCelebration] = useState<LevelCelebration | null>(null);
  const [levelInfo, setLevelInfo] = useState<Omit<PracticeBatchResponse, "puzzles">>({
    batchNumber: 1,
    currentLevel: 1,
    levelCount: 1,
    puzzleRating: 300,
    lockedRatings: [],
  });
  const { batchNumber: level, currentLevel, levelCount, puzzleRating, lockedRatings } = levelInfo;
  const houseOffset = (level - 1) * 10;
  const isPracticeBoard =
    requestedTab === "practice" && searchParams.get("view") === "board" &&
    activePuzzleKind === "practice" && !!puzzle && (!!puzzle.reviewDay || practicePuzzles.some(
      (entry) => entry.databaseId === puzzle._id,
    ));
  const [villageLoading, setVillageLoading] = useState(false);
  const [villageError, setVillageError] = useState<string | null>(null);

  const [attempts, setAttempts] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);

  const [puzzleCompleted, setPuzzleCompleted] = useState(false);

  const [position, setPosition] = useState("");
  const [status, setStatus] = useState("Find the best move.");
  const [solutionStep, setSolutionStep] = useState(0);

  const [lastMove, setLastMove] = useState<{
    from: string;
    to: string;
  } | null>(null);

  const [moveAccuracy, setMoveAccuracy] = useState<MoveAccuracy | undefined>(
    undefined,
  );

  const [hasWrongMove, setHasWrongMove] = useState(false);
  const [isWaitingOpponent, setIsWaitingOpponent] = useState(false);
  const [hintLevel, setHintLevel] = useState<HintLevel>("none");

  const [puzzleOutcome, setPuzzleOutcome] = useState<PuzzleOutcome>("playing");

  // --------------------------------------------------
  // REFS
  // --------------------------------------------------

  const chessRef = useRef<Chess | null>(null);
  const solutionIndexRef = useRef(0);

  const lastValidMoveRef = useRef<{
    from: string;
    to: string;
  } | null>(null);

  const lastValidAccuracyRef = useRef<MoveAccuracy | undefined>(undefined);

  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const solutionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const completionSubmittedRef = useRef(false);
  const attemptsRef = useRef(0);
  const missesRef = useRef(0);
  const scheduledRef = useRef<Promise<boolean> | null>(null);
  const hintsRef = useRef(0);

  const activePuzzleKindRef = useRef<PuzzleKind>("daily");


  const puzzleLoadVersionRef = useRef(0);

  // --------------------------------------------------
  // TIMERS
  // --------------------------------------------------

  const clearTimers = useCallback(() => {
    if (replyTimerRef.current) {
      clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }

    if (solutionTimerRef.current) {
      clearTimeout(solutionTimerRef.current);
      solutionTimerRef.current = null;
    }
  }, []);

  // --------------------------------------------------
  // ACTIVE PUZZLE TYPE
  // --------------------------------------------------

  const changePuzzleKind = useCallback((kind: PuzzleKind) => {
    activePuzzleKindRef.current = kind;
    completionSubmittedRef.current = false;
    setActivePuzzleKind(kind);
  }, []);

  // --------------------------------------------------
  // LOAD PUZZLE
  // --------------------------------------------------

  const applyLoadedPuzzle = useCallback((rawData: PuzzleData) => {
    const data = normalizePuzzle(rawData);
    const chess = new Chess(data.fen);

    const initialLastMove = data.lastMove?.from && data.lastMove.to ? data.lastMove : null;

    const initialAccuracy: MoveAccuracy | undefined = initialLastMove && !data.personal
      ? "Blunder"
      : undefined;

    chessRef.current = chess;
    solutionIndexRef.current = 0;

    lastValidMoveRef.current = initialLastMove;
    lastValidAccuracyRef.current = initialAccuracy;

    attemptsRef.current = data.progress?.attempts ?? 0;
    missesRef.current = 0;
    scheduledRef.current = null;
    hintsRef.current = data.progress?.hintsUsed ?? 0;

    setAttempts(attemptsRef.current);
    setHintsUsed(hintsRef.current);

    const alreadyCompleted = data.progress?.completed ?? false;

    setPuzzleCompleted(alreadyCompleted);
    completionSubmittedRef.current = alreadyCompleted;

    setPuzzle(data);

    setSolutionStep(0);
    setLastMove(initialLastMove);
    setMoveAccuracy(initialAccuracy);

    setHasWrongMove(false);
    setHintLevel("none");

    const canAnimateOpeningMove =
      (!alreadyCompleted || !!data.personal) &&
      Boolean(data.initialFen) &&
      Boolean(initialLastMove) &&
      data.initialFen !== data.fen;

    setPuzzleOutcome("playing");

    setStatus(
      alreadyCompleted
        ? "Previously completed! You can play it again."
        : "Find the best move.",
    );

    if (canAnimateOpeningMove && data.initialFen) {
      setPosition(data.initialFen);
      setIsWaitingOpponent(true);
      setStatus("Opponent is playing...");

      replyTimerRef.current = setTimeout(() => {
        setPosition(chess.fen());
        setIsWaitingOpponent(false);
        setStatus("Find the best move.");
        replyTimerRef.current = null;
      }, 400);

      return;
    }

    setPosition(chess.fen());
    setIsWaitingOpponent(false);

    setStatus(
      alreadyCompleted
        ? "Previously completed! You can play it again."
        : "Find the best move.",
    );
  }, []);

  // --------------------------------------------------
  // DAILY PUZZLE
  // --------------------------------------------------

  const fetchDailyPuzzle = useCallback(async () => {
    const requestVersion = ++puzzleLoadVersionRef.current;

    try {
      clearTimers();
      changePuzzleKind("daily");

      setLoading(true);
      setError(null);

      const { data } = await api.get<PuzzleData>("/api/puzzles/daily");

      if (requestVersion !== puzzleLoadVersionRef.current) {
        return;
      }

      if (!data._id && !data.databaseId) {
        throw new Error("Daily puzzle is missing its database ID.");
      }

      if (!data.progress) {
        throw new Error("Daily puzzle progress was not returned.");
      }

      applyLoadedPuzzle(data);
    } catch (loadError) {
      if (requestVersion !== puzzleLoadVersionRef.current) {
        return;
      }

      console.error("Unable to load daily puzzle:", loadError);

      setError("Couldn't load today's puzzle. Please try again.");
    } finally {
      if (requestVersion === puzzleLoadVersionRef.current) {
        setLoading(false);
      }
    }
  }, [applyLoadedPuzzle, changePuzzleKind, clearTimers]);

  // --------------------------------------------------
  // LOAD PRACTICE VILLAGE
  // --------------------------------------------------

  const fetchPracticeVillage = useCallback(async () => {
    const requestVersion = ++puzzleLoadVersionRef.current;
    clearTimers();
    setVillageLoading(true);
    setVillageError(null);

    try {
      const { data } = await api.get<PracticeBatchResponse>("/api/puzzles/next", {
        params: { level: requestedLevel },
      });
      if (requestVersion !== puzzleLoadVersionRef.current) return;

      const { puzzles, batchNumber, currentLevel, levelCount, puzzleRating, lockedRatings } = data;
      const locked = batchNumber > currentLevel;
      const ids = puzzles.map((entry) => entry.databaseId);
      if (locked
        ? lockedRatings.length !== 10 || puzzles.length !== 0
        : ids.length !== 10 || ids.some((id) => !id) || new Set(ids).size !== 10
      ) {
        throw new Error("Invalid practice level.");
      }

      setLevelInfo({ batchNumber, currentLevel, levelCount, puzzleRating, lockedRatings, unassigned: data.unassigned, due: data.due });
      setPracticePuzzles(puzzles);
      const cleared = pendingCompletion.current;
      pendingCompletion.current = null;
      if (cleared && batchNumber === Math.min(cleared.completed + 1, levelCount)) {
        setCelebration(cleared);
      } else if (data.newLevel) {
        // The first visit has a level introduction and no earned cards yet.
        setCelebration({ completed: batchNumber - 1 });
      }
    } catch (loadError) {
      if (requestVersion !== puzzleLoadVersionRef.current) return;
      console.error("Unable to load practice village:", loadError);
      setVillageError("Couldn't load this level. Please try again.");
    } finally {
      if (requestVersion === puzzleLoadVersionRef.current) {
        setVillageLoading(false);
      }
    }
  }, [clearTimers, requestedLevel]);

  // --------------------------------------------------
  // DERIVE VILLAGE HOUSES
  // --------------------------------------------------

  const villageEntries: VillagePuzzle[] = (() => {
    if (level > currentLevel) {
      return lockedRatings.map((rating, index) => ({
        puzzleId: `locked-${houseOffset + index}`,
        position: houseOffset + index,
        rating,
        status: "locked",
        themes: [],
      }));
    }
    const firstUncompletedIndex = practicePuzzles.findIndex(
      (entry) => !entry.completed,
    );

    return practicePuzzles.map((entry, index) => {
      let houseStatus: VillageStatus;

      if (entry.completed) {
        houseStatus = "completed";
      } else if (!entry.locked && practiceLeft !== 0 && index === firstUncompletedIndex) {
        houseStatus = "unlocked";
      } else {
        houseStatus = "locked";
      }

      return {
        puzzleId: entry.databaseId,
        position: houseOffset + index,
        status: houseStatus,
        replayLocked: entry.completed && entry.locked,
        personal: Boolean(entry.personal),
        rating: entry.rating,
        themes: entry.themes,
      };
    });
  })();

  // --------------------------------------------------
  // NEXT PRACTICE PUZZLE
  // --------------------------------------------------

  const currentPracticeIndex = puzzle?.reviewDay ? -1 : practicePuzzles.findIndex(
    (entry) => entry.databaseId === puzzle?._id,
  );

  const nextPracticeEntry =
    currentPracticeIndex >= 0
      ? (villageEntries[currentPracticeIndex + 1] ?? null)
      : null;

  const canGoToNextPuzzle =
    nextPracticeEntry !== null && !nextPracticeEntry.replayLocked && nextPracticeEntry.status !== "locked";

  // --------------------------------------------------
  // SELECT PRACTICE HOUSE
  // --------------------------------------------------

  const handlePracticePuzzle = useCallback(
    (entry: VillagePuzzle | PracticeBatchPuzzle) => {
      if ("status" in entry && (entry.status === "locked" || entry.replayLocked)) return;

      const selected = "reviewDay" in entry && entry.reviewDay ? entry : practicePuzzles.find(
        (item) => "puzzleId" in entry && item.databaseId === entry.puzzleId,
      );

      if (!selected || selected.locked) return;

      puzzleLoadVersionRef.current += 1;

      clearTimers();
      changePuzzleKind("practice");
      setLoading(false);

      setLoadingNext(true);
      setError(null);

      try {
        const loadedPuzzle = normalizeBatchPuzzle(selected);

        applyLoadedPuzzle(loadedPuzzle);

        router.push(villageHref + "&view=board");
      } catch (loadError) {
        console.error("Unable to open practice puzzle:", loadError);

        setError("Couldn't open this puzzle.");
      } finally {
        setLoadingNext(false);
      }
    },
    [applyLoadedPuzzle, changePuzzleKind, clearTimers, practicePuzzles, router, villageHref],
  );

  // --------------------------------------------------
  // SAVE DAILY COMPLETION
  // --------------------------------------------------

  const saveDailyCompletion = useCallback(async () => {
    if (!puzzle || puzzleCompleted || completionSubmittedRef.current) {
      return;
    }

    if (!puzzle._id) {
      setStatus(
        "Puzzle solved, but its database ID is missing. Please reload.",
      );
      return;
    }

    const completedPuzzleId = puzzle._id;

    completionSubmittedRef.current = true;

    try {
      const moves = chessRef.current?.history({ verbose: true }).map((m) => m.lan);
      await scheduledRef.current;
      const { data } = await api.post<DailyCompleteResponse>(
        "/api/puzzles/daily/complete",
        {
          puzzleId: completedPuzzleId,
          moves,
        },
      );

      if (
        !data.success ||
        !(data.solved || data.alreadyCompleted) ||
        !data.progress.completed
      ) {
        throw new Error(data.message || "Daily completion was not confirmed.");
      }

      if (!data.alreadyCompleted) void refreshActivity();
      setPuzzleCompleted(true);

      setPuzzle((currentPuzzle) => {
        if (!currentPuzzle || currentPuzzle._id !== completedPuzzleId) {
          return currentPuzzle;
        }

        return {
          ...currentPuzzle,
          progress: {
            ...currentPuzzle.progress,
            completed: true,
            completedAt: data.progress.completedAt,
          },
        };
      });

      setStatus(
        data.alreadyCompleted
          ? "Daily puzzle already completed!"
          : "Daily puzzle completed and saved!",
      );
    } catch (saveError) {
      completionSubmittedRef.current = false;

      console.error("Unable to save daily puzzle completion:", saveError);

      if (api.isAxiosError(saveError) && saveError.response?.status === 429) {
        void refreshAccess();
        setStatus(saveError.response.data.message);
      } else {
        setStatus("Puzzle solved, but saving failed. Please try again.");
      }
    }
  }, [puzzle, puzzleCompleted]);

  // --------------------------------------------------
  // SAVE PRACTICE COMPLETION
  // --------------------------------------------------

  const savePracticeCompletion = useCallback(async () => {
    if (!puzzle || puzzleCompleted || completionSubmittedRef.current) {
      return;
    }

    if (!puzzle._id) {
      setStatus(
        "Puzzle solved, but its database ID is missing. Please reload.",
      );
      return;
    }

    const completedPuzzleId = puzzle._id;
    const requestVersion = puzzleLoadVersionRef.current;

    completionSubmittedRef.current = true;

    try {
      const moves = chessRef.current?.history({ verbose: true }).map((m) => m.lan);
      const finalPosition = chessRef.current?.fen();
      const attempts = Math.max(1, attemptsRef.current);
      const hints = hintsRef.current;
      const scheduled = await scheduledRef.current;
      if (puzzle.reviewDay) {
        if (scheduled === false) throw new Error("Review scheduling failed");
        if (!scheduled) {
          await api.post("/api/puzzles/repetition", { puzzleId: completedPuzzleId, mode: "recall", moves });
          void refreshActivity();
        }
        setPuzzleCompleted(true);
        setStatus(scheduled ? "Practice again tomorrow." : "Review complete. Your schedule is updated.");
        return;
      }
      const { data } = await api.post<PuzzleCompleteResponse>(
        `/api/puzzles/${completedPuzzleId}/complete`,
        { moves, attempts, hints },
      );

      if (!data.success || !data.solved) {
        throw new Error(data.message || "Puzzle completion was not confirmed.");
      }

      const completedAt =
        data.progress?.completedAt ?? new Date().toISOString();

      if (!data.alreadyCompleted) void refreshActivity();
      setPuzzleCompleted(true);

      if (data.milestone && !data.alreadyCompleted) {
        achievementsChanged();
        void loadRewardProgress().catch(() => {});
        if (requestVersion === puzzleLoadVersionRef.current) {
          pendingCompletion.current = { completed: level, finalPosition, attempts, hints };
          setVillageLoading(true);
          router.replace("/puzzles?tab=practice");
        }
      }
      setPracticePuzzles((current) =>
        current.map((entry) =>
          !entry.locked && entry.databaseId === completedPuzzleId
            ? {
                ...entry,
                completed: true,
                completedAt,
              }
            : entry,
        ),
      );

      setPuzzle((currentPuzzle) => {
        if (!currentPuzzle || currentPuzzle._id !== completedPuzzleId) {
          return currentPuzzle;
        }

        return {
          ...currentPuzzle,
          progress: {
            ...currentPuzzle.progress,
            completed: true,
            completedAt,
          },
        };
      });

      setStatus(
        data.alreadyCompleted
          ? "Puzzle was already completed. Progress unchanged."
          : "Puzzle solved! Your progress has been saved.",
      );
    } catch (saveError) {
      completionSubmittedRef.current = false;

      console.error("Unable to save practice puzzle completion:", saveError);

      setStatus("Puzzle solved, but saving failed. Please try again.");
    }
  }, [level, puzzle, puzzleCompleted, router]);

  // --------------------------------------------------
  // LOAD VIEW FROM SIDEBAR NAVIGATION
  // --------------------------------------------------

  useEffect(() => {
    let isActive = true;

    queueMicrotask(() => {
      if (!isActive) return;

      if (requestedTab === "daily") {
        void fetchDailyPuzzle();
      } else if (!isPracticeBoard) {
        void fetchPracticeVillage();
      }
    });

    return () => {
      isActive = false;
    };
  }, [requestedTab, isPracticeBoard, fetchDailyPuzzle, fetchPracticeVillage]);

  useEffect(() => clearTimers, [clearTimers]);

  // A review can finish while a player is already solving this level.
  // Refresh future houses without resetting the board, timers or attempts.
  useEffect(() => {
    const changed = previousReviews.current !== finishedReviews;
    previousReviews.current = finishedReviews;
    const reset = previousWindow.current && previousWindow.current !== windowKey;
    previousWindow.current = windowKey;
    if (requestedTab !== "practice" || !(reset || (finishedReviews && changed))) return;
    const controller = new AbortController();
    api.get<PracticeBatchResponse>("/api/puzzles/next", {
      params: { level: requestedLevel }, signal: controller.signal,
    }).then(({ data }) => {
      setPracticePuzzles((current) => {
        if (!current.length || current[0].databaseId !== data.puzzles[0]?.databaseId) return current;
        return data.puzzles.map((item, i) => !reset && current[i]?.completed ? current[i] : item);
      });
    }).catch((error) => {
      if (!controller.signal.aborted) console.error("Unable to refresh personal puzzles", error);
    });
    return () => controller.abort();
  }, [finishedReviews, requestedLevel, requestedTab, windowKey]);
  // --------------------------------------------------
  // RETRY
  // --------------------------------------------------

  const handleRetry = useCallback(() => {
    if (!puzzle || !chessRef.current) return;

    clearTimers();

    setIsWaitingOpponent(false);
    setHintLevel("none");

    if (hasWrongMove) {
      setPosition(chessRef.current.fen());
      setLastMove(lastValidMoveRef.current);
      setMoveAccuracy(lastValidAccuracyRef.current);

      setHasWrongMove(false);
      setStatus(
        puzzleCompleted
          ? "Previously completed! Keep playing."
          : "Find the best move.",
      );

      return;
    }

    const freshChess = new Chess(puzzle.fen);
    const initialLastMove = puzzle.lastMove ?? null;

    const initialAccuracy: MoveAccuracy | undefined = initialLastMove && !puzzle.personal
      ? "Blunder"
      : undefined;

    chessRef.current = freshChess;
    solutionIndexRef.current = 0;

    lastValidMoveRef.current = initialLastMove;
    lastValidAccuracyRef.current = initialAccuracy;

    setPosition(freshChess.fen());
    setSolutionStep(0);

    setLastMove(initialLastMove);
    setMoveAccuracy(initialAccuracy);

    setHasWrongMove(false);
    setPuzzleOutcome("playing");
    setStatus(
      puzzleCompleted
        ? "Previously completed! Play it again."
        : "Find the best move.",
    );
  }, [clearTimers, hasWrongMove, puzzle, puzzleCompleted]);

  // --------------------------------------------------
  // HINT
  // --------------------------------------------------

  const handleHint = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome !== "playing" ||
      isWaitingOpponent
    ) {
      return;
    }

    if (hasWrongMove) {
      setPosition(chessRef.current.fen());
      setLastMove(lastValidMoveRef.current);
      setMoveAccuracy(lastValidAccuracyRef.current);
      setHasWrongMove(false);
    }

    if (!puzzleCompleted) {
      hintsRef.current += 1;
      setHintsUsed(hintsRef.current);
    }

    setHintLevel("piece");
    setStatus("Hint: Move the highlighted piece.");
  }, [hasWrongMove, isWaitingOpponent, puzzle, puzzleCompleted, puzzleOutcome]);

  const handleRevealMove = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome !== "playing" ||
      isWaitingOpponent ||
      hintLevel !== "piece"
    ) {
      return;
    }

    setHintLevel("move");
    setStatus("Move revealed. Play it on the board.");
  }, [hintLevel, isWaitingOpponent, puzzle, puzzleOutcome]);

  // --------------------------------------------------
  // SHOW SOLUTION
  // --------------------------------------------------

  const handleShowSolution = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome === "solved" ||
      puzzleOutcome === "solution" ||
      puzzleOutcome === "playing-solution"
    ) {
      return;
    }

    clearTimers();

    setIsWaitingOpponent(false);
    setHasWrongMove(false);
    setHintLevel("none");

    if (!puzzleCompleted && puzzle.personal) {
      hintsRef.current += 1;
      setHintsUsed(hintsRef.current);
    }
    setPuzzleOutcome("playing-solution");
    setStatus("Playing solution...");

    const chess = chessRef.current;

    setPosition(chess.fen());
    setLastMove(lastValidMoveRef.current);
    setMoveAccuracy(lastValidAccuracyRef.current);

    const playNextSolutionMove = () => {
      const nextIndex = solutionIndexRef.current;
      const moveUci = puzzle.solution[nextIndex];

      if (!moveUci) {
        setPuzzleOutcome("solution");
        setStatus("Solution complete.");
        solutionTimerRef.current = null;
        return;
      }

      try {
        const from = moveUci.slice(0, 2);
        const to = moveUci.slice(2, 4);
        const promotion = moveUci[4] as PromotionPiece | undefined;

        const fenBeforeMove = chess.fen();

        chess.move({
          from,
          to,
          ...(promotion ? { promotion } : {}),
        });

        const played = { from, to };

        const isFinal = nextIndex + 1 >= puzzle.solution.length;

        const isPlayerTurn = nextIndex % 2 === 0;

        const accuracy: MoveAccuracy = isPlayerTurn
          ? classifyPuzzleMove(fenBeforeMove, puzzle.solution.slice(nextIndex))
          : "Best";

        lastValidMoveRef.current = played;
        lastValidAccuracyRef.current = accuracy;

        solutionIndexRef.current = nextIndex + 1;

        setPosition(chess.fen());
        setLastMove(played);
        setMoveAccuracy(accuracy);
        setSolutionStep(nextIndex + 1);

        if (isFinal) {
          setPuzzleOutcome("solution");
          setStatus("Solution complete.");
          solutionTimerRef.current = null;
          return;
        }

        solutionTimerRef.current = setTimeout(playNextSolutionMove, 650);
      } catch {
        setPuzzleOutcome("playing");
        setStatus("Unable to play the remaining solution.");
        solutionTimerRef.current = null;
      }
    };

    solutionTimerRef.current = setTimeout(playNextSolutionMove, 150);
  }, [clearTimers, puzzle, puzzleCompleted, puzzleOutcome]);

  // --------------------------------------------------
  // COMPLETE PUZZLE
  // --------------------------------------------------

  const finishPuzzle = useCallback(() => {
    setPuzzleOutcome("solved");

    if (puzzleCompleted || completionSubmittedRef.current) {
      setStatus("Puzzle solved again! Your saved progress remains unchanged.");
      return;
    }

    setStatus("Puzzle solved!");

    if (activePuzzleKindRef.current === "daily") {
      void saveDailyCompletion();
      return;
    }

    if (activePuzzleKindRef.current === "practice") {
      void savePracticeCompletion();
    }
  }, [puzzleCompleted, saveDailyCompletion, savePracticeCompletion]);

  // --------------------------------------------------
  // MOVE VALIDATION
  // --------------------------------------------------

  const handlePieceDrop = useCallback(
    (from: string, to: string, promotion: PromotionPiece = "q"): boolean => {
      if (
        !puzzle ||
        !chessRef.current ||
        puzzleOutcome !== "playing" ||
        hasWrongMove ||
        isWaitingOpponent
      ) {
        return false;
      }

      const expectedMove = puzzle.solution[solutionIndexRef.current];

      if (!expectedMove) return false;

      const chess = chessRef.current;
      const hasPromotion = expectedMove.length === 5;

      const playedUci = hasPromotion
        ? `${from}${to}${promotion}`
        : `${from}${to}`;

      const tempChess = new Chess(chess.fen());

      try {
        tempChess.move({
          from,
          to,
          ...(hasPromotion ? { promotion } : {}),
        });
      } catch {
        return false;
      }

      const isCorrect = playedUci === expectedMove;
      if (!puzzleCompleted) {
        attemptsRef.current = 1 + missesRef.current;
        setAttempts(attemptsRef.current);
      }

      if (!isCorrect) {
        if (!puzzleCompleted && puzzle._id) {
          missesRef.current++;
          if (!scheduledRef.current && !puzzle._id.startsWith("preview-")) {
            const moves = [...chess.history({ verbose: true }).map((m) => m.lan), playedUci];
            const body = { puzzleId: puzzle._id, moves, mode: puzzle.reviewDay ? "recall" : activePuzzleKindRef.current };
            scheduledRef.current = api.post("/api/puzzles/repetition", body, { fetchOptions: { keepalive: true } })
              .then(() => {
                if (body.mode === "recall") void refreshActivity();
                return true;
              }).catch(() => {
                if (chessRef.current === chess) {
                  setStatus("Incorrect move. Could not schedule a review. Check your connection and retry.");
                  scheduledRef.current = null;
                }
                return false;
              });
          }
        }
        setPosition(tempChess.fen());
        setLastMove({ from, to });
        setMoveAccuracy(puzzle.personal ? undefined : "Blunder");

        setHasWrongMove(true);
        setHintLevel("none");
        setStatus(puzzle.personal
          ? "That differs from Stockfish’s choice in your review. Try again."
          : "Incorrect move. Click Retry to try again.");

        return true;
      }

      const fenBeforeMove = chess.fen();

      try {
        chess.move({
          from,
          to,
          ...(expectedMove[4]
            ? {
                promotion: expectedMove[4] as PromotionPiece,
              }
            : {}),
        });
      } catch {
        setStatus("Invalid move. Try again.");
        return false;
      }

      const playerMove = { from, to };

      const isFinalMove =
        solutionIndexRef.current + 1 >= puzzle.solution.length;

      const playerAccuracy = classifyPuzzleMove(
        fenBeforeMove,
        puzzle.solution.slice(solutionIndexRef.current),
      );

      lastValidMoveRef.current = playerMove;
      lastValidAccuracyRef.current = playerAccuracy;

      solutionIndexRef.current += 1;

      setPosition(chess.fen());
      setLastMove(playerMove);
      setMoveAccuracy(playerAccuracy);
      setSolutionStep(solutionIndexRef.current);
      setHintLevel("none");

      if (isFinalMove) {
        finishPuzzle();
        return true;
      }

      setIsWaitingOpponent(true);
      setStatus("Correct! Opponent is responding...");

      const opponentMove = puzzle.solution[solutionIndexRef.current];

      if (!opponentMove) {
        finishPuzzle();
        setIsWaitingOpponent(false);
        return true;
      }

      replyTimerRef.current = setTimeout(() => {
        try {
          const oppFrom = opponentMove.slice(0, 2);
          const oppTo = opponentMove.slice(2, 4);

          const oppPromotion = opponentMove[4] as PromotionPiece | undefined;

          chess.move({
            from: oppFrom,
            to: oppTo,
            ...(oppPromotion ? { promotion: oppPromotion } : {}),
          });

          const oppPlayed = {
            from: oppFrom,
            to: oppTo,
          };

          lastValidMoveRef.current = oppPlayed;
          lastValidAccuracyRef.current = "Best";

          solutionIndexRef.current += 1;

          setPosition(chess.fen());
          setLastMove(oppPlayed);
          setMoveAccuracy("Best");
          setSolutionStep(solutionIndexRef.current);

          if (solutionIndexRef.current >= puzzle.solution.length) {
            finishPuzzle();
          } else {
            setStatus("Find the next move.");
          }
        } catch {
          setStatus("Something went wrong with this puzzle.");
        } finally {
          setIsWaitingOpponent(false);
          replyTimerRef.current = null;
        }
      }, 600);

      return true;
    },
    [
      finishPuzzle,
      hasWrongMove,
      isWaitingOpponent,
      puzzle,
      puzzleOutcome,
      puzzleCompleted,
    ],
  );

  // --------------------------------------------------
  // DERIVED STATE
  // --------------------------------------------------

  const orientation = puzzle?.fen.split(" ")[1] === "w" ? "white" : "black";

  const currentExpectedMove = puzzle?.solution[solutionStep];

  const hintSquares =
    puzzleOutcome === "playing" && currentExpectedMove && hintLevel !== "none"
      ? {
          from: currentExpectedMove.slice(0, 2),
          ...(hintLevel === "move"
            ? { to: currentExpectedMove.slice(2, 4) }
            : {}),
        }
      : null;

  const revealedArrow =
    puzzleOutcome === "playing" && currentExpectedMove && hintLevel === "move"
      ? currentExpectedMove
      : undefined;

  const isPlayingSolution = puzzleOutcome === "playing-solution";

  const isFinished = puzzleOutcome === "solved" || puzzleOutcome === "solution";

  const canInteractBoard =
    puzzleOutcome === "playing" &&
    !hasWrongMove &&
    !isWaitingOpponent &&
    !isPlayingSolution;

  const canRetry =
    !isWaitingOpponent &&
    !isPlayingSolution &&
    (hasWrongMove || solutionStep > 0 || isFinished);

  const canHint =
    puzzleOutcome === "playing" &&
    !isWaitingOpponent &&
    hintLevel === "none" &&
    Boolean(currentExpectedMove);

  const showRevealMove =
    puzzleOutcome === "playing" &&
    !isWaitingOpponent &&
    hintLevel === "piece" &&
    Boolean(currentExpectedMove);

  const canShowSolution =
    !isFinished && !isPlayingSolution && !isWaitingOpponent && Boolean(puzzle);

  const isDailyPuzzle = activePuzzleKind === "daily";
  const isPracticePuzzle = activePuzzleKind === "practice";
  const totalMoves = Math.ceil((puzzle?.solution.length ?? 0) / 2);
  const movesPlayed = Math.min(Math.ceil(solutionStep / 2), totalMoves);
  const village = activeTab === "practice" && !isPracticeBoard;

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className={styles.page} data-village={village}>
      <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-3">
        {village && !villageLoading && !villageError && celebration !== null && (
          <LevelUnlock
            {...celebration}
            rating={puzzleRating}
            onDismiss={() => setCelebration(null)}
          />
        )}
        <header className={styles.header}>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {village
              ? "Puzzle Village"
              : isPracticeBoard
                ? currentPracticeIndex >= 0
                  ? "House " + (houseOffset + currentPracticeIndex + 1)
                  : "Practice puzzle"
                : "Daily puzzle"}
          </h1>
          <nav
            className="flex rounded-xl border border-border bg-surface p-1"
            aria-label="Puzzle modes"
            data-mode={activeTab}
          >
            {(
              [
                { id: "daily", label: "Daily", Icon: CalendarDays },
                { id: "practice", label: "Practice", Icon: MapPinned },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={
                  activeTab === id ? "page" : undefined
                }
                onClick={() => {
                  if (activeTab === id && !isPracticeBoard) return;
                  clearTimers();
                  setError(null);
                  router.push(id === "practice" ? villageHref : "/puzzles?tab=daily");
                }}
              >
                <Icon aria-hidden size={16} />
                {label}
              </button>
            ))}
          </nav>
        </header>

        {/* PRACTICE VILLAGE */}

        {activeTab === "practice" && !isPracticeBoard && (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <Allowance feature="practice" />
            {!!levelInfo.due?.length && !villageLoading && !villageError && (
              <div className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-xl border border-gold/30 bg-gold/5 px-4 py-2">
                <div className="text-xs">
                  <strong className="text-gold">{levelInfo.due.length} due for review</strong>
                  <p className="mt-1 text-muted">Revisit missed puzzles on days 1, 3, 7 and 30.</p>
                </div>
                <button type="button" className="shrink-0 rounded-lg bg-gold px-3 py-2 text-xs font-bold text-black"
                  onClick={() => handlePracticePuzzle(levelInfo.due![0])}>Review now</button>
              </div>
            )}
            {levelInfo.unassigned && !villageLoading && !villageError && (
              <div className="mb-2">
                <ReviewPractice key={levelInfo.unassigned.gameId}
                  gameId={levelInfo.unassigned.gameId} title={levelInfo.unassigned.title}
                  onSaved={() => void fetchPracticeVillage()} />
              </div>
            )}
            <PracticeVillage
              puzzles={villageEntries}
              level={level}
              currentLevel={currentLevel}
              levelCount={levelCount}
              puzzleRating={puzzleRating}
              onLevelChange={(next) => router.push(
                next === currentLevel ? "/puzzles?tab=practice" : `/puzzles?tab=practice&level=${next}`,
                { scroll: false },
              )}
              loading={villageLoading}
              error={villageError}
              onSelect={handlePracticePuzzle}
              onRetry={fetchPracticeVillage}
            />
          </div>
        )}

        {/* DAILY / SELECTED PRACTICE BOARD */}

        {(activeTab === "daily" || isPracticeBoard) && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {(loading || loadingNext) && (
              <div className="flex min-h-80 flex-1 items-center justify-center rounded-2xl border border-border bg-surface">
                <div className={styles.loading} role="status">
                  <span className="mx-auto block aspect-square w-full rounded-xl" />
                  <p className="mt-4 text-center text-sm text-muted">
                    Preparing the position…
                  </p>
                </div>
              </div>
            )}

            {!loading && !loadingNext && error && (
              <div className="flex min-h-80 flex-1 items-center justify-center rounded-2xl border border-border bg-surface p-6">
                <div className="w-full max-w-md text-center">
                  <p className="text-sm text-red-400">{error}</p>

                  <button
                    type="button"
                    onClick={() => {
                      if (isPracticePuzzle) {
                        const selected = villageEntries.find(
                          (entry) => entry.puzzleId === puzzle?._id,
                        );

                        if (selected) {
                          handlePracticePuzzle(selected);
                        } else {
                          router.push(villageHref);
                        }

                        return;
                      }

                      void fetchDailyPuzzle();
                    }}
                    className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                  >
                    Try again
                  </button>
                </div>
              </div>
            )}

            {!loading && !loadingNext && !error && puzzle && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {(puzzleOutcome === "solved" || puzzleCompleted) && (
                  <div className="mb-3 flex shrink-0 items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2">
                    <div className="rounded-full bg-emerald-500/15 p-1">
                      <Check size={14} className="text-emerald-400" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-bold text-emerald-400">
                        {puzzleCompleted
                          ? "Puzzle completed!"
                          : "Puzzle solved!"}
                      </p>

                      <p className="text-xs text-muted">
                        {puzzle.reviewDay ? "Spaced review · Your village rating stays the same." : isDailyPuzzle
                          ? puzzleCompleted
                            ? "Your daily progress is already saved. You can replay without changing it."
                            : "Saving your daily progress..."
                          : puzzleCompleted
                            ? "Your village progress is already saved. You can replay without changing it."
                            : "Saving your practice progress..."}
                      </p>
                    </div>
                  </div>
                )}

                <div className={styles.boardGrid}>
                  <section aria-label="Puzzle board" className={styles.board}>
                    {puzzle.personal && (
                      <div className="mb-3 shrink-0 rounded-xl border border-purple/30 bg-purple/10 px-3 py-2">
                        <p className="mb-2 text-center text-xs font-semibold text-purple">
                          From your mistakes · Move {puzzle.personal.moveNumber} · {totalMoves === 1 ? "Find the best move" : "Find all " + totalMoves + " moves"}
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          {(["white", "black"] as const).map((side) => {
                            const name = puzzle.personal![side];
                            return (
                              <div key={side} className="flex min-w-0 items-center gap-2">
                                <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full border border-cream/30 font-bold ${side === "white" ? "bg-cream text-black" : "bg-black text-cream"}`}>
                                  {name[0].toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold" title={name}>{name}</p>
                                  <p className="text-xs capitalize text-muted">{side}{orientation === side && " · You"}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <div className="mb-3 flex shrink-0 items-center justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <span
                          aria-hidden
                          className={`size-3 rounded-full border border-cream/70 ${orientation === "white" ? "bg-cream" : "bg-black"}`}
                        />
                        {orientation === "white"
                          ? "Play as White"
                          : "Play as Black"}
                      </span>
                      <span className="text-xs tabular-nums text-muted">
                        {movesPlayed} / {totalMoves} moves
                      </span>
                    </div>
                    <div className={styles.boardSpace}>
                      <div>
                        <ChessBoard
                          key={puzzle.id}
                          position={position}
                          bestMove={revealedArrow}
                          enableToT
                          solved={puzzleOutcome === "solved"}
                          moveAccuracy={moveAccuracy}
                          lastMove={lastMove}
                          hintSquares={hintSquares}
                          boardOrientation={orientation}
                          isDraggable={canInteractBoard}
                          onPieceDrop={handlePieceDrop}
                          showAccuracy={Boolean(moveAccuracy)}
                          className="max-w-full"
                        />
                      </div>
                    </div>
                  </section>

                  <aside
                    aria-label="Puzzle controls"
                    className={isPracticePuzzle ? `${styles.controls} ${styles.console}` : styles.controls}
                  >
                    <div className={isPracticePuzzle ? styles.consoleGroup : "shrink-0 border-b border-border p-4"}>
                      <div className={styles.puzzleHeading}>
                        <strong>{isDailyPuzzle ? "Daily puzzle" : "Practice puzzle"}</strong>
                        <Link href={{ pathname: "/analysis", query: analysisQuery(puzzle, orientation) }}
                          prefetch={false} title="Open puzzle in analysis">
                          <ScanSearch size={16} aria-hidden /> Analysis
                        </Link>
                      </div>
                      {puzzle.reviewDay && <p className="mb-2 text-xs font-semibold text-gold">Spaced review · Day {puzzle.reviewDay}</p>}
                      {isPracticeBoard && currentPracticeIndex >= 0 && <Allowance feature="practice" />}
                      {isPracticeBoard && currentPracticeIndex >= 0 && (
                        <p className={styles.location}>
                          <House size={16} /> Level {level} · {levels[level - 1].name} <span>/</span> House {houseOffset + currentPracticeIndex + 1}
                        </p>
                      )}
                      <div className={isPracticePuzzle ? styles.status : "rounded-xl bg-background px-4 py-3"}>
                        {isPracticePuzzle && <small>
                          {isPlayingSolution || puzzleOutcome === "solution" ? "Solution" :
                            puzzleOutcome === "solved" ? "Puzzle solved" :
                            hasWrongMove ? "Try again" : hintLevel !== "none" ? "Hint" : "Find the best move"}
                        </small>}
                        <p
                          role="status"
                          className={`text-sm font-semibold leading-relaxed ${
                            puzzleOutcome === "solved"
                              ? "text-green"
                              : hasWrongMove || status.startsWith("Incorrect")
                                ? "text-red-300"
                                : hintLevel !== "none"
                                  ? "text-purple"
                                  : "text-foreground"
                          }`}
                        >
                          {status}
                        </p>
                        <div
                          aria-hidden
                          className={isPracticePuzzle ? styles.track : "mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"}
                        >
                          <div
                            className="h-full rounded-full bg-linear-to-r from-purple to-gold motion-safe:transition-[width]"
                            style={{
                              width:
                                (totalMoves
                                  ? (movesPlayed / totalMoves) * 100
                                  : 0) + "%",
                            }}
                          />
                        </div>
                      </div>

                      <div className={isPracticePuzzle ? styles.actions : "mt-3 grid grid-cols-2 gap-2"}>
                        <button
                          type="button"
                          onClick={handleRetry}
                          disabled={!canRetry}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            hasWrongMove
                              ? "border-gold/55 bg-gold/15 text-gold hover:bg-gold/25"
                              : "border-border bg-surface-elevated text-cream hover:border-purple/40 hover:text-foreground"
                          }`}
                        >
                          <RotateCcw size={14} />
                          {hasWrongMove
                            ? "Retry Move"
                            : isFinished
                              ? "Retry Puzzle"
                              : "Retry"}
                        </button>

                        {(!isPracticePuzzle || !showRevealMove) && <button
                          type="button"
                          onClick={handleHint}
                          disabled={!canHint}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-xs font-semibold text-purple transition hover:border-purple/45 hover:bg-purple/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Lightbulb size={14} />
                          Hint
                        </button>}

                        {showRevealMove && (
                          <button
                            type="button"
                            onClick={handleRevealMove}
                            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-gold/45 bg-gold/15 px-3 py-2.5 text-xs font-semibold text-gold transition hover:bg-gold/25"
                          >
                            <Eye size={14} />
                            Reveal Move
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleShowSolution}
                          disabled={!canShowSolution}
                          className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-xs font-semibold text-cream transition hover:border-gold/40 hover:text-gold disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Play size={14} />
                          {isPlayingSolution ? "Playing..." : "Show solution"}
                        </button>
                      </div>
                    </div>

                    <div className={isPracticePuzzle ? styles.consoleGroup : "space-y-3 p-4"}>
                      {puzzle.personal && isFinished && (
                        <div className="space-y-1 rounded-xl border border-purple/30 bg-purple/10 p-3.5 text-sm">
                          <h2 className="font-bold text-purple">{puzzle.personal.focus}</h2>
                          <p>In the game you played <b>{puzzle.personal.played}</b>. Best move <b>{puzzle.personal.best}</b>.</p>
                          <p className="text-muted">{puzzle.personal.explanation}</p>
                          <Link className="inline-block pt-1 font-semibold text-gold" href={`/games/${puzzle.personal.gameId}?nodeId=${encodeURIComponent(puzzle.personal.nodeId)}`}>
                            Revisit the move →
                          </Link>
                        </div>
                      )}
                      {isPracticePuzzle ? (
                        <dl className={styles.stats}>
                          <div>
                            <dt>{puzzle.personal ? "Estimated rating" : puzzle.reviewDay ? "Puzzle rating" : "Village rating"}</dt>
                            <dd>{puzzle.lichessRating && <small>Lichess {puzzle.lichessRating}</small>}{puzzle.rating}</dd>
                          </div>
                          <div>
                            <dt>{puzzle.personal ? "Review depth" : "Total plays"}</dt>
                            <dd><small>{puzzle.personal ? `Move ${puzzle.personal.moveNumber}` : `ID: ${puzzle.id}`}</small>
                              {puzzle.personal?.depth ?? puzzle.plays.toLocaleString()}</dd>
                          </div>
                          <div><dt>Attempts</dt><dd>{attempts}</dd></div>
                          <div><dt>Hints used</dt><dd>{hintsUsed}</dd></div>
                        </dl>
                      ) : <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-background/55 p-3.5">
                        <div>
                          <p className="text-xs font-medium text-muted">
                            {puzzle.personal ? "Estimated rating" : "Puzzle rating"}
                          </p>

                          <p className="mt-1 font-mono text-2xl font-bold text-gold tabular-nums">
                            {puzzle.rating}
                          </p>
                          {puzzle.lichessRating && (
                            <p className="text-xs text-muted">Lichess {puzzle.lichessRating}</p>
                          )}
                        </div>

                        <div>
                          <p className="text-xs font-medium text-muted">
                            {puzzle.personal ? "Review depth" : "Total plays"}
                          </p>

                          <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                            {puzzle.personal?.depth ?? puzzle.plays.toLocaleString()}
                          </p>

                          <p className="mt-0.5 truncate font-mono text-xs text-muted">
                            {puzzle.personal ? `Move ${puzzle.personal.moveNumber}` : `ID: ${puzzle.id}`}
                          </p>
                        </div>
                      </div>}

                      <details
                        key={puzzle.id}
                        className={isPracticePuzzle ? styles.themes : "rounded-xl border border-border bg-background/55 p-3.5"}
                      >
                        <summary className="cursor-pointer text-sm font-semibold text-purple">
                          Puzzle themes ({puzzle.themes.length})
                          {isPracticePuzzle && <ChevronDown size={16} />}
                        </summary>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {puzzle.themes.map((theme) => (
                            <span
                              key={theme}
                              className="rounded-full border border-purple/25 bg-purple/10 px-2.5 py-1 text-xs font-medium text-purple"
                            >
                              {theme.replace(/([A-Z])/g, " $1")}
                            </span>
                          ))}
                        </div>
                      </details>

                      {!isPracticePuzzle && <div className="rounded-xl border border-border bg-background/55 p-3.5">
                        <h2 className="text-xs font-semibold text-muted">
                          This attempt
                        </h2>

                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <div className="rounded-lg bg-surface-elevated p-2.5">
                            <p className="text-xs text-muted">Attempts</p>

                            <p className="mt-1 text-lg font-bold">{attempts}</p>
                          </div>

                          <div className="rounded-lg bg-surface-elevated p-2.5">
                            <p className="text-xs text-muted">Hints used</p>

                            <p className="mt-1 text-lg font-bold">
                              {hintsUsed}
                            </p>
                          </div>
                        </div>
                      </div>}

                      {/* PRACTICE PUZZLE NAVIGATION */}

                      {isPracticePuzzle && (
                        <div className={styles.navigation}>
                          {!puzzle.reviewDay && <button
                            type="button"
                            disabled={!canGoToNextPuzzle}
                            onClick={() => {
                              if (!nextPracticeEntry || !canGoToNextPuzzle) {
                                return;
                              }

                              handlePracticePuzzle(nextPracticeEntry);
                            }}
                            className={styles.next}
                          >
                            {nextPracticeEntry
                              ? `Next Puzzle · House ${
                                  nextPracticeEntry.position + 1
                                }`
                              : "No Next Puzzle"}
                            <ArrowRight size={16} />
                          </button>}

                          {!puzzle.reviewDay && !canGoToNextPuzzle && nextPracticeEntry && (
                            <p className="text-center text-xs text-muted">
                              {practiceLeft === 0 ? "Your next puzzle unlocks at 8 PM." :
                                "Complete the current puzzle to unlock the next house."}
                            </p>
                          )}
                          <button type="button" onClick={() => {
                            clearTimers();
                            setError(null);
                            router.push(villageHref);
                          }}>
                            <MapPinned size={16} /> Back to Puzzle Village
                          </button>
                        </div>
                      )}
                    </div>
                  </aside>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// --------------------------------------------------
// PAGE SUSPENSE BOUNDARY
// --------------------------------------------------

export default function PuzzlesPage() {
  const { guest } = useGuest();
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center">
          <LoaderCircle className="animate-spin text-gold" size={32} />
        </div>
      }
    >
      {guest ? <GuestPuzzles /> : <PuzzlesPageContent />}
    </Suspense>
  );
}
