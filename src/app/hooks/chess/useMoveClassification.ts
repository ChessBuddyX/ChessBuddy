import { useMemo } from "react";
import { Chess } from "chess.js";

import openingIndex from "@/backend/lib/opening-data/openings.json";

export type Classification =
  | "brilliant"
  | "great"
  | "best"
  | "book"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export const ACCURACY_LABELS: Record<Classification, Capitalize<Classification>> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  book: "Book",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

export interface CandidateMove {
  uci: string;
  score: number;
  mate: number | null;
  pv: string[];
  fromAfterPosition?: boolean;
  pvScores?: number[];
  pvMates?: (number | null)[];
}

export interface ClassificationInput {
  fen: string;
  playedMove: string;
  color: "w" | "b";
  moves: CandidateMove[];
  beforeEvaluation: number;
  afterEvaluation?: number;
  afterMate?: number | null;
  scorePerspective?: "mover" | "white";
  isBookMove?: boolean;
  beforeMate?: number | null;
  isEngineComplete?: boolean;
}

export interface ClassificationResult {
  classification: Classification;
  reason: string;
}

interface EcoOpeningEntry {
  eco: string;
  name: string;
  pgn: string;
  plyCount: number;
}

const ecoOpenings = openingIndex as Record<string, EcoOpeningEntry>;

const T = {
  bestEps: 0.005,
  bestLoss: 0.5,
  good: 2.5,
  inaccuracy: 5,
  mistake: 10,
  blunder: 15,

  floorBandCp: 100,
  floorMistakeCp: 100,

  sourceTolerance: 0.04,

  greatMargin: 0.15,
  greatMinBest: 0.35,

  // Brilliant-specific thresholds.
  brilliantMaxLoss: 2,
  brilliantMinExpectedPoints: 0.45,
};

const WIN_K = 0.00368208;
const CP_CLAMP = 1000;
const MATE_BASE = 100000;
const MATE_THRESHOLD = MATE_BASE / 2;

const SEVERITY: Classification[] = [
  "best",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
];

function normalizeMate(mate: number | null | undefined): number | null {
  if (
    mate === null ||
    mate === undefined ||
    !Number.isFinite(mate) ||
    mate === 0
  ) {
    return null;
  }

  return mate;
}

function scoreFrom(cp: number, mate: number | null | undefined): number {
  const m = normalizeMate(mate);

  if (m !== null) {
    return m > 0 ? MATE_BASE - m : -MATE_BASE - m;
  }

  return cp;
}

function getScore(move: CandidateMove): number {
  return scoreFrom(move.score, move.mate);
}

function isMateScore(score: number): boolean {
  return Math.abs(score) >= MATE_THRESHOLD;
}

function expectedPoints(score: number): number {
  if (score >= MATE_THRESHOLD) return 1;
  if (score <= -MATE_THRESHOLD) return 0;

  if (!Number.isFinite(score)) return 0.5;

  const clamped = Math.max(-CP_CLAMP, Math.min(CP_CLAMP, score));

  return 1 / (1 + Math.exp(-WIN_K * clamped));
}

function flipMove(move: CandidateMove): CandidateMove {
  const mate = normalizeMate(move.mate);

  return {
    ...move,
    score: -move.score,
    mate: mate === null ? null : -mate,
  };
}

type Sq = Parameters<Chess["get"]>[0];

function normalizeUci(fen: string, uci: string): string {
  const u = uci.trim().toLowerCase();

  if (u.length < 4) return u;

  try {
    const game = new Chess(fen);

    const from = u.slice(0, 2);
    const to = u.slice(2, 4);

    const piece = game.get(from as Sq);
    const target = game.get(to as Sq);

    if (
      piece &&
      piece.type === "k" &&
      target &&
      target.type === "r" &&
      target.color === piece.color
    ) {
      return from + (to[0] === "h" ? "g" : "c") + from[1];
    }
  } catch {
    // Keep original notation if the FEN is invalid.
  }

  return u;
}

/**
 * Converts FEN to the same EPD key used by openings.json.
 */
function getPositionKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(" ");
}

/**
 * Checks whether the position AFTER the played move
 * exists in the local ECO database.
 */
