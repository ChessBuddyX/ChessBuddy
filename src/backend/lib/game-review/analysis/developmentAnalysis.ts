import { mobilityProfile } from "./mobility";
import { detectGamePhase } from "./gamePhaseAnalysis";
import { Chess, SQUARES } from "chess.js";
import type { Square } from "chess.js";

import type {
  DevelopmentAnalysis,
  DevelopmentSnapshot,
  DevelopmentMetricScores,
  DevelopmentHighlightedSquares,
} from "@/types/game-review";

import type { MainlineData } from "@/backend/lib/games/getMainline";

type Color = "w" | "b";
type PieceType = "n" | "b" | "q" | "r" | "k";

interface TrackedPiece {
  id: string;
  color: Color;
  type: PieceType;
  originalSquare: Square;
  moves: number;
}

interface PlayerState {
  color: Color;
  pieces: Map<string, TrackedPiece>;
  squareToPieceId: Map<Square, string>;
  castled: boolean;
  repeatedPieceMoves: number;
  relevantPieceMoves: number;
  firstMinorMoves: number;
  queenMoves: number;
  snapshots: DevelopmentSnapshot[];
  completionPly: number | null;
}

interface PieceAtSquare {
  piece: TrackedPiece;
  square: Square;
}

const WEIGHTS = {
  minorDevelopment: 0.35,
  kingSafety: 0.25,
  rookActivity: 0.15,
  queenActivity: 0.1,
  moveEfficiency: 0.15,
} as const;

const clamp = (value: number): number =>
  Math.max(0, Math.min(100, value));

const round = (value: number): number =>
  Number(value.toFixed(2));

function isPieceType(value: string): value is PieceType {
  return ["n", "b", "q", "r", "k"].includes(value);
}

function getSquare(value: string): Square | null {
  return SQUARES.find((square) => square === value) ?? null;
}

function getEnemyColor(color: Color): Color {
  return color === "w" ? "b" : "w";
}

function getFile(square: Square): number {
  return square.charCodeAt(0) - "a".charCodeAt(0);
}

function getRank(square: Square): number {
  return Number(square[1]) - 1;
}

function getCentrality(square: Square): number {
  const fileDistance = Math.abs(getFile(square) - 3.5);
  const rankDistance = Math.abs(getRank(square) - 3.5);
  const distance = fileDistance + rankDistance;

  return clamp((1 - distance / 7) * 100);
}

function createPlayerState(
  fen: string,
  color: Color,
): PlayerState {
  const chess = new Chess(fen);
  const pieces = new Map<string, TrackedPiece>();
  const squareToPieceId = new Map<Square, string>();

  for (const square of SQUARES) {
    const piece = chess.get(square);

    if (
      !piece ||
      piece.color !== color ||
      !isPieceType(piece.type)
    ) {
      continue;
    }

    const id = `${color}-${piece.type}-${square}`;

    pieces.set(id, {
      id,
      color,
      type: piece.type,
      originalSquare: square,
      moves: 0,
    });

    squareToPieceId.set(square, id);
  }

  return {
    color,
    pieces,
    squareToPieceId,
    castled: false,
    repeatedPieceMoves: 0,
    relevantPieceMoves: 0,
    firstMinorMoves: 0,
    queenMoves: 0,
    snapshots: [],
    completionPly: null,
  };
}

function getAlivePieces(
  chess: Chess,
  state: PlayerState,
): PieceAtSquare[] {
  const result: PieceAtSquare[] = [];

  for (const [square, id] of state.squareToPieceId) {
    const pieceOnBoard = chess.get(square);
    const trackedPiece = state.pieces.get(id);

    if (
      pieceOnBoard &&
      trackedPiece &&
      pieceOnBoard.color === state.color
    ) {
      result.push({
        piece: trackedPiece,
        square,
      });
    }
  }

  return result;
}

const mobilityCache = new WeakMap<Chess, Map<Color, Map<Square, number>>>();

