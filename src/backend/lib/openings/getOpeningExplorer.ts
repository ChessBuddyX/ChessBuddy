
import { Chess } from "chess.js";

import type {
  OpeningExplorerData,
  OpeningExplorerSource,
} from "@/types/opening-explorer";
import axios from "axios";

interface LichessResponse {
  opening: {
    eco: string;
    name: string;
  } | null;
  white: number;
  draws: number;
  black: number;
  moves: {
    uci: string;
    san: string;
    averageRating: number;
    white: number;
    draws: number;
    black: number;
    opening: {
      eco: string;
      name: string;
    } | null;
  }[];
}

interface CacheEntry {
  data: OpeningExplorerData;
  expiresAt: number;
}

const CACHE_TTL = 60 * 1000;
const MAX_CACHE_SIZE = 300;

const explorerCache = new Map<string, CacheEntry>();

function createError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

function normalizeFen(fen: string): string {
  try {
    return new Chess(fen).fen();
  } catch {
    throw createError("Invalid chess position.", 400);
  }
}

export async function getOpeningExplorer(
  fen: string,
  source: OpeningExplorerSource = "lichess",
  movesLimit = 5,
): Promise<OpeningExplorerData> {
  const token = process.env.LICHESS_API_TOKEN;

  if (!token) {
    throw createError(
      "Lichess API token is not configured.",
      503,
    );
  }

  const normalizedFen = normalizeFen(fen);

  const clampedMoves = Math.max(1, Math.min(12, Math.floor(movesLimit)));
  const cacheKey = `${source}:${clampedMoves}:${normalizedFen}`;

  // Return cached response if available.
  const cached = explorerCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const params = new URLSearchParams();

  params.set("variant", "standard");
  params.set("fen", normalizedFen);
  params.set("moves", String(clampedMoves));
  params.set("topGames", "0");

  if (source === "lichess") {
    params.set("recentGames", "0");
  }
 let response;

try {
    response = await axios.get<LichessResponse>(
        `https://explorer.lichess.org/${source}`,
        {
            params: Object.fromEntries(params),
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/json",
                "User-Agent": "Chessmind",
            },
            timeout: 10_000,
        }
    );
} catch (error) {
    if (axios.isAxiosError(error)) {
        if (error.response?.status === 429) {
            throw createError(
                "Lichess rate limit exceeded. Please try again later.",
                429
            );
        }

        if (
            error.response?.status === 401 ||
            error.response?.status === 403
        ) {
            throw createError(
                "Lichess API authentication failed.",
                502
            );
        }
    }

    throw createError(
        "Unable to fetch opening explorer data from Lichess.",
        502
    );
}

const result = response.data;

  const data: OpeningExplorerData = {
    opening: result.opening ?? null,
    white: result.white ?? 0,
    draws: result.draws ?? 0,
    black: result.black ?? 0,
    moves: (result.moves ?? []).map((move) => ({
      uci: move.uci,
      san: move.san,
      averageRating: move.averageRating ?? 0,
      white: move.white ?? 0,
      draws: move.draws ?? 0,
      black: move.black ?? 0,
      opening: move.opening ?? null,
    })),
  };

  // Keep the cache bounded.
  if (explorerCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = explorerCache.keys().next().value;

    if (oldestKey) {
      explorerCache.delete(oldestKey);
    }
  }

  explorerCache.set(cacheKey, {
    data,
    expiresAt: Date.now() + CACHE_TTL,
  });

  return data;
}