function isEcoBookMove(fen: string, playedMove: string): boolean {
  if (!fen || !playedMove) return false;

  try {
    const game = new Chess(fen);

    const uci = normalizeUci(fen, playedMove);

    if (uci.length < 4) return false;

    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);

    const promotion =
      uci.length >= 5 ? (uci[4] as "q" | "r" | "b" | "n") : undefined;

    const move = game.move({
      from,
      to,
      ...(promotion ? { promotion } : {}),
    });

    if (!move) return false;

    const resultingPositionKey = getPositionKey(game.fen());

    return Boolean(ecoOpenings[resultingPositionKey]);
  } catch {
    return false;
  }
}

function atLeast(
  current: Classification,
  floor: Classification,
): Classification {
  const ci = SEVERITY.indexOf(current);
  const fi = SEVERITY.indexOf(floor);

  if (ci === -1 || fi === -1) return current;

  return fi > ci ? floor : current;
}

function isGreatMove(sorted: CandidateMove[], playedUci: string): boolean {
  if (sorted.length < 2) return false;

  if (
    sorted[0].uci !== playedUci &&
    getScore(sorted[0]) > getScore(sorted[1])
  ) {
    return false;
  }

  const bestEP = expectedPoints(getScore(sorted[0]));
  const secondEP = expectedPoints(getScore(sorted[1]));

  if (bestEP < T.greatMinBest) return false;

  return bestEP - secondEP >= T.greatMargin;
}

function classifyByLoss(loss: number): Classification {
  if (loss <= T.bestLoss) return "best";
  if (loss <= T.good) return "good";
  if (loss < T.inaccuracy) return "good";
  if (loss < T.mistake) return "inaccuracy";
  if (loss < T.blunder) return "mistake";

  return "blunder";
}

function detectPerspective(
  moves: CandidateMove[],
  beforeEvaluation: number,
  afterEvaluation: number | undefined,
  color: "w" | "b",
  beforeMate?: number | null,
  afterMate?: number | null,
): "mover" | "white" {
  if (color === "w") return "mover";

  const hasBeforeMate =
    beforeMate !== null && beforeMate !== undefined && beforeMate !== 0;
  const hasAfterMate =
    afterMate !== null && afterMate !== undefined && afterMate !== 0;

  if (!moves.length || (!Number.isFinite(beforeEvaluation) && !hasBeforeMate)) {
    return "mover";
  }

  const moverSorted = [...moves].sort((a, b) => getScore(b) - getScore(a));

  const whiteSorted = [...moves.map(flipMove)].sort(
    (a, b) => getScore(b) - getScore(a),
  );

  const moverBest = getScore(moverSorted[0]);
  const whiteBest = getScore(whiteSorted[0]);

  const beforeRef = scoreFrom(
    Number.isFinite(beforeEvaluation) ? beforeEvaluation : 0,
    beforeMate,
  );

  const moverGap = Math.abs(beforeRef - moverBest);
  const whiteGap = Math.abs(-beforeRef - whiteBest);

  if (whiteGap < moverGap) return "white";
  if (moverGap < whiteGap) return "mover";

  if (
    (afterEvaluation !== undefined && Number.isFinite(afterEvaluation)) ||
    hasAfterMate
  ) {
    const afterRef = scoreFrom(
      afterEvaluation !== undefined && Number.isFinite(afterEvaluation)
        ? afterEvaluation
        : 0,
      afterMate,
    );
    const moverAfterGap = Math.abs(afterRef - moverBest);
    const whiteAfterGap = Math.abs(-afterRef - whiteBest);

    if (whiteAfterGap < moverAfterGap) return "white";
    if (moverAfterGap < whiteAfterGap) return "mover";
  }

  return "mover";
}

const material = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// Normally require a two-point loss after the immediate recapture.
// A clearly superior exchange sacrifice can recover a pawn in the engine line.
function offersMaterial(
  fen: string,
  uci: string,
  criticalLine?: string[],
): boolean {
  try {
    const board = new Chess(fen);
    const move = board.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    });
    const risk =
      material[move.piece] - (move.captured ? material[move.captured] : 0);
    if (risk < 2 || !board.isAttacked(move.to, board.turn())) return false;

    for (const reply of board.moves({ verbose: true })) {
      if (reply.to !== move.to || !reply.captured) continue;
      board.move(reply);
      const recaptures = board
        .moves({ verbose: true })
        .filter((m) => m.to === move.to);
      board.undo();
      if (risk - (recaptures.length ? material[reply.piece] : 0) >= 2)
        return true;
      if (
        move.piece === "r" &&
        (move.captured === "n" || move.captured === "b") &&
        reply.piece === "p" &&
        !reply.promotion &&
        criticalLine &&
        criticalLine[0] === uci &&
        criticalLine[1] === reply.lan &&
        recaptures.some((m) => m.lan === criticalLine[2])
      )
        return true;
    }
  } catch {
    // Invalid or stale board data cannot establish a sacrifice.
  }
  return false;
}

