
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import Game from "@/backend/models/Game";
import { connectDB } from "@/backend/lib/mongodb";

type AuthUser = {
    userId: string;
};

interface RouteContext {
    params: Promise<{
        gameId: string;
    }>;
}

export async function getGame(
    _request: NextRequest,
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

    const game = await Game.findOne({
        _id: gameId,
        userId: user.userId,
    });

    if (!game) {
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
            game: game.toObject({
                flattenMaps: true,
            }),
        },
        { status: 200 }
    );
}
