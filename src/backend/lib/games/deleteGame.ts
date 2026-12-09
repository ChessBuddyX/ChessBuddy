
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/backend/lib/mongodb";
import Game from "@/backend/models/Game";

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

    const deletedGame = await Game.findOneAndDelete({
        _id: gameId,
        userId: user.userId,
    });

    if (!deletedGame) {
        return NextResponse.json(
            {
                success: false,
                message: "Game not found",
            },
            { status: 404 }
        );
    }

    return NextResponse.json(
        {
            success: true,
            message: "Game deleted successfully",
        },
        { status: 200 }
    );
}
