import { useMemo } from "react";
import { Chess } from "chess.js";
import { useOpeningExplorer } from "@/app/hooks/openings/useOpeningExplorer";

export type Classification =
  | "brilliant"
  | "great"
  | "best"
  | "book"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export interface CandidateMove {
  uci: string;
  score: number; // Centipawns, see scorePerspective
  mate: number | null; // Moves to mate, positive = mover mates
  pv: string[]; // Should start with `uci` and include the full line (8+ plies)
}

export interface ClassificationInput {
  // Position BEFORE the played move.
  fen: string;
  playedMove: string; // UCI, e.g. "e4e8"
  color: "w" | "b"; // Side that played the move
  moves: CandidateMove[]; // MultiPV lines for `fen` (3+ recommended)
  // Evaluation of `fen` before the move, in centipawns (the bar before the move).
  beforeEvaluation: number;

  // Evaluation of the position AFTER the played move (the bar after the move).
  // Strongly recommended: it keeps the label consistent with the bar.
  afterEvaluation?: number;
  afterMate?: number | null;

  // "mover": scores already from the mover's side.
  // "white": scores are from White's side (typical bar), flipped for Black.
  //
  // When omitted, the perspective is auto-detected from `beforeEvaluation`
  // (and `afterEvaluation` as a tiebreaker). The old default of "mover"
  // silently misclassified Black's engine-best moves when the caller passed
  // White-perspective data (which is what "the bar" is).
  scorePerspective?: "mover" | "white";
  isBookMove?: boolean;
}

export interface ClassificationResult {
  classification: Classification;
  reason: string;
}

const PIECE_VALUE: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

/*
 * Thresholds are in expected points (win probability, 0..1).
 * Near an equal position, 1 point of EP is roughly:
 *   0.01 = 11 cp, 0.02 = 22 cp, 0.05 = 54 cp, 0.10 = 110 cp, 0.20 = 230 cp.
 * The same pawn loss costs less EP when the position is already lopsided.
 */
const T = {
  // Loss classes (same bands chess.com publishes for expected points lost).
  bestEps: 0.01, // treated as equal to the top move (engine noise)
  good: 0.05,
  inaccuracy: 0.1,
  mistake: 0.2,

  // Near-equal positions: a full pawn lost is at least a mistake.
  floorBandCp: 100, // reference eval must be within +/- this many cp
  floorMistakeCp: 100,

  // MultiPV score and the bar can come from different searches. Within this
  // EP gap they are treated as the same number, beyond it the bar wins.
  sourceTolerance: 0.04,

  // Brilliant
  brilliantMaxLoss: 0.02, // must be within "excellent" of the best move
  brilliantMinAfter: 0.45, // must not be worse than about -0.5 pawns after
  winningBefore: 0.85, // "completely winning" before (about +4.7 pawns)
  sacrificeMaterial: 2, // net material given up, in pawns
  matingSacPiece: 3, // piece value taken by the reply in a mating sacrifice
  maxSacrificePlies: 8,

  // Great
  greatMargin: 0.15, // every alternative is worse than a mistake and a half
  greatMinBest: 0.35, // not for hopeless positions
};

const WIN_K = 0.00368208; // Lichess win probability curve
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

// Treat `undefined`, `0`, and non-finite values as "no mate score".
// Callers that omit `mate` used to get `-undefined = NaN` on the flip path,
// which then propagated into `expectedPoints` and `classifyByLoss`.
function normalizeMate(mate: number | null | undefined): number | null {
  if (mate === null || mate === undefined) return null;
  if (!Number.isFinite(mate) || mate === 0) return null;
  return mate;
}

// Single comparable score (shorter mates rank higher).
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

// Score to win probability. Mates are exactly 1 or 0.
function expectedPoints(score: number): number {
  if (score >= MATE_THRESHOLD) return 1;
  if (score <= -MATE_THRESHOLD) return 0;
  if (!Number.isFinite(score)) return 0.5; // unknown/NaN: don't pretend certainty
  const clamped = Math.max(-CP_CLAMP, Math.min(CP_CLAMP, score));
  return 1 / (1 + Math.exp(-WIN_K * clamped));
}

function flipMove(move: CandidateMove): CandidateMove {
  const m = normalizeMate(move.mate);
  return {
    ...move,
    score: -move.score,
    mate: m === null ? null : -m,
  };
}

