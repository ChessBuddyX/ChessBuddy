"use client";

import styles from "./Puzzles.module.css";
import axios from "axios";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  CalendarDays,
  MapPinned,
  Check,
  Eye,
  Lightbulb,
  LoaderCircle,
  Play,
  RotateCcw,
} from "lucide-react";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import ChessBoard, {
  type MoveAccuracy,
  type PromotionPiece,
} from "@/app/components/chess/ChessBoard";

import PracticeVillage from "@/app/components/puzzles/PracticeVillage";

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

// --------------------------------------------------
// MAIN PAGE CONTENT
// --------------------------------------------------

function PuzzlesPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const requestedTab: MainTab =
    searchParams.get("tab") === "practice" ? "practice" : "daily";

  const requestedLevel = searchParams.get("level");
  const villageHref = requestedLevel
    ? `/puzzles?tab=practice&level=${encodeURIComponent(requestedLevel)}`
    : "/puzzles?tab=practice";

  const activeTab: MainTab = requestedTab;

  const [activePuzzleKind, setActivePuzzleKind] = useState<PuzzleKind>("daily");

  const [puzzle, setPuzzle] = useState<PuzzleData | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingNext, setLoadingNext] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [practicePuzzles, setPracticePuzzles] = useState<PracticeBatchPuzzle[]>(
    [],
  );

  const [milestone, setMilestone] = useState<number | null>(null);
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
    activePuzzleKind === "practice" && !!puzzle && practicePuzzles.some(
      (entry) => entry.databaseId === puzzle._id,
    );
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

    const initialLastMove = data.lastMove ?? null;

    const initialAccuracy: MoveAccuracy | undefined = initialLastMove
      ? "Blunder"
      : undefined;

    chessRef.current = chess;
    solutionIndexRef.current = 0;

    lastValidMoveRef.current = initialLastMove;
    lastValidAccuracyRef.current = initialAccuracy;

    attemptsRef.current = data.progress?.attempts ?? 0;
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
      !alreadyCompleted &&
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

      const { data } = await axios.get<PuzzleData>("/api/puzzles/daily");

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
      const { data } = await axios.get<PracticeBatchResponse>("/api/puzzles/next", {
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

      setLevelInfo({ batchNumber, currentLevel, levelCount, puzzleRating, lockedRatings });
      setPracticePuzzles(puzzles);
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
      } else if (index === firstUncompletedIndex) {
        houseStatus = "unlocked";
      } else {
        houseStatus = "locked";
      }

      return {
        puzzleId: entry.databaseId,
        position: houseOffset + index,
        status: houseStatus,
        rating: entry.rating,
        themes: entry.themes,
      };
    });
  })();

  // --------------------------------------------------
  // NEXT PRACTICE PUZZLE
  // --------------------------------------------------

  const currentPracticeIndex = practicePuzzles.findIndex(
    (entry) => entry.databaseId === puzzle?._id,
  );

  const nextPracticeEntry =
    currentPracticeIndex >= 0
      ? (villageEntries[currentPracticeIndex + 1] ?? null)
      : null;

  const canGoToNextPuzzle =
    nextPracticeEntry !== null && nextPracticeEntry.status !== "locked";

  // --------------------------------------------------
  // SELECT PRACTICE HOUSE
  // --------------------------------------------------

  const handlePracticePuzzle = useCallback(
    (entry: VillagePuzzle) => {
      if (entry.status === "locked") return;

      const selected = practicePuzzles.find(
        (item) => item.databaseId === entry.puzzleId,
      );

      if (!selected) return;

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
      const { data } = await axios.post<DailyCompleteResponse>(
        "/api/puzzles/daily/complete",
        {
          puzzleId: completedPuzzleId,
          moves: puzzle.solution,
        },
      );

      if (
        !data.success ||
        !(data.solved || data.alreadyCompleted) ||
        !data.progress.completed
      ) {
        throw new Error(data.message || "Daily completion was not confirmed.");
      }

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

      setStatus("Puzzle solved, but saving failed. Please try again.");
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

    completionSubmittedRef.current = true;

    try {
      const { data } = await axios.post<PuzzleCompleteResponse>(
        `/api/puzzles/${completedPuzzleId}/complete`,
        {
          moves: puzzle.solution,
        },
      );

      if (!data.success || !data.solved) {
        throw new Error(data.message || "Puzzle completion was not confirmed.");
      }

      const completedAt =
        data.progress?.completedAt ?? new Date().toISOString();

      setPuzzleCompleted(true);

      if (data.milestone) setMilestone(data.milestone);
      setPracticePuzzles((current) =>
        current.map((entry) =>
          entry.databaseId === completedPuzzleId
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
  }, [puzzle, puzzleCompleted]);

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

    const initialAccuracy: MoveAccuracy | undefined = initialLastMove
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
  }, [clearTimers, puzzle, puzzleOutcome]);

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

      if (!puzzleCompleted) {
        attemptsRef.current += 1;
        setAttempts(attemptsRef.current);
      }

      const isCorrect = playedUci === expectedMove;

      if (!isCorrect) {
        setPosition(tempChess.fen());
        setLastMove({ from, to });
        setMoveAccuracy("Blunder");

        setHasWrongMove(true);
        setHintLevel("none");
        setStatus("Incorrect move. Click Retry to try again.");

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
      {milestone && (
        <dialog
          ref={(element) => { if (element && !element.open) element.showModal(); }}
          onCancel={() => setMilestone(null)}
          aria-labelledby="milestone-title"
          className={styles.milestone}
        >
          <p className="text-xs font-bold uppercase tracking-widest text-gold">All 10 houses complete</p>
          <h2 id="milestone-title" className="mt-4 text-xl font-bold">
            You reached a puzzle rating of
            <strong className="block text-6xl text-gold">{milestone}</strong>
          </h2>
          <button type="button" className="mt-6 rounded-lg bg-purple px-5 py-3 font-semibold text-white"
            onClick={() => {
              setMilestone(null);
              router.push("/puzzles?tab=practice");
              if (village) void fetchPracticeVillage();
            }}>
            Back to Puzzle Village
          </button>
        </dialog>
      )}
        <header className={styles.header}>
          <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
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
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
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
                        {isDailyPuzzle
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
                    className={styles.controls}
                  >
                    <div className="shrink-0 border-b border-border p-4">
                      {isPracticeBoard && currentPracticeIndex >= 0 && (
                        <p className="mb-3 hidden text-sm font-semibold text-gold lg:block">
                          Level {level} · House {houseOffset + currentPracticeIndex + 1}
                        </p>
                      )}
                      <div className="rounded-xl bg-background px-4 py-3">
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
                          className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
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

                      <div className="mt-3 grid grid-cols-2 gap-2">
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

                        <button
                          type="button"
                          onClick={handleHint}
                          disabled={!canHint}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-xs font-semibold text-purple transition hover:border-purple/45 hover:bg-purple/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Lightbulb size={14} />
                          Hint
                        </button>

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

                    <div className="space-y-3 p-4">
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-background/55 p-3.5">
                        <div>
                          <p className="text-xs font-medium text-muted">
                            {isPracticePuzzle ? "Village rating" : "Puzzle rating"}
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
                            Total plays
                          </p>

                          <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                            {puzzle.plays.toLocaleString()}
                          </p>

                          <p className="mt-0.5 truncate font-mono text-xs text-muted">
                            ID: {puzzle.id}
                          </p>
                        </div>
                      </div>

                      <details
                        key={puzzle.id}
                        className="rounded-xl border border-border bg-background/55 p-3.5"
                      >
                        <summary className="cursor-pointer text-sm font-semibold text-purple">
                          Puzzle themes ({puzzle.themes.length})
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

                      <div className="rounded-xl border border-border bg-background/55 p-3.5">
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
                      </div>

                      {/* PRACTICE PUZZLE NAVIGATION */}

                      {isPracticePuzzle && (
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              clearTimers();
                              setError(null);
                              router.push(villageHref);
                            }}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-purple/30 bg-purple/10 px-3 py-2.5 text-xs font-semibold text-purple-200 transition hover:bg-purple/20"
                          >
                            <ArrowLeft size={13} />
                            Back to Puzzle Village
                          </button>

                          <button
                            type="button"
                            disabled={!canGoToNextPuzzle}
                            onClick={() => {
                              if (!nextPracticeEntry || !canGoToNextPuzzle) {
                                return;
                              }

                              handlePracticePuzzle(nextPracticeEntry);
                            }}
                            className="flex w-full items-center justify-center gap-2 rounded-lg border border-gold/30 bg-gold/10 px-3 py-2.5 text-xs font-semibold text-gold transition hover:border-gold/50 hover:bg-gold/20 disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-elevated disabled:text-muted disabled:opacity-60"
                          >
                            <Play size={13} />

                            {nextPracticeEntry
                              ? `Next Puzzle · House ${
                                  nextPracticeEntry.position + 1
                                }`
                              : "No Next Puzzle"}
                          </button>

                          {!canGoToNextPuzzle && nextPracticeEntry && (
                            <p className="text-center text-xs text-muted">
                              Complete the current journey puzzle to unlock the
                              next house.
                            </p>
                          )}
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
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center">
          <LoaderCircle className="animate-spin text-gold" size={32} />
        </div>
      }
    >
      <PuzzlesPageContent />
    </Suspense>
  );
}