function getLegalMobility(chess: Chess, square: Square): number {
  const side = chess.get(square)?.color;
  if (!side) return 0;
  // Each snapshot has an immutable board instance.
  const cache = mobilityCache.get(chess) ?? new Map<Color, Map<Square, number>>();
  mobilityCache.set(chess, cache);
  if (!cache.has(side)) cache.set(side, mobilityProfile(chess, side).effective);
  return cache.get(side)?.get(square) ?? 0;
}

function getAttackPressure(
  chess: Chess,
  square: Square,
  attacker: Color,
): number {
  return chess.attackers(square, attacker).length;
}

function getMinorDevelopment(
  chess: Chess,
  state: PlayerState,
  alive: PieceAtSquare[],
): {
  score: number;
  developed: number;
  available: number;
  squares: Square[];
} {
  const minors = alive.filter(
    ({ piece }) =>
      piece.type === "n" || piece.type === "b",
  );

  if (minors.length === 0) {
    return {
      score: 100,
      developed: 0,
      available: 0,
      squares: [],
    };
  }

  let total = 0;
  let developed = 0;
  const squares: Square[] = [];

  for (const { piece, square } of minors) {
    const mobility = getLegalMobility(chess, square);
    const mobilityScore = clamp((mobility / (piece.type === "n" ? 8 : 13)) * 100);

    const centralityScore = getCentrality(square);

    const enemyPressure = getAttackPressure(
      chess,
      square,
      getEnemyColor(state.color),
    );

    const friendlySupport = getAttackPressure(
      chess,
      square,
      state.color,
    );

    const safetyScore = clamp(
      100 - enemyPressure * 30 + friendlySupport * 8,
    );

    const displacementScore =
      square === piece.originalSquare ? 0 : 100;

    const pieceScore =
      displacementScore * 0.35 +
      mobilityScore * 0.25 +
      centralityScore * 0.2 +
      safetyScore * 0.2;

    total += pieceScore;
    squares.push(square);

    if (
      square !== piece.originalSquare &&
      mobility >= 2
    ) {
      developed++;
    }
  }

  return {
    score: round(total / minors.length),
    developed,
    available: minors.length,
    squares,
  };
}

function getKingSquare(
  chess: Chess,
  color: Color,
): Square | null {
  for (const square of SQUARES) {
    const piece = chess.get(square);

    if (
      piece?.type === "k" &&
      piece.color === color
    ) {
      return square;
    }
  }

  return null;
}

function getKingSafety(
  chess: Chess,
  color: Color,
): {
  score: number;
  squares: Square[];
} {
  const kingSquare = getKingSquare(chess, color);

  if (!kingSquare) {
    return { score: 0, squares: [] };
  }

  const direction = color === "w" ? 1 : -1;
  const kingFile = getFile(kingSquare);
  const kingRank = getRank(kingSquare);

  const shieldSquares: Square[] = [];

  for (let fileOffset = -1; fileOffset <= 1; fileOffset++) {
    const file = kingFile + fileOffset;
    const rank = kingRank + direction;

    if (file < 0 || file > 7 || rank < 0 || rank > 7) {
      continue;
    }

    const square = getSquare(
      `${String.fromCharCode("a".charCodeAt(0) + file)}${rank + 1}`,
    );

    if (square) shieldSquares.push(square);
  }

  const shieldPawns = shieldSquares.filter((square) => {
    const piece = chess.get(square);

    return (
      piece?.type === "p" &&
      piece.color === color
    );
  }).length;

  const kingZone: Square[] = [kingSquare];

  for (let fileOffset = -1; fileOffset <= 1; fileOffset++) {
    for (let rankOffset = -1; rankOffset <= 1; rankOffset++) {
      if (fileOffset === 0 && rankOffset === 0) continue;

      const file = kingFile + fileOffset;
      const rank = kingRank + rankOffset;

      if (file < 0 || file > 7 || rank < 0 || rank > 7) {
        continue;
      }

      const square = getSquare(
        `${String.fromCharCode("a".charCodeAt(0) + file)}${rank + 1}`,
      );

      if (square) kingZone.push(square);
    }
  }

  const enemy = getEnemyColor(color);

  const attackedZoneSquares = kingZone.filter(
    (square) => getAttackPressure(chess, square, enemy) > 0,
  ).length;

  const kingFileLetter = kingSquare[0];

  let friendlyPawnsOnFile = 0;
  let enemyPawnsOnFile = 0;

  for (const square of SQUARES) {
    if (square[0] !== kingFileLetter) continue;

    const piece = chess.get(square);

    if (piece?.type !== "p") continue;

    if (piece.color === color) friendlyPawnsOnFile++;
    else enemyPawnsOnFile++;
  }

  const fileClosureScore =
    friendlyPawnsOnFile > 0
      ? 100
      : enemyPawnsOnFile > 0
        ? 65
        : 25;

  const pawnShieldScore = (shieldPawns / 3) * 100;

  const attackSafetyScore = clamp(
    100 - attackedZoneSquares * 18,
  );

  const score =
    pawnShieldScore * 0.4 +
    attackSafetyScore * 0.4 +
    fileClosureScore * 0.2;

  return {
    score: round(clamp(score)),
    squares: [kingSquare, ...shieldSquares],
  };
}

