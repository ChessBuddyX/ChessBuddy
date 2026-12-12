
import { Chess } from "chess.js";

import type {
  OpeningExplorerData,
  OpeningExplorerSource,
} from "@/types/opening";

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
): Promise<OpeningExplorerData> {
  const token = process.env.LICHESS_API_TOKEN;

  if (!token) {
    throw createError(
      "Lichess API token is not configured.",
      503,
    );
  }

  const normalizedFen = normalizeFen(fen);

  const cacheKey = `${source}:${normalizedFen}`;

  // Return cached response if available.
  const cached = explorerCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const params = new URLSearchParams();

  params.set("variant", "standard");
  params.set("fen", normalizedFen);
  params.set("moves", "12");
  params.set("topGames", "0");

  if (source === "lichess") {
    params.set("recentGames", "0");
  }

  const url =
    `https://explorer.lichess.org/${source}?${params.toString()}`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "User-Agent": "Chessmind (https://github.com/ChessBuddyX/ChessBuddy)",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    if (response.status === 429) {
      throw createError(
        "Lichess rate limit reached. Please try again later.",
        429,
      );
    }

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      throw createError(
        "Lichess rejected the API token. Check your configuration.",
        502,
      );
    }

    throw createError(
      "Unable to retrieve opening statistics from Lichess.",
      502,
    );
  }

  const result = (await response.json()) as LichessResponse;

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
