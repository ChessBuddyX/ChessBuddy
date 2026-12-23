
import { Chess, SQUARES, type Square } from "chess.js";

import type {
    SpaceControlAnalysis,
    SpaceControlEvidence,
    SpaceControlMetrics,
    SpaceControlPiecePair,
    SpaceControlSnapshot,
} from "@/types/game-review";

import type { MainlineData } from "@/backend/lib/games/getMainline";

type Color = "w" | "b";

interface PositionSample {
    nodeId: string;
    ply: number;
    fen: string;
}

interface SpaceAccumulator {
    score: number;
    centralControl: number;
    territoryControl: number;
    pawnSpace: number;
    opponentRestriction: number;
    sampledPositions: number;
    timeline: SpaceControlSnapshot[];
}

interface BoardPiece {
    square: Square;
    type: "p" | "n" | "b" | "r" | "q" | "k";
    color: Color;
}

const CORE_CENTER: Square[] = ["d4", "e4", "d5", "e5"];

const EXTENDED_CENTER: Square[] = [
    "c3", "d3", "e3", "f3",
    "c4", "d4", "e4", "f4",
    "c5", "d5", "e5", "f5",
    "c6", "d6", "e6", "f6",
];

const clamp = (value: number): number =>
    Math.max(0, Math.min(100, value));

const round = (value: number): number =>
    Number(value.toFixed(2));

function getOpponent(color: Color): Color {
    return color === "w" ? "b" : "w";
}

function getBoardPieces(chess: Chess): BoardPiece[] {
    return SQUARES.flatMap((square) => {
        const piece = chess.get(square);

        if (!piece) return [];

        return [{
            square,
            type: piece.type,
            color: piece.color,
        }];
    });
}

function getAttackers(
    chess: Chess,
    square: Square,
    color: Color,
): Square[] {
    return chess.attackers(square, color);
}

function getAttackedSquares(
    chess: Chess,
    color: Color,
): Square[] {
    return SQUARES.filter(
        (square) => getAttackers(chess, square, color).length > 0,
    );
}

function isOpponentHalf(square: Square, color: Color): boolean {
    const rank = Number(square[1]);

    return color === "w" ? rank >= 5 : rank <= 4;
}

function isAdvancedPawn(piece: BoardPiece): boolean {
    if (piece.type !== "p") return false;

    const rank = Number(piece.square[1]);

    return piece.color === "w" ? rank >= 4 : rank <= 5;
}

function isSupportedByPawn(
    chess: Chess,
    pawnSquare: Square,
    color: Color,
): boolean {
    return getAttackers(chess, pawnSquare, color).some(
        (square) => chess.get(square)?.type === "p",
    );
}

function isPassedPawn(
    pieces: BoardPiece[],
    pawn: BoardPiece,
): boolean {
    if (pawn.type !== "p") return false;

    const pawnFile = pawn.square.charCodeAt(0);
    const pawnRank = Number(pawn.square[1]);
    const opponent = getOpponent(pawn.color);

    return !pieces.some((piece) => {
        if (piece.type !== "p" || piece.color !== opponent) {
            return false;
        }

        const enemyFile = piece.square.charCodeAt(0);
        const enemyRank = Number(piece.square[1]);

        const sameOrAdjacentFile =
            Math.abs(enemyFile - pawnFile) <= 1;

        const ahead =
            pawn.color === "w"
                ? enemyRank > pawnRank
                : enemyRank < pawnRank;

        return sameOrAdjacentFile && ahead;
    });
}

function getPawnSpace(
    chess: Chess,
    color: Color,
    pieces: BoardPiece[],
): number {
    const advancedPawns = pieces.filter(
        (piece) => piece.color === color && isAdvancedPawn(piece),
    );

    const pawnTargets = new Set<Square>();

    for (const pawn of pieces) {
        if (pawn.color !== color || pawn.type !== "p") continue;

        const fileIndex = pawn.square.charCodeAt(0) - 97;
        const rank = Number(pawn.square[1]);
        const targetRank = rank + (color === "w" ? 1 : -1);

        for (const offset of [-1, 1]) {
            const targetFileIndex = fileIndex + offset;

            if (
                targetFileIndex < 0 ||
                targetFileIndex > 7 ||
                targetRank < 1 ||
                targetRank > 8
            ) {
                continue;
            }

            const targetFile = String.fromCharCode(
                97 + targetFileIndex,
            );

            const target = `${targetFile}${targetRank}` as Square;

            if (isOpponentHalf(target, color)) {
                pawnTargets.add(target);
            }
        }
    }

    const advancementScore = Math.min(
        100,
        (advancedPawns.length / 4) * 100,
    );

    const pawnControlScore = Math.min(
        100,
        (pawnTargets.size / 8) * 100,
    );

    return clamp(
        advancementScore * 0.6 +
        pawnControlScore * 0.4,
    );
}