function isLineClear(
  chess: Chess,
  first: Square,
  second: Square,
): boolean {
  const fileDelta = getFile(second) - getFile(first);
  const rankDelta = getRank(second) - getRank(first);

  if (fileDelta !== 0 && rankDelta !== 0) return false;

  const fileStep = Math.sign(fileDelta);
  const rankStep = Math.sign(rankDelta);

  let file = getFile(first) + fileStep;
  let rank = getRank(first) + rankStep;

  while (
    file !== getFile(second) ||
    rank !== getRank(second)
  ) {
    const square = getSquare(
      `${String.fromCharCode("a".charCodeAt(0) + file)}${rank + 1}`,
    );

    if (square && chess.get(square)) return false;

    file += fileStep;
    rank += rankStep;
  }

  return true;
}

function getRookActivity(
  chess: Chess,
  state: PlayerState,
  alive: PieceAtSquare[],
): {
  score: number;
  connected: boolean;
  squares: Square[];
} {
  const rooks = alive.filter(
    ({ piece }) => piece.type === "r",
  );

  if (rooks.length === 0) {
    return {
      score: 100,
      connected: true,
      squares: [],
    };
  }

  let total = 0;
  let connected = false;
  const squares = rooks.map(({ square }) => square);

  for (const { square } of rooks) {
    const mobility = getLegalMobility(chess, square);
    const mobilityScore = clamp((mobility / 14) * 100);

    const file = square[0];

    let friendlyPawns = 0;
    let enemyPawns = 0;

    for (const candidate of SQUARES) {
      if (candidate[0] !== file) continue;

      const piece = chess.get(candidate);

      if (piece?.type !== "p") continue;

      if (piece.color === state.color) friendlyPawns++;
      else enemyPawns++;
    }

    const fileActivity =
      friendlyPawns === 0
        ? enemyPawns === 0
          ? 100
          : 75
        : 25;

    const seventhRank =
      state.color === "w"
        ? square[1] === "7"
        : square[1] === "2";

    const rankActivity = seventhRank ? 100 : 35;

    const enemyPressure = getAttackPressure(
      chess,
      square,
      getEnemyColor(state.color),
    );

    const safetyScore = clamp(100 - enemyPressure * 35);

    total +=
      mobilityScore * 0.3 +
      fileActivity * 0.3 +
      rankActivity * 0.2 +
      safetyScore * 0.2;
  }

  if (rooks.length >= 2) {
    for (let first = 0; first < rooks.length; first++) {
      for (let second = first + 1; second < rooks.length; second++) {
        const firstRook = rooks[first];
        const secondRook = rooks[second];

        if (
          firstRook &&
          secondRook &&
          isLineClear(chess, firstRook.square, secondRook.square)
        ) {
          connected = true;
        }
      }
    }
  } else {
    // A captured rook should not automatically count as a failure.
    connected = true;
  }

  const connectionBonus = connected ? 8 : 0;

  return {
    score: round(clamp(total / rooks.length + connectionBonus)),
    connected,
    squares,
  };
}

