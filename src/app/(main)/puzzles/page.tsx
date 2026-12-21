
"use client";

import axios from "axios";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  Check,
  Crown,
  Eye,
  House,
  Lightbulb,
  LoaderCircle,
  Lock,
  Play,
  Puzzle,
  RotateCcw,
  Sparkles,
  Star,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import ChessBoard, {
  type MoveAccuracy,
  type PromotionPiece,
} from "@/app/components/chess/ChessBoard";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface PuzzleProgress {
  completed: boolean;
  attempts: number;
  hintsUsed: number;
  completedAt: string | null;
}

interface PuzzleData {
  id: string;
  _id?: string;
  databaseId?: string;
  initialFen?: string;
  fen: string;
  rating: number;
  themes: string[];
  plays: number;
  solution: string[];
  initialPly: number;
  lastMove?: { from: string; to: string } | null;
  progress?: PuzzleProgress;
}

interface PracticeBatchPuzzle extends Omit<PuzzleData, "progress"> {
  databaseId: string;
  completed: boolean;
  completedAt: string | null;
}

interface PracticeBatchResponse {
  batchNumber: number;
  puzzles: PracticeBatchPuzzle[];
}

interface DailyCompleteResponse {
  success: boolean;
  solved: boolean;
  alreadyCompleted: boolean;
  message: string;
  progress: {
    completed: boolean;
    completedAt: string | null;
  };
}

interface PuzzleCompleteResponse {
  success: boolean;
  solved: boolean;
  message: string;
}

type PuzzleKind = "daily" | "practice";
type HintLevel = "none" | "piece" | "move";
type PuzzleOutcome =
  | "playing"
  | "playing-solution"
  | "solved"
  | "solution";
type MainTab = "daily" | "practice";

type VillageStatus = "locked" | "unlocked" | "completed";

interface VillagePuzzle {
  puzzleId: string;
  position: number;
  status: VillageStatus;
  rating: number;
  themes: string[];
}

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function normalizePuzzle(data: PuzzleData): PuzzleData {
  return {
    ...data,
    _id: data._id ?? data.databaseId,
  };
}

function normalizeBatchPuzzle(
  data: PracticeBatchPuzzle,
): PuzzleData {
  return {
    id: data.id,
    _id: data.databaseId,
    databaseId: data.databaseId,
    initialFen: data.initialFen,
    fen: data.fen,
    rating: data.rating,
    themes: data.themes,
    plays: data.plays,
    solution: data.solution,
    initialPly: data.initialPly,
    lastMove: data.lastMove,
    progress: {
      completed: data.completed,
      attempts: 0,
      hintsUsed: 0,
      completedAt: data.completedAt,
    },
  };
}

const PUZZLE_PIECE_VALUE: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function getSideMaterialDiff(
  game: Chess,
  color: "w" | "b",
): number {
  let diff = 0;

  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece) continue;

      const value = PUZZLE_PIECE_VALUE[piece.type] ?? 0;

      diff += piece.color === color ? value : -value;
    }
  }

  return diff;
}

function classifyPuzzleMove(
  fenBeforeMove: string,
  remainingSolution: string[],
): MoveAccuracy {
  if (remainingSolution.length < 2) {
    return "Best";
  }

  let sim: Chess;

  try {
    sim = new Chess(fenBeforeMove);
  } catch {
    return "Best";
  }

  const mover = sim.turn();
  const beforeDiff = getSideMaterialDiff(sim, mover);

  const firstUci = remainingSolution[0];
  const targetSquare = firstUci.slice(2, 4);

  let gainedByPlayed = 0;
  let lostOnReply = 0;
  let settledDiff: number | null = null;

  const limit = Math.min(remainingSolution.length, 8);

  for (let i = 0; i < limit; i++) {
    const uci = remainingSolution[i];

    try {
      const move = sim.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4]
          ? { promotion: uci[4] as PromotionPiece }
          : {}),
      });

      if (i === 0 && move.captured) {
        gainedByPlayed =
          PUZZLE_PIECE_VALUE[move.captured] ?? 0;
      }

      if (
        i === 1 &&
        move.captured &&
        move.to === targetSquare
      ) {
        lostOnReply =
          PUZZLE_PIECE_VALUE[move.captured] ?? 0;
      }

      if (i >= 1 && !move.captured) {
        settledDiff = getSideMaterialDiff(sim, mover);
      }
    } catch {
      break;
    }
  }

  const materialSacrifice =
    settledDiff !== null &&
    beforeDiff - settledDiff >= 2;

  const tacticalSacrifice =
    lostOnReply >= 3 &&
    lostOnReply - gainedByPlayed >= 2;

  return materialSacrifice || tacticalSacrifice
    ? "Brilliant"
    : "Best";
}

// --------------------------------------------------
// VILLAGE HOUSE
// --------------------------------------------------