function getConnectedPiecePairs(
    chess: Chess,
    pieces: BoardPiece[],
    color: Color,
): SpaceControlPiecePair[] {
    const friendlyPieces = pieces.filter(
        (piece) => piece.color === color && piece.type !== "k",
    );

    const targetsByPiece = new Map<Square, Set<Square>>();

    for (const piece of friendlyPieces) {
        const targets = new Set<Square>();

        for (const target of SQUARES) {
            if (
                getAttackers(chess, target, color).includes(piece.square)
            ) {
                targets.add(target);
            }
        }

        targetsByPiece.set(piece.square, targets);
    }

    const pairs: SpaceControlPiecePair[] = [];

    for (let firstIndex = 0; firstIndex < friendlyPieces.length; firstIndex++) {
        const first = friendlyPieces[firstIndex];

        if (!first) continue;

        for (
            let secondIndex = firstIndex + 1;
            secondIndex < friendlyPieces.length;
            secondIndex++
        ) {
            const second = friendlyPieces[secondIndex];

            if (!second) continue;

            const firstTargets = targetsByPiece.get(first.square);
            const secondTargets = targetsByPiece.get(second.square);

            if (!firstTargets || !secondTargets) continue;

            let sharedTargets = 0;

            for (const target of firstTargets) {
                if (secondTargets.has(target)) {
                    sharedTargets++;
                }
            }

            const firstDefendsSecond =
                getAttackers(chess, second.square, color).includes(
                    first.square,
                );

            const secondDefendsFirst =
                getAttackers(chess, first.square, color).includes(
                    second.square,
                );

            if (
                sharedTargets >= 2 ||
                firstDefendsSecond ||
                secondDefendsFirst
            ) {
                pairs.push({
                    firstSquare: first.square as Square,
                    secondSquare: second.square as Square,
                });
            }
        }
    }

    return pairs;
}

function buildEvidence(
    chess: Chess,
    color: Color,
): SpaceControlEvidence {
    const opponent = getOpponent(color);
    const pieces = getBoardPieces(chess);

    const friendlyPieces = pieces.filter(
        (piece) => piece.color === color && piece.type !== "k",
    );

    const enemyPieces = pieces.filter(
        (piece) => piece.color === opponent && piece.type !== "k",
    );

    const controlledSquares = getAttackedSquares(chess, color);

    const stableSquares = controlledSquares.filter((square) => {
        const ownAttackers = getAttackers(chess, square, color).length;
        const enemyAttackers = getAttackers(chess, square, opponent).length;

        return ownAttackers > enemyAttackers;
    });

    const contestedSquares = SQUARES.filter((square) => {
        const ownAttackers = getAttackers(chess, square, color).length;
        const enemyAttackers = getAttackers(chess, square, opponent).length;

        return ownAttackers > 0 && enemyAttackers > 0;
    });

    const unstableFriendlyPieces = friendlyPieces
        .filter((piece) => {
            const ownDefenders = getAttackers(
                chess,
                piece.square,
                color,
            ).length;

            const enemyAttackers = getAttackers(
                chess,
                piece.square,
                opponent,
            ).length;

            return (
                enemyAttackers > 0 &&
                enemyAttackers >= ownDefenders
            );
        })
        .map((piece) => piece.square);

    const defendedFriendlyPieces = friendlyPieces
        .filter(
            (piece) =>
                getAttackers(chess, piece.square, color).length > 0,
        )
        .map((piece) => piece.square);

    const attackedFriendlyPieces = friendlyPieces
        .filter(
            (piece) =>
                getAttackers(chess, piece.square, opponent).length > 0,
        )
        .map((piece) => piece.square);

    const connectedPiecePairs = getConnectedPiecePairs(
        chess,
        pieces,
        color,
    );

    const connectedSquares = new Set<Square>();

    for (const pair of connectedPiecePairs) {
  const firstSquare = SQUARES.find(
    (square) => square === pair.firstSquare,
  );

  const secondSquare = SQUARES.find(
    (square) => square === pair.secondSquare,
  );

  if (firstSquare) connectedSquares.add(firstSquare);
  if (secondSquare) connectedSquares.add(secondSquare);
}

    const isolatedPieces = friendlyPieces
        .filter((piece) => !connectedSquares.has(piece.square))
        .map((piece) => piece.square);

    const advancedPawns = pieces
        .filter(
            (piece) =>
                piece.color === color && isAdvancedPawn(piece),
        )
        .map((piece) => piece.square);

    const supportedAdvancedPawns = advancedPawns.filter(
        (square) => isSupportedByPawn(chess, square, color),
    );

    const unsupportedAdvancedPawns = advancedPawns.filter(
        (square) => !supportedAdvancedPawns.includes(square),
    );

    const passedPawns = pieces
        .filter(
            (piece) =>
                piece.color === color &&
                piece.type === "p" &&
                isPassedPawn(pieces, piece),
        )
        .map((piece) => piece.square);

    const pressuredOpponentPieces = enemyPieces
        .filter(
            (piece) =>
                getAttackers(chess, piece.square, color).length > 0,
        )
        .map((piece) => piece.square);

    return {
        controlledSquares,
        stableSquares,
        contestedSquares,
        unstableFriendlyPieces,
        defendedFriendlyPieces,
        attackedFriendlyPieces,
        connectedPiecePairs,
        isolatedPieces,
        advancedPawns,
        supportedAdvancedPawns,
        unsupportedAdvancedPawns,
        passedPawns,
        pressuredOpponentPieces,
    };
}