function getQueenActivity(
  chess: Chess,
  state: PlayerState,
  alive: PieceAtSquare[],
): {
  score: number;
  developed: boolean;
  squares: Square[];
} {
  const queen = alive.find(
    ({ piece }) => piece.type === "q",
  );

  if (!queen) {
    return {
      score: 100,
      developed: false,
      squares: [],
    };
  }

  const mobility = getLegalMobility(chess, queen.square);
  const mobilityScore = clamp((mobility / 24) * 100);

  const centralityScore = getCentrality(queen.square);

  const enemyPressure = getAttackPressure(
    chess,
    queen.square,
    getEnemyColor(state.color),
  );

  const safetyScore = clamp(100 - enemyPressure * 45);

  const displaced =
    queen.square !== queen.piece.originalSquare;

  // A queen that leaves its starting square but is repeatedly attacked
  // should not receive a high activity score.
  const undeveloped = alive.filter(({ piece, square }) =>
    (piece.type === "b" || piece.type === "n") && square === piece.originalSquare
  ).length;
  const developmentScore = displaced ? 100 - 20 * undeveloped : 20 + 15 * undeveloped;

  const score =
    mobilityScore * 0.3 +
    centralityScore * 0.2 +
    safetyScore * 0.3 +
    developmentScore * 0.2;

  return {
    score: round(clamp(score)),
    developed: displaced && enemyPressure === 0,
    squares: [queen.square],
  };
}

function getMoveEfficiency(
  state: PlayerState,
): number {
  if (state.relevantPieceMoves === 0) return 100;

  const usefulRatio =
    state.firstMinorMoves / state.relevantPieceMoves;

  const repeatRatio =
    state.repeatedPieceMoves / state.relevantPieceMoves;

  const earlyQueenRatio =
    state.queenMoves / state.relevantPieceMoves;

  return round(
    clamp(
      100 * (
        usefulRatio *
        (1 - Math.min(0.75, repeatRatio * 0.2)) *
        (1 - Math.min(0.6, earlyQueenRatio * 0.12))
      ),
    ),
  );
}

/**
 * Weighted geometric mean:
 *
 * D = Π(max(ε, metric_i / 100) ^ weight_i) × 100
 *
 * The geometric mean penalizes a severe weakness more than an
 * arithmetic mean, while retaining a normalized 0–100 score.
 */
function calculateCompositeScore(
  metrics: DevelopmentMetricScores,
): number {
  const values = [
    [metrics.minorDevelopment, WEIGHTS.minorDevelopment],
    [metrics.kingSafety, WEIGHTS.kingSafety],
    [metrics.rookActivity, WEIGHTS.rookActivity],
    [metrics.queenActivity, WEIGHTS.queenActivity],
    [metrics.moveEfficiency, WEIGHTS.moveEfficiency],
  ] as const;

  const logarithmicScore = values.reduce(
    (total, [score, weight]) => {
      const normalized = Math.max(score / 100, 0.01);
      return total + weight * Math.log(normalized);
    },
    0,
  );

  return round(clamp(Math.exp(logarithmicScore) * 100));
}

function getMetrics(
  chess: Chess,
  state: PlayerState,
): {
  metrics: DevelopmentMetricScores;
  minorPiecesDeveloped: number;
  minorPiecesAvailable: number;
  castled: boolean;
  rooksConnected: boolean;
  queenDeveloped: boolean;
  repeatedPieceMoves: number;
  highlightedSquares: string[];
  highlightedSquaresByMetric: DevelopmentHighlightedSquares;
} {
  const alive = getAlivePieces(chess, state);

  const minor = getMinorDevelopment(chess, state, alive);
  const king = getKingSafety(chess, state.color);
  const rooks = getRookActivity(chess, state, alive);
  const queen = getQueenActivity(chess, state, alive);

  const metrics: DevelopmentMetricScores = {
    minorDevelopment: minor.score,
    kingSafety: king.score,
    rookActivity: rooks.score,
    queenActivity: queen.score,
    moveEfficiency: getMoveEfficiency(state),
  };

  return {
  metrics,
  minorPiecesDeveloped: minor.developed,
  minorPiecesAvailable: minor.available,
  castled: state.castled,
  rooksConnected: rooks.connected,
  queenDeveloped: queen.developed,
  repeatedPieceMoves: state.repeatedPieceMoves,

  highlightedSquaresByMetric: {
    minorDevelopment: [...new Set(minor.squares)],
    kingSafety: [...new Set(king.squares)],
    rookActivity: [...new Set(rooks.squares)],
    queenActivity: [...new Set(queen.squares)],
    moveEfficiency: [],
  },

  // Legacy combined field; the new UI does not use it.
  highlightedSquares: [
    ...minor.squares,
    ...king.squares,
    ...rooks.squares,
    ...queen.squares,
  ],
};
}