type Sq = Parameters<Chess["get"]>[0];

// Normalize engine notation: lowercase, and king-takes-rook castling
// (e1h1) to the standard form (e1g1).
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
    // Invalid FEN: keep the notation as given.
  }
  return u;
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

function getMaterial(game: Chess, color: "w" | "b"): number {
  let total = 0;
  for (const row of game.board()) {
    for (const piece of row) {
      if (piece && piece.color === color) {
        total += PIECE_VALUE[piece.type];
      }
    }
  }
  return total;
}

interface SacrificeInfo {
  material: boolean; // mover ends up materially down in a settled position
  mating: boolean; // forced mate where the reply captures the moved piece
}

function analyzeSacrifice(
  fen: string,
  pv: string[],
  color: "w" | "b",
  playedMove: string,
  mateForMover: boolean,
): SacrificeInfo {
  const none: SacrificeInfo = { material: false, mating: false };

  if (pv.length < 2 || normalizeUci(fen, pv[0]) !== playedMove) return none;

  let game: Chess;
  try {
    game = new Chess(fen);
  } catch {
    return none;
  }

  const opponent = color === "w" ? "b" : "w";
  const diff = () => getMaterial(game, color) - getMaterial(game, opponent);

  const before = diff();
  const limit = Math.min(pv.length, T.maxSacrificePlies);
  const playedTo = playedMove.slice(2, 4);

  let gainedByPlayed = 0; // value the played move captured itself
  let lostOnReply = 0; // value of the moved piece, if the reply captured it
  let settledDiff: number | null = null; // last quiet position in the PV

  for (let i = 0; i < limit; i++) {
    const uci = normalizeUci(game.fen(), pv[i]);
    let mv: ReturnType<Chess["move"]> | null = null;

    // chess.js throws on illegal moves in v1 and returns null in older versions.
    try {
      mv = game.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || undefined,
      });
    } catch {
      break;
    }
    if (!mv) break;

    if (i === 0 && mv.captured) gainedByPlayed = PIECE_VALUE[mv.captured];
    if (i === 1 && mv.captured && mv.to === playedTo) {
      lostOnReply = PIECE_VALUE[mv.captured];
    }

    // Material is only meaningful once captures have stopped.
    if (i >= 1 && !mv.captured) settledDiff = diff();
  }

  const material =
    settledDiff !== null && before - settledDiff >= T.sacrificeMaterial;

  const mating =
    mateForMover &&
    lostOnReply >= T.matingSacPiece &&
    lostOnReply - gainedByPlayed >= T.sacrificeMaterial;

  return { material, mating };
}

function brilliantReason(
  fen: string,
  sorted: CandidateMove[],
  played: CandidateMove,
  color: "w" | "b",
  loss: number,
  beforeEP: number,
  playedEP: number,
): string | null {
  if (loss > T.brilliantMaxLoss) return null; // must be (near) best
  if (playedEP < T.brilliantMinAfter) return null; // must not be worse after

  const sac = analyzeSacrifice(
    fen,
    played.pv,
    color,
    played.uci,
    played.mate !== null && played.mate > 0,
  );

  if (!sac.material && !sac.mating) return null;

  // Already completely winning: allow only a mating sacrifice, or a sacrifice
  // that is the only way to keep the advantage.
  if (beforeEP > T.winningBefore && !sac.mating) {
    const others = sorted.filter((m) => m.uci !== played.uci);
    const nextBestEP = others.length ? expectedPoints(getScore(others[0])) : 0;
    if (nextBestEP > T.winningBefore) return null;
  }

  return sac.mating
    ? "piece sacrifice leading to forced mate"
    : "sound material sacrifice";
}

// Top move, and every alternative is clearly worse.
function isGreatMove(sorted: CandidateMove[], playedUci: string): boolean {
  if (sorted.length < 2) return false;
  if (sorted[0].uci !== playedUci && getScore(sorted[0]) > getScore(sorted[1])) {
    return false;
  }

  const bestEP = expectedPoints(getScore(sorted[0]));
  const secondEP = expectedPoints(getScore(sorted[1]));

  if (bestEP < T.greatMinBest) return false;

  return bestEP - secondEP >= T.greatMargin;
}

function classifyByLoss(loss: number): Classification {
  if (loss <= T.bestEps) return "best";
  if (loss <= T.good) return "good";
  if (loss <= T.inaccuracy) return "inaccuracy";
  if (loss <= T.mistake) return "mistake";
  return "blunder";
}