export function analyzeSpaceControlPosition(
    fen: string,
    color: Color,
): SpaceControlMetrics {
    const chess = new Chess(fen);
    const opponent = getOpponent(color);

    const coreControlled = CORE_CENTER.filter(
        (square) => chess.isAttacked(square, color),
    ).length;

    const extendedControlled = EXTENDED_CENTER.filter(
        (square) => chess.isAttacked(square, color),
    ).length;

    const coreScore =
        (coreControlled / CORE_CENTER.length) * 100;

    const extendedScore =
        (extendedControlled / EXTENDED_CENTER.length) * 100;

    const centralControl = clamp(
        coreScore * 0.65 + extendedScore * 0.35,
    );

    const opponentHalfSquares = SQUARES.filter(
        (square) => isOpponentHalf(square, color),
    );

    const controlledTerritory = opponentHalfSquares.filter(
        (square) => chess.isAttacked(square, color),
    ).length;

    const territoryControl = clamp(
        (controlledTerritory / opponentHalfSquares.length) * 100,
    );

   const pieces = getBoardPieces(chess).filter(
  (piece) => piece.color === color && piece.type !== "k",
);
    const pawnSpace = getPawnSpace(chess, color, pieces);

    const opponentPieces = pieces.filter(
        (piece) => piece.color === opponent && piece.type !== "k",
    );

    const pressuredPieces = opponentPieces.filter(
        (piece) => chess.isAttacked(piece.square, color),
    ).length;

    const opponentRestriction =
        opponentPieces.length === 0
            ? 0
            : clamp(
                (pressuredPieces / opponentPieces.length) * 100,
            );

   const evidence = buildEvidence(chess, color);

const squareInfluence = clamp(
  centralControl * 0.65 + territoryControl * 0.35,
);

const controlledCount = evidence.controlledSquares.length;

const controlStability =
  controlledCount === 0
    ? 0
    : clamp(
        (evidence.stableSquares.length / controlledCount) * 100,
      );



let pieceCoordination = 0;

if (pieces.length >= 2) {
  const connectedPieces = new Set<string>();

  for (const pair of evidence.connectedPiecePairs) {
    connectedPieces.add(pair.firstSquare);
    connectedPieces.add(pair.secondSquare);
  }

  pieceCoordination = clamp(
    (connectedPieces.size / pieces.length) * 100,
  );
}

const score = clamp(
  squareInfluence * 0.25 +
    controlStability * 0.25 +
    pieceCoordination * 0.2 +
    pawnSpace * 0.15 +
    opponentRestriction * 0.15,
);

    return {
  score: round(score),
  squareInfluence: round(squareInfluence),
  controlStability: round(controlStability),
  pieceCoordination: round(pieceCoordination),
  centralControl: round(centralControl),
  territoryControl: round(territoryControl),
  pawnSpace: round(pawnSpace),
  opponentRestriction: round(opponentRestriction),
};
}