function moveTrackedPiece(
  state: PlayerState,
  from: Square,
  to: Square,
): void {
  const id = state.squareToPieceId.get(from);

  if (!id) return;

  const piece = state.pieces.get(id);

  if (!piece) return;

  if (piece.type !== "k" && piece.moves > 0) {
    state.repeatedPieceMoves++;
  } else if (piece.type === "n" || piece.type === "b") {
    state.firstMinorMoves++;
  }

  if (
    piece.type === "n" ||
    piece.type === "b" ||
    piece.type === "q" ||
    piece.type === "r"
  ) {
    state.relevantPieceMoves++;
  }

  if (piece.type === "q") {
    state.queenMoves++;
  }

  piece.moves++;

  state.squareToPieceId.delete(from);
  state.squareToPieceId.delete(to);
  state.squareToPieceId.set(to, id);
}

function applyTrackedMove(
  state: PlayerState,
  from: Square,
  to: Square,
  color: Color,
): void {
  const kingStart = color === "w" ? "e1" : "e8";
  const kingSideTarget = color === "w" ? "g1" : "g8";
  const queenSideTarget = color === "w" ? "c1" : "c8";

  const id = state.squareToPieceId.get(from);
  const king = id && state.pieces.get(id)?.type === "k";
  const isKingSideCastle =
    king && from === kingStart && to === kingSideTarget;

  const isQueenSideCastle =
    king && from === kingStart && to === queenSideTarget;

  moveTrackedPiece(state, from, to);

  if (!isKingSideCastle && !isQueenSideCastle) return;

  state.castled = true;

  const rank = color === "w" ? "1" : "8";
  const rookFrom = getSquare(
    `${isKingSideCastle ? "h" : "a"}${rank}`,
  );
  const rookTo = getSquare(
    `${isKingSideCastle ? "f" : "d"}${rank}`,
  );

  if (rookFrom && rookTo) {
    // Castling is one king move, never a separate rook tempo.
    const rook = state.squareToPieceId.get(rookFrom);
    if (rook) {
      state.squareToPieceId.delete(rookFrom);
      state.squareToPieceId.set(rookTo, rook);
    }
  }
}

function captureSnapshot(
  chess: Chess,
  state: PlayerState,
  nodeId: string,
  ply: number,
  fen: string,
): void {
  const result = getMetrics(chess, state);
  const score = calculateCompositeScore(result.metrics);

  const allSurvivingMinorsDeveloped =
    result.minorPiecesAvailable > 0 &&
    result.minorPiecesDeveloped === result.minorPiecesAvailable;

  if (
    state.completionPly === null &&
    allSurvivingMinorsDeveloped
  ) {
    state.completionPly = ply;
  }

  const metricDescriptions = [
    `Minor-piece development: ${result.metrics.minorDevelopment.toFixed(1)}%.`,
    `King safety: ${result.metrics.kingSafety.toFixed(1)}%.`,
    `Rook activity: ${result.metrics.rookActivity.toFixed(1)}%.`,
    `Queen activity: ${result.metrics.queenActivity.toFixed(1)}%.`,
    `Move efficiency: ${result.metrics.moveEfficiency.toFixed(1)}%.`,
  ];

  const snapshot: DevelopmentSnapshot = {
    nodeId,
    ply,
    fen,
    score,
    ...result.metrics,
    minorPiecesDeveloped: result.minorPiecesDeveloped,
    minorPiecesAvailable: result.minorPiecesAvailable,
    castled: result.castled,
    rooksConnected: result.rooksConnected,
    queenDeveloped: result.queenDeveloped,
    repeatedPieceMoves: result.repeatedPieceMoves,
    highlightedSquares: [...new Set(result.highlightedSquares)],
    explanation: metricDescriptions.join(" "),
    highlightedSquaresByMetric: {
  minorDevelopment: [
    ...new Set(result.highlightedSquaresByMetric.minorDevelopment),
  ],
  kingSafety: [
    ...new Set(result.highlightedSquaresByMetric.kingSafety),
  ],
  rookActivity: [
    ...new Set(result.highlightedSquaresByMetric.rookActivity),
  ],
  queenActivity: [
    ...new Set(result.highlightedSquaresByMetric.queenActivity),
  ],
  moveEfficiency: [],
},
  };

  state.snapshots.push(snapshot);
}

