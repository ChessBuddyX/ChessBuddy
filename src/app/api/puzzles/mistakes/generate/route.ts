import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { isValidUciLine, getMistakeDifficulty, getMistakeRating } from "@/backend/lib/puzzles/puzzleApi";

import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";
import Puzzle from "@/backend/models/Puzzle";

interface GenerateMistakesBody {
  gameId: string;
}

interface GameNode {
  id: string;
  move: {
    color: "w" | "b";
    from: string;
    to: string;
    promotion?: string;
    before: string;
  } | null;
}

const MISTAKE_CLASSIFICATIONS = [
  "inaccuracy",
  "mistake",
  "blunder",
] as const;

type MistakeClassification =
  (typeof MISTAKE_CLASSIFICATIONS)[number];

export const POST = withAuth(
  async (request: NextRequest, user) => {
    await connectDB();

    let body: GenerateMistakesBody;

    try {
      body = (await request.json()) as GenerateMistakesBody;
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 },
      );
    }

    if (
      typeof body.gameId !== "string" ||
      !/^[a-f\d]{24}$/i.test(body.gameId)
    ) {
      return NextResponse.json(
        { success: false, message: "A valid gameId is required" },
        { status: 400 },
      );
    }

    // 1. Only allow games owned by this user.
    const game = await Game.findOne({
      _id: body.gameId,
      userId: user.userId,
    });

    if (!game) {
      return NextResponse.json(
        { success: false, message: "Game not found" },
        { status: 404 },
      );
    }

    // 2. Only generate puzzles from a completed review.
    const review = await GameReview.findOne({
      gameId: game._id,
      userId: user.userId,
      status: "completed",
    });

    if (!review) {
      return NextResponse.json(
        {
          success: false,
          message: "A completed game review is required",
        },
        { status: 409 },
      );
    }

    // Game.nodes is stored as a Mongoose Map.
    const nodes = game.nodes as unknown as Map<string, GameNode>;

    const candidates = review.moves.filter((move) =>
      MISTAKE_CLASSIFICATIONS.includes(
        move.classification as MistakeClassification,
      ),
    );

    let created = 0;
    let skipped = 0;

    for (const reviewMove of candidates) {
      const node = nodes.get(reviewMove.nodeId);

      // The node must represent the actual played move.
      if (!node?.move?.before) {
        skipped++;
        continue;
      }

      const playedMoveUci =
        `${node.move.from}${node.move.to}${node.move.promotion ?? ""}`;

      // Use the engine's best line. Ensure the first move is bestMoveUci.
      const bestLine = Array.isArray(reviewMove.bestLineUci)
        ? reviewMove.bestLineUci.filter(
            (move): move is string => typeof move === "string",
          )
        : [];

      const solutionMoves =
        bestLine[0] === reviewMove.bestMoveUci
          ? bestLine
          : [
              reviewMove.bestMoveUci,
              ...bestLine.filter(
                (move) => move !== reviewMove.bestMoveUci,
              ),
            ];

      // Do not save incomplete or illegal engine lines.
      if (
        !reviewMove.bestMoveUci ||
        !isValidUciLine(node.move.before, solutionMoves)
      ) {
        skipped++;
        continue;
      }

      const classification =
        reviewMove.classification as MistakeClassification;

      try {
        const result = await Puzzle.updateOne(
          {
            userId: user.userId,
            sourceGameId: game._id,
            sourceNodeId: reviewMove.nodeId,
            source: "mistake",
          },
          {
            $setOnInsert: {
              title: `${classification} on move ${reviewMove.ply}`,
              fen: node.move.before,
              sideToMove: node.move.color,
              solutionMoves,
              rating: getMistakeRating(reviewMove.expectedPointsLoss),
              difficulty: getMistakeDifficulty(classification),
              themes: [
                "gameReview",
                reviewMove.phase,
                classification,
              ],
              source: "mistake",
              userId: game.userId,
              sourceGameId: game._id,
              sourceReviewId: review._id,
              sourceNodeId: reviewMove.nodeId,
              sourcePly: reviewMove.ply,
              playedMoveUci,
              classification,
              isActive: true,
            },
          },
          {
            upsert: true,
            setDefaultsOnInsert: true,
          },
        );

        if (result.upsertedCount > 0) {
          created++;
        } else {
          skipped++;
        }
      } catch (error) {
        // Another request may have generated this node simultaneously.
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === 11000
        ) {
          skipped++;
          continue;
        }

        throw error;
      }
    }

    return NextResponse.json({
      success: true,
      message: "Mistake puzzle generation completed",
      summary: {
        candidates: candidates.length,
        created,
        skipped,
      },
    });
  },
);