function PuzzleHouse({
  entry,
  active,
  onClick,
}: {
  entry: VillagePuzzle;
  active: boolean;
  onClick: () => void;
}) {
  const completed = entry.status === "completed";
  const locked = entry.status === "locked";

  const roofColor = completed
    ? "from-emerald-400 to-emerald-700"
    : active
      ? "from-amber-300 to-amber-600"
      : "from-[#c5a6ff] to-[#7650ad]";

  const wallColor = completed
    ? "from-[#28785a] to-[#164735]"
    : active
      ? "from-[#8b6a3c] to-[#49351f]"
      : "from-[#61477f] to-[#30213f]";

  return (
    <button
      type="button"
      disabled={locked}
      onClick={onClick}
      aria-label={`House ${entry.position + 1}, ${entry.status}`}
      className="group relative flex w-36 shrink-0 flex-col items-center disabled:cursor-not-allowed"
    >
      <div
        className={`relative h-32 w-32 transition duration-300 ${
          locked
            ? "opacity-40 grayscale"
            : "group-hover:-translate-y-1 group-hover:scale-105"
        }`}
        style={{ perspective: "700px" }}
      >
        <div className="absolute bottom-1 left-5 h-6 w-28 rounded-full bg-black/40 blur-md" />

        <div
          className="absolute bottom-5 left-7 z-10 h-5 w-24 bg-[#21182d]"
          style={{
            transform: "skewY(-7deg)",
            boxShadow: "7px 7px 0 rgba(0,0,0,.3)",
          }}
        />

        <div
          className={`absolute bottom-7 left-7 z-10 h-17.5 w-12 bg-linear-to-br ${wallColor}`}
          style={{
            clipPath:
              "polygon(0 0, 100% 12%, 100% 100%, 0 85%)",
          }}
        />

        <div
          className={`absolute bottom-7 left-19 z-10 h-17.5 w-13 bg-linear-to-br ${wallColor}`}
          style={{
            clipPath:
              "polygon(0 10%, 100% 0, 100% 85%, 0 100%)",
            boxShadow: "5px 5px 0 rgba(0,0,0,.22)",
          }}
        >
          <div className="absolute left-2 top-5 h-6 w-4 border-2 border-[#e9d6aa]/60 bg-[#facc15]/35 shadow-[0_0_12px_rgba(250,204,21,.2)]" />

          <div className="absolute right-2 top-4 h-6 w-4 border-2 border-[#e9d6aa]/60 bg-[#facc15]/35 shadow-[0_0_12px_rgba(250,204,21,.2)]" />

          <div className="absolute bottom-0 left-4.25 h-9 w-5 rounded-t-md border border-white/20 bg-[#21172d]">
            <div className="absolute right-1 top-4 h-1 w-1 rounded-full bg-amber-300" />
          </div>
        </div>

        <div
          className={`absolute left-5 top-5 z-20 h-16 w-17.5 bg-linear-to-br ${roofColor}`}
          style={{
            clipPath: "polygon(50% 0, 100% 100%, 0 100%)",
            transform: "rotate(-2deg)",
            filter:
              "drop-shadow(0 5px 4px rgba(0,0,0,.4))",
          }}
        />

        <div
          className={`absolute left-17.5 top-5 z-20 h-16 w-16.25 bg-linear-to-br ${roofColor}`}
          style={{
            clipPath: "polygon(0 0, 100% 100%, 0 100%)",
            filter:
              "brightness(.78) drop-shadow(0 5px 4px rgba(0,0,0,.3))",
          }}
        />

        <div className="absolute right-8 top-7 z-10 h-8 w-4 bg-[#46304e] shadow-md">
          <div className="h-1 w-full bg-white/20" />
        </div>

        <div className="absolute right-0 top-0 z-40 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#171020] shadow-lg">
          {locked ? (
            <Lock size={12} className="text-white/50" />
          ) : completed ? (
            <Check size={15} className="text-emerald-400" />
          ) : (
            <Star
              size={13}
              className="fill-amber-300 text-amber-300"
            />
          )}
        </div>

        {active && (
          <>
            <div className="absolute -inset-3 z-0 rounded-full bg-amber-300/10 blur-xl" />

            <div className="absolute -bottom-2 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-300/40 bg-[#332514] px-2.5 py-1 text-[8px] font-bold uppercase tracking-widest text-amber-300 shadow-lg">
              Current puzzle
            </div>
          </>
        )}
      </div>

      <div className="mt-2 text-center">
        <p className="text-xs font-bold text-[#f7f0e5]">
          House {entry.position + 1}
        </p>

        <p className="mt-0.5 text-[10px] text-white/45">
          {completed
            ? "Completed"
            : locked
              ? "Locked"
              : "Ready to play"}
        </p>

        {entry.rating > 0 && (
          <p className="mt-0.5 text-[10px] font-semibold text-amber-300">
            {entry.rating} rating
          </p>
        )}
      </div>
    </button>
  );
}

// --------------------------------------------------
// PRACTICE VILLAGE
// --------------------------------------------------