function finalize(state: PlayerState): DevelopmentAnalysis {
  const timeline = state.snapshots;
  const latest = timeline.at(-1);

  const averageScore =
    timeline.length === 0
      ? 0
      : timeline.reduce(
          (total, item) => total + item.score,
          0,
        ) / timeline.length;

  return {
    score: round(averageScore),
    sampledPositions: timeline.length,
    completed: state.completionPly !== null,
    completionPly: state.completionPly,
    minorPiecesDeveloped: latest?.minorPiecesDeveloped ?? 0,
    minorPiecesAvailable: latest?.minorPiecesAvailable ?? 0,
    castled: latest?.castled ?? false,
    rooksConnected: latest?.rooksConnected ?? false,
    queenDeveloped: latest?.queenDeveloped ?? false,
    repeatedPieceMoves: latest?.repeatedPieceMoves ?? 0,
    minorDevelopment: latest?.minorDevelopment ?? 0,
    kingSafety: latest?.kingSafety ?? 0,
    rookActivity: latest?.rookActivity ?? 0,
    queenActivity: latest?.queenActivity ?? 0,
    moveEfficiency: latest?.moveEfficiency ?? 0,
    timeline,
  };
}

export function analyzeGameDevelopment(
  mainline: MainlineData,
): {
  white: DevelopmentAnalysis;
  black: DevelopmentAnalysis;
} {
  const white = createPlayerState(mainline.startingFen, "w");
  const black = createPlayerState(mainline.startingFen, "b");

  let chess = new Chess(mainline.startingFen);

  if (detectGamePhase(mainline.startingFen, 1) !== "opening") {
    return { white: finalize(white), black: finalize(black) };
  }

  captureSnapshot(chess, white, "root", 0, mainline.startingFen);
  captureSnapshot(chess, black, "root", 0, mainline.startingFen);

  for (const move of mainline.moves) {
    if (detectGamePhase(move.beforeFen, move.ply) !== "opening") break;

    const from = getSquare(move.uci.slice(0, 2));
    const to = getSquare(move.uci.slice(2, 4));

    if (!from || !to) {
      throw new Error(`Invalid UCI move: ${move.uci}`);
    }

    const movingColor = chess.turn();
    const movingPiece = chess.get(from);

    if (!movingPiece) {
      throw new Error(`No piece found on ${from}.`);
    }

    const movingState = movingColor === "w" ? white : black;
    const opponentState = movingColor === "w" ? black : white;

    // Remove captured tracked pieces from their original identity map.
    const capturedId = opponentState.squareToPieceId.get(to);

    if (capturedId) {
      opponentState.squareToPieceId.delete(to);
    }

    applyTrackedMove(movingState, from, to, movingColor);

    // The saved mainline FEN is authoritative and also handles
    // en-passant, castling rights and promotion state.
    chess = new Chess(move.afterFen);

    captureSnapshot(
      chess,
      white,
      move.nodeId,
      move.ply,
      move.afterFen,
    );

    captureSnapshot(
      chess,
      black,
      move.nodeId,
      move.ply,
      move.afterFen,
    );
  }

  return {
    white: finalize(white),
    black: finalize(black),
  };
}