/**
 * Pick the score convention that makes `beforeEvaluation` most consistent with
 * the top MultiPV line.
 *
 * Why this matters: `beforeEvaluation` is the bar value (White's perspective by
 * convention), and `moves` come from the same search. If the caller passed the
 * bar-style White-perspective scores for Black but left the default of
 * `"mover"`, every candidate was ranked backwards — the engine's top move
 * ended up last in `sorted` and got misclassified as `"good"` / `"inaccuracy"`.
 *
 * For White the two conventions are identical, so we only decide for Black.
 * The tiebreaker uses `afterEvaluation` (when present) against the top
 * candidate, which is the position the played move is *supposed* to reach.
 */
function detectPerspective(
  moves: CandidateMove[],
  beforeEvaluation: number,
  afterEvaluation: number | undefined,
  color: "w" | "b",
): "mover" | "white" {
  if (color === "w") return "mover";
  if (!moves.length || !Number.isFinite(beforeEvaluation)) return "mover";

  const moverSorted = [...moves].sort((a, b) => getScore(b) - getScore(a));
  const whiteSorted = [...moves.map(flipMove)].sort(
    (a, b) => getScore(b) - getScore(a),
  );

  const moverBest = getScore(moverSorted[0]);
  const whiteBest = getScore(whiteSorted[0]);

  // Before the move ≈ after the best move under the correct convention.
  const moverGap = Math.abs(beforeEvaluation - moverBest);
  const whiteGap = Math.abs(-beforeEvaluation - whiteBest);

  if (whiteGap < moverGap) return "white";
  if (moverGap < whiteGap) return "mover";

  // Tiebreaker: the bar value after the move should be near the best candidate
  // when the played move really is the best one (the reported bug). If the
  // caller supplied a non-best move, this tiebreaker is a no-op and we fall
  // through to "mover" — which is the safe existing behaviour.
  if (afterEvaluation !== undefined && Number.isFinite(afterEvaluation)) {
    const moverAfterGap = Math.abs(afterEvaluation - moverBest);
    const whiteAfterGap = Math.abs(-afterEvaluation - whiteBest);
    if (whiteAfterGap < moverAfterGap) return "white";
  }

  return "mover";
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
  } = input;

  if (!input.playedMove) return null;

  if (input.isBookMove) {
    return { classification: "book", reason: "opening theory move" };
  }

  if (!input.moves.length) return null;

  // Auto-detect when the caller did not pin a convention. This is what fixes
  // Black's best move being labelled "good"/"inaccuracy" on White-perspective
  // bar data — see `detectPerspective`.
  const scorePerspective: "mover" | "white" =
    input.scorePerspective ??
    detectPerspective(input.moves, beforeEvaluation, afterEvaluation, color);

  const playedMove = normalizeUci(fen, input.playedMove);

  const flip = scorePerspective === "white" && color === "b";
  const sign = flip ? -1 : 1;

  // Dedupe MultiPV entries and move everything to the mover's perspective.
  const seen = new Set<string>();
  const moves: CandidateMove[] = [];
  for (const raw of input.moves) {
    const m: CandidateMove = { ...raw, uci: normalizeUci(fen, raw.uci) };
    if (seen.has(m.uci)) continue;
    seen.add(m.uci);
    moves.push(flip ? flipMove(m) : m);
  }

  // A forced move is never praised or blamed.
  try {
    if (new Chess(fen).moves().length === 1) {
      return { classification: "best", reason: "only legal move" };
    }
  } catch {
    // Invalid FEN: carry on with the engine data only.
  }

  const sorted = [...moves].sort((a, b) => getScore(b) - getScore(a));
  const best = sorted[0];
  const bestScore = getScore(best);
  const bestEP = expectedPoints(bestScore);

  const candidate = moves.find((m) => m.uci === playedMove) ?? null;
  const candScore = candidate ? getScore(candidate) : null;

  // The engine's own best move is always "best" (or better). A different bar
  // value after the move is search noise, never a reason to downgrade it.
  const isTop =
    candScore !== null && expectedPoints(candScore) >= bestEP - T.bestEps;

  const hasAfter =
    (afterEvaluation !== undefined && Number.isFinite(afterEvaluation)) ||
    (afterMate !== null && afterMate !== 0);
  const afterScore = hasAfter
    ? scoreFrom(
      sign * (afterEvaluation !== undefined && Number.isFinite(afterEvaluation)
        ? afterEvaluation
        : 0),
      afterMate === null ? null : sign * afterMate,
    )
    : null;

  // Score of the played move. For non-top moves the MultiPV line and the bar
  // usually agree. When they do not, the bar (what the user sees) wins and the
  // MultiPV line is no longer trusted for great or brilliant.
  let playedScore: number;
  let candidateTrusted = candidate !== null;
  let scoreNote = "";

  if (isTop && candScore !== null) {
    playedScore = candScore;
  } else if (afterScore !== null && candScore !== null) {
    const gap = Math.abs(expectedPoints(afterScore) - expectedPoints(candScore));
    if (gap <= T.sourceTolerance) {
      playedScore = candScore;
    } else {
      playedScore = afterScore;
      candidateTrusted = false;
      scoreNote = " (bar and MultiPV disagree, bar used)";
    }
  } else if (afterScore !== null) {
    playedScore = afterScore;
  } else if (candScore !== null) {
    playedScore = candScore;
  } else {
    // Not in MultiPV and no bar value: at best as good as the worst listed line.
    playedScore = getScore(sorted[sorted.length - 1]);
    scoreNote = " (played move not in MultiPV, eval is an upper bound)";
  }

  const playedEP = expectedPoints(playedScore);

  // Reference: what the mover could have had. The bar before the move only
  // overrides the engine best when it is clearly higher.
  const beforeScore = Number.isFinite(beforeEvaluation)
    ? sign * beforeEvaluation
    : null;
  const beforeEP = beforeScore === null ? bestEP : expectedPoints(beforeScore);
  const useBefore =
    beforeScore !== null && beforeEP - bestEP > T.sourceTolerance;
  const refScore = useBefore ? (beforeScore as number) : bestScore;
  const refEP = useBefore ? beforeEP : bestEP;

  const loss = isTop ? 0 : Math.max(0, refEP - playedEP);

  // Brilliant and Great need the trusted MultiPV line (PV and alternatives).
  if (candidate && candidateTrusted) {
    const reason = brilliantReason(
      fen,
      sorted,
      candidate,
      color,
      loss,
      beforeEP,
      playedEP,
    );
    if (reason) return { classification: "brilliant", reason };

    if (isTop && isGreatMove(sorted, candidate.uci)) {
      return {
        classification: "great",
        reason: "top move, every alternative is clearly worse",
      };
    }
  }

  if (isTop) {
    return { classification: "best", reason: "engine top move" };
  }

  let classification = classifyByLoss(loss);
  let reason = `win probability loss ${loss.toFixed(3)}${scoreNote}`;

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

  return { classification, reason };
}