function analyzePositionEvidence(
    fen: string,
    color: Color,
): SpaceControlEvidence {
    return buildEvidence(new Chess(fen), color);
}

function createAccumulator(): SpaceAccumulator {
    return {
        score: 0,
        centralControl: 0,
        territoryControl: 0,
        pawnSpace: 0,
        opponentRestriction: 0,
        sampledPositions: 0,
        timeline: [],
    };
}

function addSample(
    accumulator: SpaceAccumulator,
    sample: PositionSample,
    metrics: SpaceControlMetrics,
    color: Color,
): void {
    accumulator.score += metrics.score;
    accumulator.centralControl += metrics.centralControl;
    accumulator.territoryControl += metrics.territoryControl;
    accumulator.pawnSpace += metrics.pawnSpace;
    accumulator.opponentRestriction += metrics.opponentRestriction;
    accumulator.sampledPositions++;

    accumulator.timeline.push({
        nodeId: sample.nodeId,
        ply: sample.ply,
        fen: sample.fen,
        ...metrics,
        evidence: analyzePositionEvidence(sample.fen, color),
    });
}

function finalize(
  accumulator: SpaceAccumulator,
): SpaceControlAnalysis {
  const count = accumulator.sampledPositions;

  if (count === 0) {
    return {
      score: 0,
      squareInfluence: 0,
      controlStability: 0,
      pieceCoordination: 0,
      centralControl: 0,
      territoryControl: 0,
      pawnSpace: 0,
      opponentRestriction: 0,
      sampledPositions: 0,
      timeline: [],
    };
  }

  const totals = accumulator.timeline.reduce(
    (result, snapshot) => ({
      score: result.score + snapshot.score,
      squareInfluence:
        result.squareInfluence + snapshot.squareInfluence,
      controlStability:
        result.controlStability + snapshot.controlStability,
      pieceCoordination:
        result.pieceCoordination + snapshot.pieceCoordination,
      centralControl:
        result.centralControl + snapshot.centralControl,
      territoryControl:
        result.territoryControl + snapshot.territoryControl,
      pawnSpace: result.pawnSpace + snapshot.pawnSpace,
      opponentRestriction:
        result.opponentRestriction + snapshot.opponentRestriction,
    }),
    {
      score: 0,
      squareInfluence: 0,
      controlStability: 0,
      pieceCoordination: 0,
      centralControl: 0,
      territoryControl: 0,
      pawnSpace: 0,
      opponentRestriction: 0,
    },
  );

  return {
    score: round(totals.score / count),
    squareInfluence: round(totals.squareInfluence / count),
    controlStability: round(totals.controlStability / count),
    pieceCoordination: round(totals.pieceCoordination / count),
    centralControl: round(totals.centralControl / count),
    territoryControl: round(totals.territoryControl / count),
    pawnSpace: round(totals.pawnSpace / count),
    opponentRestriction: round(
      totals.opponentRestriction / count,
    ),
    sampledPositions: count,
    timeline: accumulator.timeline,
  };
}
export function analyzeGameSpaceControl(
    mainline: MainlineData,
): {
    white: SpaceControlAnalysis;
    black: SpaceControlAnalysis;
} {
    const white = createAccumulator();
    const black = createAccumulator();

    const samples: PositionSample[] = [
        {
            nodeId: "root",
            ply: 0,
            fen: mainline.startingFen,
        },
        ...mainline.moves.map((move) => ({
            nodeId: move.nodeId,
            ply: move.ply,
            fen: move.afterFen,
        })),
    ];

    for (const sample of samples) {
        const whiteMetrics = analyzeSpaceControlPosition(
            sample.fen,
            "w",
        );

        const blackMetrics = analyzeSpaceControlPosition(
            sample.fen,
            "b",
        );

        addSample(white, sample, whiteMetrics, "w");
        addSample(black, sample, blackMetrics, "b");
    }

    return {
        white: finalize(white),
        black: finalize(black),
    };
}
