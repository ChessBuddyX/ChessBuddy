
import { Chess, SQUARES } from "chess.js";

export type SpaceColor = "w" | "b";

export interface SquareInfluenceEntry {
  square: string;
  importance: number;
  whiteInfluence: number;
  blackInfluence: number;
  whiteAttackers: number;
  blackAttackers: number;
}

export interface SquareInfluenceResult {
  score: number;
  centralControl: number;
  territoryControl: number;
  controlledSquares: number;
  entries: SquareInfluenceEntry[];
}

export interface LegalInfluenceMap {
  byColor: Record<SpaceColor, Map<string, Set<string>>>;
  bySquare: Record<SpaceColor, Map<string, Set<string>>>;
}

const CORE_CENTER = new Set(["d4", "e4", "d5", "e5"]);

const clamp = (value: number): number =>
  Math.max(0, Math.min(100, value));

function getSquareImportance(square: string): number {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;

  const centerDistance =
    Math.abs(file - 3.5) + Math.abs(rank - 3.5);

  const centrality = 1 - centerDistance / 7;

  const outpostZone =
    file >= 2 && file <= 5 && rank >= 2 && rank <= 5
      ? 0.12
      : 0;

  const coreBonus = CORE_CENTER.has(square) ? 0.28 : 0;

  return 0.55 + centrality * 0.35 + outpostZone + coreBonus;
}

function setFenTurn(fen: string, color: SpaceColor): string {
  const fields = fen.trim().split(/\s+/);

  if (fields.length < 6) {
    throw new Error("Invalid FEN supplied to Space Control analysis.");
  }

  fields[1] = color;

  return fields.join(" ");
}

function getPieceInfluenceWeight(
  pieceType: string,
): number {
  switch (pieceType) {
    case "p": return 0.48;
    case "n": return 0.82;
    case "b": return 0.78;
    case "r": return 0.72;
    case "q": return 0.68;
    case "k": return 0.42;
    default: return 0;
  }
}

/**
 * Returns legal destination squares for every piece of each color.
 * The FEN turn is changed before generating moves so both sides
 * are evaluated independently.
 */
export function buildLegalInfluenceMap(
  fen: string,
): LegalInfluenceMap {
  const byColor: LegalInfluenceMap["byColor"] = {
    w: new Map(),
    b: new Map(),
  };

  const bySquare: LegalInfluenceMap["bySquare"] = {
    w: new Map(),
    b: new Map(),
  };

  for (const color of ["w", "b"] as const) {
    const chess = new Chess(
  setFenTurn(fen, color),
  { skipValidation: true },
);
    const moves = chess.moves({ verbose: true });

    for (const move of moves) {
      const destinations = byColor[color].get(move.from) ?? new Set<string>();
      destinations.add(move.to);
      byColor[color].set(move.from, destinations);

      const attackers = bySquare[color].get(move.to) ?? new Set<string>();
      attackers.add(move.from);
      bySquare[color].set(move.to, attackers);
    }
  }

  return { byColor, bySquare };
}

/**
 * Combines multiple piece contributions using:
 * 1 - product(1 - contribution)
 *
 * This saturates naturally and prevents a square attacked by
 * six pieces from being counted six times as six independent squares.
 */
export function combineInfluence(
  contributions: number[],
): number {
  const remaining = contributions.reduce(
    (product, contribution) =>
      product * (1 - clamp(contribution)),
    1,
  );

  return clamp(1 - remaining);
}


export function analyzeSquareInfluence(
  fen: string,
  color: SpaceColor,
): SquareInfluenceResult {
  const chess = new Chess(fen);
  const influence = buildLegalInfluenceMap(fen);

  let weightedControl = 0;
  let totalImportance = 0;
  let coreControl = 0;
  let coreImportance = 0;
  let territoryControl = 0;
  let territoryImportance = 0;
  let controlledSquares = 0;

  const entries: SquareInfluenceEntry[] = [];

  for (const square of SQUARES) {
    const importance = getSquareImportance(square);
    const whiteSources = influence.bySquare.w.get(square) ?? new Set<string>();
    const blackSources = influence.bySquare.b.get(square) ?? new Set<string>();

    const whiteContributions = [...whiteSources].map((source) => {
      const sourceSquare = SQUARES.find(
  (candidate) => candidate === source,
);

const piece = sourceSquare
  ? chess.get(sourceSquare)
  : undefined;
      return piece
        ? getPieceInfluenceWeight(piece.type) * 0.28
        : 0;
    });

    const blackContributions = [...blackSources].map((source) => {
      const sourceSquare = SQUARES.find(
  (candidate) => candidate === source,
);

const piece = sourceSquare
  ? chess.get(sourceSquare)
  : undefined;
      return piece
        ? getPieceInfluenceWeight(piece.type) * 0.28
        : 0;
    });

    const whiteInfluence = combineInfluence(whiteContributions);
    const blackInfluence = combineInfluence(blackContributions);

    const ownInfluence =
      color === "w" ? whiteInfluence : blackInfluence;

    const opponentInfluence =
      color === "w" ? blackInfluence : whiteInfluence;

    // A square under equal enemy influence is less secure as territory.
    const netInfluence = Math.max(
      0,
      ownInfluence - opponentInfluence * 0.55,
    );

    weightedControl += netInfluence * importance;
    totalImportance += importance;

    if (ownInfluence > 0.05) controlledSquares++;

    if (CORE_CENTER.has(square)) {
      coreControl += netInfluence * importance;
      coreImportance += importance;
    }

    const rank = Number(square[1]);
    const opponentHalf =
      color === "w" ? rank >= 5 : rank <= 4;

    if (opponentHalf) {
      territoryControl += netInfluence * importance;
      territoryImportance += importance;
    }

    entries.push({
      square,
      importance,
      whiteInfluence,
      blackInfluence,
      whiteAttackers: whiteSources.size,
      blackAttackers: blackSources.size,
    });
  }

  const score = totalImportance > 0
    ? clamp((weightedControl / totalImportance) * 100)
    : 0;

  const centralControl = coreImportance > 0
    ? clamp((coreControl / coreImportance) * 100)
    : 0;

  const territoryScore = territoryImportance > 0
    ? clamp((territoryControl / territoryImportance) * 100)
    : 0;

  return {
    score: Number(score.toFixed(2)),
    centralControl: Number(centralControl.toFixed(2)),
    territoryControl: Number(territoryScore.toFixed(2)),
    controlledSquares,
    entries,
  };
}