export function classifyMove(
  input: ClassificationInput,
): Classification | null {
  return classifyMoveDetailed(input)?.classification ?? null;
}

// Hook wrapper. Leave `scorePerspective` unset to auto-detect.
export function useMoveClassification({
  fen,
  playedMove,
  color,
  moves,
  beforeEvaluation,
  afterEvaluation,
  afterMate,
  scorePerspective,
}: ClassificationInput): Classification | null {
  // Check first whether the played move is part of opening theory.
  const { data: explorerData, status: explorerStatus } = useOpeningExplorer(
    fen,
    "masters",
    Boolean(playedMove),
  );

  const isBookMove = useMemo(() => {
    if (explorerStatus !== "success" || !explorerData || !playedMove) {
      return false;
    }

    const normalizedPlayedMove = normalizeUci(fen, playedMove);

    return explorerData.moves.some(
      (move) =>
        move.white + move.draws + move.black > 0 &&
        normalizeUci(fen, move.uci) === normalizedPlayedMove,
    );
  }, [explorerStatus, explorerData, fen, playedMove]);

  return useMemo(
    () => {
      if (isBookMove) {
        return "book";
      }

      return classifyMove({
        fen,
        playedMove,
        color,
        moves,
        beforeEvaluation,
        afterEvaluation,
        afterMate,
        scorePerspective,
        isBookMove,
      });
    },
    [
      isBookMove,
      fen,
      playedMove,
      color,
      moves,
      beforeEvaluation,
      afterEvaluation,
      afterMate,
      scorePerspective,
    ],
  );
}