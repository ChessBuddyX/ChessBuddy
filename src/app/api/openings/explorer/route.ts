
import { NextRequest, NextResponse } from "next/server";

import { withAuth } from "@/backend/lib/auth/withAuth";

import { getOpeningExplorer } from "@/backend/lib/openings/getOpeningExplorer";

import type { OpeningExplorerSource } from "@/types/opening-explorer";

export const GET = withAuth(
  async (request: NextRequest) => {
    const searchParams = request.nextUrl.searchParams;

    const fen = searchParams.get("fen");

    const source = searchParams.get("source") ?? "lichess";
    const movesParam = searchParams.get("moves");
    const parsedMoves = movesParam ? Number(movesParam) : 5;
    const movesLimit = Number.isFinite(parsedMoves) ? parsedMoves : 5;

    if (!fen) {
      return NextResponse.json(
        {
          success: false,
          message: "FEN is required.",
        },
        { status: 400 },
      );
    }

    if (source !== "lichess" && source !== "masters") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid explorer source.",
        },
        { status: 400 },
      );
    }

    const data = await getOpeningExplorer(
      fen,
      source as OpeningExplorerSource,
      movesLimit,
    );

    return NextResponse.json({
      success: true,
      data,
    });
  },
);