export function classifyMoveDetailed(
  input: ClassificationInput,
): ClassificationResult | null {
  const {
    fen,
    color,
    beforeEvaluation,
    afterEvaluation,
    afterMate = null,
    beforeMate = null,
  } = input;

  if (!input.playedMove) return null;

  // Book always takes priority over engine classification.
  if (input.isBookMove || isEcoBookMove(fen, input.playedMove)) {
    return {
      classification: "book",
      reason: "position found in local ECO database",
    };
  }

  if (input.isEngineComplete === false) return null;

  const playedMove = normalizeUci(fen, input.playedMove);

  // Check if the played move delivers immediate checkmate on the board.
  let deliversCheckmate = false;
  try {
    const checkGame = new Chess(fen);
    const from = playedMove.slice(0, 2);
    const to = playedMove.slice(2, 4);
    const promo =
      playedMove.length >= 5
        ? (playedMove[4] as "q" | "r" | "b" | "n")
        : undefined;
    if (checkGame.move({ from, to, ...(promo ? { promotion: promo } : {}) })) {
      deliversCheckmate = checkGame.isCheckmate();
    }
  } catch {
    // Ignore invalid FEN/move notation.
  }

  if (deliversCheckmate) {
    return {
      classification: "best",
      reason: "delivers checkmate",
    };
  }

  if (!input.moves.length) return null;

  const scorePerspective: "mover" | "white" =
    input.scorePerspective ??
    detectPerspective(
      input.moves,
      beforeEvaluation,
      afterEvaluation,
      color,
      beforeMate,
      afterMate,
    );

  const flip = scorePerspective === "white" && color === "b";

  const sign = flip ? -1 : 1;

  const seen = new Set<string>();
  const moves: CandidateMove[] = [];

  for (const raw of input.moves) {
    const move: CandidateMove = {
      ...raw,
      uci: normalizeUci(fen, raw.uci),
    };

    if (seen.has(move.uci)) continue;

    seen.add(move.uci);
    moves.push(flip ? flipMove(move) : move);
  }

  try {
    if (new Chess(fen).moves().length === 1) {
      return {
        classification: "best",
        reason: "only legal move",
      };
    }
  } catch {
    // Continue with engine data.
  }

  const sorted = [...moves].sort((a, b) => getScore(b) - getScore(a));

  const best = sorted[0];
  const bestScore = getScore(best);
  const bestEP = expectedPoints(bestScore);

  const candidate = moves.find((move) => move.uci === playedMove) ?? null;

  const candScore = candidate ? getScore(candidate) : null;

  const isTop =
    candScore !== null && expectedPoints(candScore) >= bestEP - T.bestEps;

  const hasAfter =
    (afterEvaluation !== undefined && Number.isFinite(afterEvaluation)) ||
    (afterMate !== null && afterMate !== 0);

  const afterScore = hasAfter
    ? scoreFrom(
        sign *
          (afterEvaluation !== undefined && Number.isFinite(afterEvaluation)
            ? afterEvaluation
            : 0),
        afterMate === null ? null : sign * afterMate,
      )
    : null;

  let playedScore: number;
  let candidateTrusted = candidate !== null;
  let scoreNote = "";

  if (isTop && candScore !== null) {
    playedScore = candScore;
  } else if (afterScore !== null && candScore !== null) {
    const candIsWinningMate = isMateScore(candScore) && candScore > 0;
    const afterHasMate = isMateScore(afterScore);

    // If MultiPV before the move already proved forced mate and the after-position hasn't resolved mate yet, trust MultiPV.
    if (candIsWinningMate && !afterHasMate && afterScore >= 0) {
      playedScore = candScore;
    } else {
      const gap = Math.abs(
        expectedPoints(afterScore) - expectedPoints(candScore),
      );

      if (gap <= T.sourceTolerance) {
        playedScore = candScore;
      } else {
        playedScore = afterScore;
        candidateTrusted = false;
        scoreNote = " (bar and MultiPV disagree, bar used)";
      }
    }
  } else if (afterScore !== null) {
    playedScore = afterScore;
  } else if (candScore !== null) {
    playedScore = candScore;
  } else {
    playedScore = getScore(sorted[sorted.length - 1]);
    scoreNote = " (played move not in MultiPV, eval is an upper bound)";
  }

  const playedEP = expectedPoints(playedScore);

  const beforeScore =
    Number.isFinite(beforeEvaluation) ||
    (beforeMate !== null && beforeMate !== 0)
      ? scoreFrom(
          sign * (Number.isFinite(beforeEvaluation) ? beforeEvaluation : 0),
          beforeMate === null ? null : sign * beforeMate,
        )
      : null;

  const beforeEP = beforeScore === null ? bestEP : expectedPoints(beforeScore);

  const useBefore =
    beforeScore !== null && beforeEP - bestEP > T.sourceTolerance;

  const refScore = useBefore ? beforeScore! : bestScore;

  const refEP = useBefore ? beforeEP : bestEP;

  const loss = isTop ? 0 : Math.max(0, (refEP - playedEP) * 100);

  const isGreat = candidateTrusted && isTop && isGreatMove(sorted, playedMove);
  // Brilliant takes priority over Great and Best.
  if (
    candidateTrusted &&
    candidate &&
    !candidate.fromAfterPosition &&
    afterScore !== null &&
    playedEP >= T.brilliantMinExpectedPoints &&
    expectedPoints(afterScore) >= T.brilliantMinExpectedPoints &&
    Math.max(loss, (refEP - expectedPoints(afterScore)) * 100) <=
      T.brilliantMaxLoss &&
    offersMaterial(fen, playedMove, isGreat ? candidate.pv : undefined)
  ) {
    return {
      classification: "brilliant",
      reason: "verified sound sacrifice with sufficient compensation",
    };
  }

  if (candidate && candidateTrusted) {
    if (isGreat) {
      return {
        classification: "great",
        reason: "top move, every alternative is clearly worse",
      };
    }
  }

  if (isTop) {
    return {
      classification: "best",
      reason: "engine top move",
    };
  }

  // Any move that still forces checkmate for the mover is winning and must never be marked bad.
  if (isMateScore(playedScore) && playedScore > 0) {
    return {
      classification: "good",
      reason: "maintains forced checkmate",
    };
  }

  let classification = classifyByLoss(loss);

  let reason = `Winning-chance loss: ${loss.toFixed(2)} percentage points${scoreNote}`;

  const raise = (floor: Classification, why: string) => {
    const next = atLeast(classification, floor);

    if (next !== classification) {
      classification = next;
      reason = `${why}${scoreNote}`;
    }
  };

  const playedMated = isMateScore(playedScore) && playedScore < 0;

  const refMated = isMateScore(refScore) && refScore < 0;

  if (playedMated && !refMated) {
    raise("blunder", "allows a forced mate");
  } else if (
    !isMateScore(playedScore) &&
    !isMateScore(refScore) &&
    Math.abs(refScore) <= T.floorBandCp
  ) {
    const cpLoss = refScore - playedScore;

    if (cpLoss >= T.floorMistakeCp) {
      raise(
        "mistake",
        `lost ${(cpLoss / 100).toFixed(2)} pawns from a balanced position`,
      );
    }
  }

  return {
    classification,
    reason,
  };
}

export function classifyMove(
  input: ClassificationInput,
): Classification | null {
  return classifyMoveDetailed(input)?.classification ?? null;
}

export function useMoveClassification({
  fen,
  playedMove,
  color,
  moves,
  beforeEvaluation,
  beforeMate,
  afterEvaluation,
  afterMate,
  scorePerspective,
  isEngineComplete,
}: ClassificationInput): Classification | null {
  const isBookMove = useMemo(
    () => isEcoBookMove(fen, playedMove),
    [fen, playedMove],
  );

  return useMemo(() => {
    // Book takes priority over Brilliant, Great and Best.
    if (isBookMove) {
      return "book";
    }

    return (
      classifyMoveDetailed({
        fen,
        playedMove,
        color,
        moves,
        beforeEvaluation,
        beforeMate,
        afterEvaluation,
        afterMate,
        scorePerspective,
        isEngineComplete,
        isBookMove: false,
      })?.classification ?? null
    );
  }, [
    isBookMove,
    fen,
    playedMove,
    color,
    moves,
    beforeEvaluation,
    beforeMate,
    afterEvaluation,
    afterMate,
    scorePerspective,
    isEngineComplete,
  ]);
}
