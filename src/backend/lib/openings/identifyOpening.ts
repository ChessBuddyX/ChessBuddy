
import openingIndex from "@/backend/lib/opening-data/openings.json";

export interface OpeningInfo {
  eco: string;
  name: string;
  pgn: string;
  plyCount: number;
  matchedAtPly: number;
}

interface PositionInPath {
  fen: string;
}

interface OpeningEntry {
  eco: string;
  name: string;
  pgn: string;
  plyCount: number;
}

const openings = openingIndex as Record<string, OpeningEntry>;

/**
 * Converts FEN to its EPD position key.
 *
 * EPD consists of:
 * piece placement, active color, castling rights, en-passant square.
 */
function getPositionKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(" ");
}

/**
 * Finds the most recent named opening position in the selected path.
 *
 * Searching backwards means we return the most specific opening
 * that the current position has reached.
 *
 * Position matching also supports transpositions.
 */
export function identifyOpening(
  path: readonly PositionInPath[],
): OpeningInfo | null {
  for (let i = path.length - 1; i >= 0; i--) {
    const positionKey = getPositionKey(path[i].fen);
    const match = openings[positionKey];

    if (match) {
      return {
        ...match,
        matchedAtPly: i,
      };
    }
  }

  return null;
}
/**
 * Checks whether this exact position exists in the ECO database.
 * Unlike identifyOpening(), it does not search earlier positions.
 */
export function identifyOpeningAtPosition(
    fen: string,
): OpeningInfo | null {
    const positionKey = getPositionKey(fen);
    const match = openings[positionKey];

    if (!match) return null;

    return {
        ...match,
        matchedAtPly: 0,
    };
}