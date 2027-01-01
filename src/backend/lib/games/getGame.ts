
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import Game from "@/backend/models/Game";
import User from "@/backend/models/User";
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

    const saved = game.toObject({ flattenMaps: true });
    if (saved.source === "chesscom") delete saved.playerColor;
    if (saved.source === "bot" && saved.playerColor && saved.metadata?.[saved.playerColor] === "You") {
        const owner = await User.findById(user.userId).select("username").lean();
        if (owner?.username) saved.metadata[saved.playerColor] = owner.username;
    }

    return NextResponse.json(
        {
            success: true,
            game: saved,
        },
        { status: 200 }
    );
}