function PracticeVillage({
  puzzles,
  batchNumber,
  loading,
  error,
  onSelect,
  onRetry,
}: {
  puzzles: VillagePuzzle[];
  batchNumber: number;
  loading: boolean;
  error: string | null;
  onSelect: (entry: VillagePuzzle) => void;
  onRetry: () => void;
}) {
  const completedCount = puzzles.filter(
    (entry) => entry.status === "completed",
  ).length;

  const currentEntry = puzzles.find(
    (entry) => entry.status === "unlocked",
  );

  const progress = puzzles.length
    ? (completedCount / puzzles.length) * 100
    : 0;

  const worldHeight = Math.max(puzzles.length * 205 + 150, 600);

  const roadPath = [
    "M260 35",
    ...puzzles.map((_, index) => {
      const y = 135 + index * 205;
      const x = index % 2 === 0 ? 115 : 405;
      const previousX = index % 2 === 0 ? 405 : 115;

      return `C ${previousX} ${y - 90}, ${x} ${y - 90}, ${x} ${y}`;
    }),
  ].join(" ");

  return (
    <div className="flex min-h-168 flex-col rounded-2xl border border-white/8 bg-[#100b19] shadow-2xl shadow-black/20 lg:h-full lg:min-h-0 lg:overflow-hidden">
      <div className="relative shrink-0 overflow-hidden border-b border-white/8 px-4 py-3 sm:px-5">
        <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-1.5 text-amber-300">
              <Sparkles size={12} />
              <span className="text-[9px] font-bold uppercase tracking-[0.2em]">
                ChessBuddy Adventure
              </span>
            </div>

            <h2 className="text-lg font-bold tracking-tight text-[#f7f0e5] sm:text-xl">
              Puzzle Village
            </h2>

            <p className="mt-0.5 text-[10px] text-white/45 sm:text-xs">
              Complete all 10 houses to finish this adventure.
            </p>
          </div>

          <div className="shrink-0 rounded-xl border border-white/10 bg-white/4 px-3 py-2">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/40">
              Batch {batchNumber || 1}
            </p>

            <p className="mt-0.5 text-lg font-bold tabular-nums text-amber-300">
              {completedCount}
              <span className="text-xs font-medium text-white/35">
                {" "}/ 10
              </span>
            </p>
          </div>
        </div>

        <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full rounded-full bg-linear-to-r from-[#9870d1] via-[#c0a0ff] to-[#facc15] transition-all duration-700"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-1 flex justify-between text-[8px] text-white/35">
          <span>{completedCount} houses completed</span>
          <span>{Math.round(progress)}%</span>
        </div>
      </div>

      <div
        className="relative flex-1 px-3 py-6 sm:px-6 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, #39264c 0%, #21162f 35%, #151020 75%, #100b19 100%)",
        }}
      >
        {loading ? (
          <div className="flex min-h-full items-center justify-center">
            <LoaderCircle
              className="animate-spin text-amber-300"
              size={30}
            />
          </div>
        ) : error ? (
          <div className="flex min-h-full flex-col items-center justify-center text-center">
            <House size={32} className="text-purple-300" />

            <p className="mt-3 text-xs text-red-400">
              {error}
            </p>

            <button
              type="button"
              onClick={onRetry}
              className="mt-4 rounded-xl border border-white/10 bg-white/6 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              Try again
            </button>
          </div>
        ) : puzzles.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center text-center">
            <div className="rounded-2xl border border-purple-300/20 bg-purple-300/8 p-4">
              <House size={32} className="text-purple-200" />
            </div>

            <h3 className="mt-4 text-base font-bold text-[#f7f0e5]">
              Your village is waiting
            </h3>

            <p className="mt-2 max-w-xs text-[11px] leading-relaxed text-white/45">
              Your next set of puzzle houses will appear here.
            </p>

            <button
              type="button"
              onClick={onRetry}
              className="mt-4 rounded-xl bg-purple-500/20 px-4 py-2 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/30"
            >
              Load village
            </button>
          </div>
        ) : (
          <div
            className="relative mx-auto flex max-w-130 flex-col items-center"
            style={{ minHeight: `${worldHeight}px` }}
          >
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox={`0 0 520 ${worldHeight}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d={roadPath}
                fill="none"
                stroke="#090710"
                strokeWidth="43"
                strokeLinecap="round"
                opacity=".25"
              />

              <path
                d={roadPath}
                fill="none"
                stroke="#d6b782"
                strokeWidth="30"
                strokeLinecap="round"
                opacity=".16"
              />

              <path
                d={roadPath}
                fill="none"
                stroke="#e7c996"
                strokeWidth="2"
                strokeDasharray="5 12"
                strokeLinecap="round"
                opacity=".55"
              />
            </svg>

            <div className="relative z-10 mb-10 flex flex-col items-center">
              <div className="rounded-full border border-amber-300/30 bg-amber-300/10 p-3 shadow-lg shadow-amber-900/20">
                <Crown size={21} className="text-amber-300" />
              </div>

              <p className="mt-2 text-[8px] font-bold uppercase tracking-[0.22em] text-amber-300">
                Start your adventure
              </p>
            </div>

            {puzzles.map((entry, index) => {
              const active =
                currentEntry?.puzzleId === entry.puzzleId;

              const left = index % 2 === 0;

              return (
                <div
                  key={entry.puzzleId}
                  className={`relative z-10 mb-16 flex w-full ${
                    left
                      ? "justify-start pl-1 sm:pl-5"
                      : "justify-end pr-1 sm:pr-5"
                  }`}
                >
                  <PuzzleHouse
                    entry={entry}
                    active={active}
                    onClick={() => onSelect(entry)}
                  />
                </div>
              );
            })}

            <div className="relative z-10 mt-1 flex flex-col items-center">
              <div className="rounded-full border border-purple-300/25 bg-purple-300/10 p-3">
                <Star size={20} className="text-purple-200" />
              </div>

              <p className="mt-2 text-[8px] font-bold uppercase tracking-[0.2em] text-purple-200">
                More adventures ahead
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/8 px-4 py-2.5">
        <div className="flex items-center gap-1.5 text-[9px] text-white/50">
          <Check size={11} className="text-emerald-400" />
          Completed
        </div>

        <div className="flex items-center gap-1.5 text-[9px] text-white/50">
          <Star size={11} className="text-amber-300" />
          Current
        </div>

        <div className="flex items-center gap-1.5 text-[9px] text-white/50">
          <Lock size={11} className="text-white/40" />
          Locked
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------
// MAIN PAGE
// --------------------------------------------------

export default function PuzzlesPage() {
  const [activeTab, setActiveTab] = useState<MainTab>("daily");

  const [activePuzzleKind, setActivePuzzleKind] =
    useState<PuzzleKind>("daily");

  const [puzzle, setPuzzle] = useState<PuzzleData | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingNext, setLoadingNext] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [practicePuzzles, setPracticePuzzles] = useState<
    PracticeBatchPuzzle[]
  >([]);

  const [batchNumber, setBatchNumber] = useState(1);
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

  const [moveAccuracy, setMoveAccuracy] = useState<
    MoveAccuracy | undefined
  >(undefined);

  const [hasWrongMove, setHasWrongMove] = useState(false);
  const [isWaitingOpponent, setIsWaitingOpponent] = useState(false);
  const [hintLevel, setHintLevel] = useState<HintLevel>("none");

  const [puzzleOutcome, setPuzzleOutcome] =
    useState<PuzzleOutcome>("playing");

  // --------------------------------------------------
  // REFS
  // --------------------------------------------------

  const chessRef = useRef<Chess | null>(null);
  const solutionIndexRef = useRef(0);

  const lastValidMoveRef = useRef<{
    from: string;
    to: string;
  } | null>(null);

  const lastValidAccuracyRef = useRef<MoveAccuracy | undefined>(
    undefined,
  );

  const replyTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const solutionTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const completionSubmittedRef = useRef(false);
  const attemptsRef = useRef(0);
  const hintsRef = useRef(0);

  const activePuzzleKindRef = useRef<PuzzleKind>("daily");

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

    const initialAccuracy: MoveAccuracy | undefined =
      initialLastMove ? "Blunder" : undefined;

    chessRef.current = chess;
    solutionIndexRef.current = 0;

    lastValidMoveRef.current = initialLastMove;
    lastValidAccuracyRef.current = initialAccuracy;

    attemptsRef.current = data.progress?.attempts ?? 0;
    hintsRef.current = data.progress?.hintsUsed ?? 0;

    setAttempts(attemptsRef.current);
    setHintsUsed(hintsRef.current);

    setPuzzleCompleted(data.progress?.completed ?? false);

    completionSubmittedRef.current =
      data.progress?.completed ?? false;

    setPuzzle(data);

    setSolutionStep(0);
    setLastMove(initialLastMove);
    setMoveAccuracy(initialAccuracy);

    setHasWrongMove(false);
    setHintLevel("none");

    const canAnimateOpeningMove =
      !data.progress?.completed &&
      Boolean(data.initialFen) &&
      Boolean(initialLastMove) &&
      data.initialFen !== data.fen;

    setPuzzleOutcome(
      data.progress?.completed ? "solved" : "playing",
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
      data.progress?.completed
        ? "Puzzle already completed!"
        : "Find the best move.",
    );
  }, []);

  // --------------------------------------------------
  // DAILY PUZZLE
  // --------------------------------------------------

  const fetchDailyPuzzle = useCallback(async () => {
    try {
      clearTimers();
      changePuzzleKind("daily");

      setLoading(true);
      setError(null);

      const { data } = await axios.get<PuzzleData>(
        "/api/puzzles/daily",
      );

      applyLoadedPuzzle(data);
    } catch {
      setError("Couldn't load today's puzzle. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [applyLoadedPuzzle, changePuzzleKind, clearTimers]);

  // --------------------------------------------------
  // LOAD PRACTICE VILLAGE
  // --------------------------------------------------

  const fetchPracticeVillage = useCallback(async () => {
    try {
      clearTimers();

      setVillageLoading(true);
      setVillageError(null);

      const { data } =
        await axios.get<PracticeBatchResponse>(
          "/api/puzzles/next",
        );

      if (!Array.isArray(data.puzzles)) {
        throw new Error("Invalid practice batch response.");
      }

      if (data.puzzles.length !== 10) {
        throw new Error(
          "The practice batch must contain exactly 10 puzzles.",
        );
      }

      setBatchNumber(data.batchNumber);
      setPracticePuzzles(data.puzzles);
    } catch (loadError) {
      console.error("Unable to load practice village:", loadError);
      setVillageError(
        "Couldn't load your practice village. Please try again.",
      );
    } finally {
      setVillageLoading(false);
    }
  }, [clearTimers]);

  // --------------------------------------------------
  // DERIVE VILLAGE HOUSES
  // --------------------------------------------------

  const villageEntries: VillagePuzzle[] = (() => {
    let nextUnlocked = true;

    return practicePuzzles.map((entry, index) => {
      let houseStatus: VillageStatus;

      if (entry.completed) {
        houseStatus = "completed";
      } else if (nextUnlocked) {
        houseStatus = "unlocked";
        nextUnlocked = false;
      } else {
        houseStatus = "locked";
      }

      return {
        puzzleId: entry.databaseId,
        position: index,
        status: houseStatus,
        rating: entry.rating,
        themes: entry.themes,
      };
    });
  })();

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

      clearTimers();
      changePuzzleKind("practice");

      setLoadingNext(true);
      setError(null);

      try {
        const loadedPuzzle = normalizeBatchPuzzle(selected);

        applyLoadedPuzzle(loadedPuzzle);
        setActiveTab("daily");
      } catch (loadError) {
        console.error("Unable to open practice puzzle:", loadError);
        setError("Couldn't open this puzzle.");
        setActiveTab("daily");
      } finally {
        setLoadingNext(false);
      }
    },
    [
      applyLoadedPuzzle,
      changePuzzleKind,
      clearTimers,
      practicePuzzles,
    ],
  );

  // --------------------------------------------------
  // SAVE DAILY COMPLETION
  // --------------------------------------------------

  const saveDailyCompletion = useCallback(async () => {
    if (
      !puzzle ||
      puzzleCompleted ||
      completionSubmittedRef.current ||
      !puzzle._id
    ) {
      return;
    }

    completionSubmittedRef.current = true;

    try {
      const { data } = await axios.post<DailyCompleteResponse>(
        "/api/puzzles/daily/complete",
        {
          puzzleId: puzzle._id,
          moves: puzzle.solution,
        },
      );

      if (
        !data.success ||
        !data.solved ||
        !data.progress.completed
      ) {
        throw new Error(
          "Daily puzzle completion was not confirmed.",
        );
      }

      setPuzzleCompleted(true);

      setPuzzle((currentPuzzle) => {
        if (!currentPuzzle || currentPuzzle._id !== puzzle._id) {
          return currentPuzzle;
        }

        return {
          ...currentPuzzle,
          progress: {
            completed: true,
            attempts: attemptsRef.current,
            hintsUsed: hintsRef.current,
            completedAt: data.progress.completedAt,
          },
        };
      });

      setStatus(
        data.alreadyCompleted
          ? "Daily puzzle already completed!"
          : "Daily puzzle completed!",
      );
    } catch (saveError) {
      completionSubmittedRef.current = false;

      console.error(
        "Unable to save daily puzzle completion:",
        saveError,
      );

      setStatus(
        "Puzzle solved, but saving failed. Please try again.",
      );
    }
  }, [puzzle, puzzleCompleted]);

  // --------------------------------------------------
  // SAVE PRACTICE COMPLETION
  // --------------------------------------------------

  const savePracticeCompletion = useCallback(async () => {
    if (
      !puzzle ||
      !puzzle._id ||
      completionSubmittedRef.current
    ) {
      return;
    }

    completionSubmittedRef.current = true;

    try {
      const { data } = await axios.post<PuzzleCompleteResponse>(
        `/api/puzzles/${puzzle._id}/complete`,
        {
          moves: puzzle.solution,
        },
      );

      if (!data.success || !data.solved) {
        throw new Error(
          data.message || "Puzzle completion was not confirmed.",
        );
      }

      const completedAt = new Date().toISOString();

      setPuzzleCompleted(true);

      setPracticePuzzles((current) =>
        current.map((entry) =>
          entry.databaseId === puzzle._id
            ? {
                ...entry,
                completed: true,
                completedAt,
              }
            : entry,
        ),
      );

      setPuzzle((currentPuzzle) => {
        if (!currentPuzzle || currentPuzzle._id !== puzzle._id) {
          return currentPuzzle;
        }

        return {
          ...currentPuzzle,
          progress: {
            completed: true,
            attempts: attemptsRef.current,
            hintsUsed: hintsRef.current,
            completedAt,
          },
        };
      });

      setStatus("Puzzle solved! Your progress has been saved.");
    } catch (saveError) {
      completionSubmittedRef.current = false;

      console.error(
        "Unable to save practice puzzle completion:",
        saveError,
      );

      setStatus(
        "Puzzle solved, but saving failed. Please try again.",
      );
    }
  }, [puzzle]);

  // --------------------------------------------------
  // INITIAL LOAD
  // --------------------------------------------------

  useEffect(() => {
    const initialLoadTimer = window.setTimeout(() => {
      void fetchDailyPuzzle();
    }, 0);

    return () => {
      window.clearTimeout(initialLoadTimer);
      clearTimers();
    };
  }, [fetchDailyPuzzle, clearTimers]);

  // --------------------------------------------------
  // RETRY
  // --------------------------------------------------

  const handleRetry = useCallback(() => {
    if (!puzzle || !chessRef.current || puzzleCompleted) return;

    clearTimers();

    setIsWaitingOpponent(false);
    setHintLevel("none");

    if (hasWrongMove) {
      setPosition(chessRef.current.fen());
      setLastMove(lastValidMoveRef.current);
      setMoveAccuracy(lastValidAccuracyRef.current);

      setHasWrongMove(false);
      setStatus("Find the best move.");

      return;
    }

    const freshChess = new Chess(puzzle.fen);
    const initialLastMove = puzzle.lastMove ?? null;

    const initialAccuracy: MoveAccuracy | undefined =
      initialLastMove ? "Blunder" : undefined;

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
    setStatus("Find the best move.");
  }, [clearTimers, hasWrongMove, puzzle, puzzleCompleted]);

  // --------------------------------------------------
  // HINT
  // --------------------------------------------------

  const handleHint = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome !== "playing" ||
      isWaitingOpponent ||
      puzzleCompleted
    ) {
      return;
    }

    if (hasWrongMove) {
      setPosition(chessRef.current.fen());
      setLastMove(lastValidMoveRef.current);
      setMoveAccuracy(lastValidAccuracyRef.current);
      setHasWrongMove(false);
    }

    hintsRef.current += 1;

    setHintsUsed(hintsRef.current);
    setHintLevel("piece");
    setStatus("Hint: Move the highlighted piece.");
  }, [
    hasWrongMove,
    isWaitingOpponent,
    puzzle,
    puzzleCompleted,
    puzzleOutcome,
  ]);

  const handleRevealMove = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleOutcome !== "playing" ||
      isWaitingOpponent ||
      hintLevel !== "piece" ||
      puzzleCompleted
    ) {
      return;
    }

    setHintLevel("move");
    setStatus("Move revealed. Play it on the board.");
  }, [
    hintLevel,
    isWaitingOpponent,
    puzzle,
    puzzleCompleted,
    puzzleOutcome,
  ]);

  // --------------------------------------------------
  // SHOW SOLUTION
  // --------------------------------------------------

  const handleShowSolution = useCallback(() => {
    if (
      !puzzle ||
      !chessRef.current ||
      puzzleCompleted ||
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
        const promotion = moveUci[4] as
          | PromotionPiece
          | undefined;

        const fenBeforeMove = chess.fen();

        chess.move({
          from,
          to,
          ...(promotion ? { promotion } : {}),
        });

        const played = { from, to };

        const isFinal =
          nextIndex + 1 >= puzzle.solution.length;

        const isPlayerTurn = nextIndex % 2 === 0;

        const accuracy: MoveAccuracy = isPlayerTurn
          ? classifyPuzzleMove(
              fenBeforeMove,
              puzzle.solution.slice(nextIndex),
            )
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

        solutionTimerRef.current = setTimeout(
          playNextSolutionMove,
          650,
        );
      } catch {
        setPuzzleOutcome("playing");
        setStatus("Unable to play the remaining solution.");
        solutionTimerRef.current = null;
      }
    };

    solutionTimerRef.current = setTimeout(
      playNextSolutionMove,
      150,
    );
  }, [clearTimers, puzzle, puzzleCompleted, puzzleOutcome]);

  // --------------------------------------------------
  // COMPLETE PUZZLE
  // --------------------------------------------------

  const finishPuzzle = useCallback(
    (finalAttempts: number) => {
      if (completionSubmittedRef.current) return;

      setPuzzleOutcome("solved");
      setStatus("Puzzle solved!");

      if (activePuzzleKindRef.current === "daily") {
        void saveDailyCompletion();
        return;
      }

      if (activePuzzleKindRef.current === "practice") {
        void savePracticeCompletion();
      }
    },
    [saveDailyCompletion, savePracticeCompletion],
  );

  // --------------------------------------------------
  // MOVE VALIDATION
  // --------------------------------------------------

  const handlePieceDrop = useCallback(
    (
      from: string,
      to: string,
      promotion: PromotionPiece = "q",
    ): boolean => {
      if (
        !puzzle ||
        !chessRef.current ||
        puzzleOutcome !== "playing" ||
        hasWrongMove ||
        isWaitingOpponent ||
        puzzleCompleted
      ) {
        return false;
      }

      const expectedMove =
        puzzle.solution[solutionIndexRef.current];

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

      attemptsRef.current += 1;
      setAttempts(attemptsRef.current);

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
        finishPuzzle(attemptsRef.current);
        return true;
      }

      setIsWaitingOpponent(true);
      setStatus("Correct! Opponent is responding...");

      const opponentMove =
        puzzle.solution[solutionIndexRef.current];

      if (!opponentMove) {
        finishPuzzle(attemptsRef.current);
        setIsWaitingOpponent(false);
        return true;
      }

      replyTimerRef.current = setTimeout(() => {
        try {
          const oppFrom = opponentMove.slice(0, 2);
          const oppTo = opponentMove.slice(2, 4);

          const oppPromotion = opponentMove[4] as
            | PromotionPiece
            | undefined;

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

          if (
            solutionIndexRef.current >= puzzle.solution.length
          ) {
            finishPuzzle(attemptsRef.current);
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
      puzzleCompleted,
      puzzleOutcome,
    ],
  );

  // --------------------------------------------------
  // DERIVED STATE
  // --------------------------------------------------

  const orientation =
    puzzle?.fen.split(" ")[1] === "w" ? "white" : "black";

  const currentExpectedMove = puzzle?.solution[solutionStep];

  const hintSquares =
    puzzleOutcome === "playing" &&
    currentExpectedMove &&
    hintLevel !== "none"
      ? {
          from: currentExpectedMove.slice(0, 2),
          ...(hintLevel === "move"
            ? { to: currentExpectedMove.slice(2, 4) }
            : {}),
        }
      : null;

  const revealedArrow =
    puzzleOutcome === "playing" &&
    currentExpectedMove &&
    hintLevel === "move"
      ? currentExpectedMove
      : undefined;

  const isPlayingSolution =
    puzzleOutcome === "playing-solution";

  const isFinished =
    puzzleOutcome === "solved" ||
    puzzleOutcome === "solution";

  const canInteractBoard =
    puzzleOutcome === "playing" &&
    !hasWrongMove &&
    !isWaitingOpponent &&
    !isPlayingSolution &&
    !puzzleCompleted;

  const canRetry =
    !isWaitingOpponent &&
    !isPlayingSolution &&
    !puzzleCompleted &&
    (hasWrongMove || solutionStep > 0 || isFinished);

  const canHint =
    puzzleOutcome === "playing" &&
    !isWaitingOpponent &&
    !puzzleCompleted &&
    hintLevel === "none" &&
    Boolean(currentExpectedMove);

  const showRevealMove =
    puzzleOutcome === "playing" &&
    !isWaitingOpponent &&
    !puzzleCompleted &&
    hintLevel === "piece" &&
    Boolean(currentExpectedMove);

  const canShowSolution =
    !isFinished &&
    !isPlayingSolution &&
    !isWaitingOpponent &&
    !puzzleCompleted &&
    Boolean(puzzle);

  const isDailyPuzzle = activePuzzleKind === "daily";
  const isPracticePuzzle = activePuzzleKind === "practice";

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="min-h-dvh p-3 text-foreground sm:p-4 lg:h-dvh lg:overflow-hidden lg:p-5">
      <div className="mx-auto flex h-full w-full max-w-none flex-col gap-4 lg:min-h-0">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
              <Puzzle size={19} />
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
              <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">
                {activeTab === "practice"
                  ? "Puzzle Practice"
                  : isPracticePuzzle
                    ? "Practice Puzzle"
                    : "Daily Puzzle"}
              </h1>

              <p className="hidden text-xs text-muted md:block">
                Sharpen your tactical vision with a new challenge
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-border bg-background p-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("daily");

                  if (!puzzle || activePuzzleKind !== "daily") {
                    void fetchDailyPuzzle();
                  }
                }}
                aria-pressed={activeTab === "daily"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                  activeTab === "daily"
                    ? "bg-gold text-[#171020]"
                    : "text-muted hover:bg-surface-elevated hover:text-foreground"
                }`}
              >
                <Star size={12} />
                Daily
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("practice");
                  void fetchPracticeVillage();
                }}
                aria-pressed={activeTab === "practice"}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                  activeTab === "practice"
                    ? "bg-purple text-white"
                    : "text-muted hover:bg-surface-elevated hover:text-foreground"
                }`}
              >
                <House size={12} />
                Practice
              </button>
            </div>

            {activeTab === "daily" && puzzle && (
              <span className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs font-bold text-gold tabular-nums">
                Rating {puzzle.rating}
              </span>
            )}
          </div>
        </header>

        {/* PRACTICE VILLAGE */}

        {activeTab === "practice" && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <PracticeVillage
              puzzles={villageEntries}
              batchNumber={batchNumber}
              loading={villageLoading}
              error={villageError}
              onSelect={handlePracticePuzzle}
              onRetry={fetchPracticeVillage}
            />
          </div>
        )}

        {/* DAILY / SELECTED PRACTICE BOARD */}

        {activeTab === "daily" && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {(loading || loadingNext) && (
              <div className="flex min-h-80 flex-1 items-center justify-center rounded-2xl border border-border bg-surface">
                <LoaderCircle
                  className="animate-spin text-gold"
                  size={32}
                />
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
                        const selected = practicePuzzles.find(
                          (entry) => entry.databaseId === puzzle?._id,
                        );

                        if (selected) {
                          handlePracticePuzzle({
                            puzzleId: selected.databaseId,
                            position: practicePuzzles.findIndex(
                              (item) =>
                                item.databaseId === selected.databaseId,
                            ),
                            status: "unlocked",
                            rating: selected.rating,
                            themes: selected.themes,
                          });
                        } else {
                          setActiveTab("practice");
                          void fetchPracticeVillage();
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
                {(puzzleOutcome === "solved" ||
                  (puzzleCompleted && isDailyPuzzle)) && (
                  <div className="mb-3 flex shrink-0 items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2">
                    <div className="rounded-full bg-emerald-500/15 p-1">
                      <Check
                        size={14}
                        className="text-emerald-400"
                      />
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-bold text-emerald-400">
                        {puzzleCompleted
                          ? "Puzzle completed!"
                          : "Puzzle solved!"}
                      </p>

                      <p className="text-[10px] text-muted">
                        {isDailyPuzzle
                          ? puzzleCompleted
                            ? "Your daily progress has been saved."
                            : "Saving your daily progress..."
                          : puzzleCompleted
                            ? "Your village progress has been saved."
                            : "Saving your practice progress..."}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-4 overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(410px,39.5%)] xl:grid-cols-[minmax(0,1fr)_minmax(440px,39.5%)]">
                  <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface p-3 sm:p-4">
                    <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
                      <span className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground">
                        {orientation === "white"
                          ? "White to move"
                          : "Black to move"}
                      </span>

                      <span className="font-mono text-xs text-muted tabular-nums">
                        {Math.min(
                          Math.ceil(solutionStep / 2),
                          Math.ceil(puzzle.solution.length / 2),
                        )}
                        /{Math.ceil(puzzle.solution.length / 2)} moves
                      </span>
                    </div>

                    <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
                      <div className="w-full max-w-[min(100%,43rem,calc(100dvh-13.5rem))]">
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

                  <aside className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface">
                    <div className="shrink-0 border-b border-border p-4">
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated px-3.5 py-3">
                        <p
                          className={`min-w-0 flex-1 text-sm font-medium ${
                            puzzleOutcome === "solved"
                              ? "text-green"
                              : hasWrongMove ||
                                  status.startsWith("Incorrect")
                                ? "text-red-400"
                                : hintLevel !== "none"
                                  ? "text-purple"
                                  : "text-foreground"
                          }`}
                        >
                          {status}
                        </p>

                        <span className="shrink-0 font-mono text-xs text-muted tabular-nums">
                          {Math.min(
                            Math.ceil(solutionStep / 2),
                            Math.ceil(puzzle.solution.length / 2),
                          )}
                          /{Math.ceil(puzzle.solution.length / 2)}
                        </span>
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
                          {isPlayingSolution
                            ? "Playing..."
                            : "Solution"}
                        </button>
                      </div>
                    </div>

                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-background/55 p-3.5">
                        <div>
                          <p className="text-[11px] font-medium text-muted">
                            Puzzle Rating
                          </p>

                          <p className="mt-1 font-mono text-2xl font-bold text-gold tabular-nums">
                            {puzzle.rating}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-medium text-muted">
                            Solved Attempts
                          </p>

                          <p className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
                            {puzzle.plays.toLocaleString()}
                          </p>

                          <p className="mt-0.5 truncate font-mono text-[10px] text-muted">
                            ID: {puzzle.id}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-border bg-background/55 p-3.5">
                        <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
                          Themes
                        </h2>

                        <div className="flex flex-wrap gap-1.5">
                          {puzzle.themes.map((theme) => (
                            <span
                              key={theme}
                              className="rounded-full border border-purple/25 bg-purple/10 px-2.5 py-1 text-xs font-medium text-purple"
                            >
                              {theme.replace(/([A-Z])/g, " $1")}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl border border-border bg-background/55 p-3.5">
                        <h2 className="text-xs font-semibold text-muted">
                          Your Statistics
                        </h2>

                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <div className="rounded-lg bg-surface-elevated p-2.5">
                            <p className="text-[10px] text-muted">
                              Attempts
                            </p>

                            <p className="mt-1 text-lg font-bold">
                              {attempts}
                            </p>
                          </div>

                          <div className="rounded-lg bg-surface-elevated p-2.5">
                            <p className="text-[10px] text-muted">
                              Hints used
                            </p>

                            <p className="mt-1 text-lg font-bold">
                              {hintsUsed}
                            </p>
                          </div>
                        </div>
                      </div>

                      {isPracticePuzzle && (
                        <button
                          type="button"
                          onClick={() => {
                            clearTimers();
                            setActiveTab("practice");
                            setError(null);
                          }}
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-purple/30 bg-purple/10 px-3 py-2.5 text-xs font-semibold text-purple-200 transition hover:bg-purple/20"
                        >
                          <ArrowLeft size={13} />
                          Back to Puzzle Village
                        </button>
                      )}

                      {isDailyPuzzle && puzzleCompleted && (
                        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/8 px-3 py-2.5 text-center text-xs text-emerald-300">
                          Today's puzzle is complete. Come back tomorrow for a new daily puzzle.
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
