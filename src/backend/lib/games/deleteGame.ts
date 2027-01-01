
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";
import Puzzle from "@/backend/models/Puzzle";
import { changeReview } from "../training/skillProfile";

type AuthUser = {
    userId: string;
};

interface RouteContext {
    params: Promise<{
        gameId: string;
    }>;
}

export async function deleteGame(
    user: AuthUser,
    context: RouteContext
) {
    await connectDB();

    const { gameId } = await context.params;

    if (!mongoose.isValidObjectId(gameId)) {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid game ID",
            },
            { status: 400 }
        );
    }

    const deletedGame = await changeReview(user.userId, gameId, () => Game.findOneAndDelete({
        _id: gameId,
        userId: user.userId,
    }).exec());

    if (!deletedGame) {
        return NextResponse.json(
            {
                success: false,
                message: "Game not found",
            },
            { status: 404 }
        );
    }

    await Promise.all([
        GameReview.deleteMany({ gameId: deletedGame._id, userId: user.userId }),
        Puzzle.deleteMany({ source: "mistake", sourceGameId: deletedGame._id, userId: user.userId }),
    ]);

    return NextResponse.json(
        {
            success: true,
            message: "Game and its review deleted successfully",
        },
        { status: 200 }
    );
}
