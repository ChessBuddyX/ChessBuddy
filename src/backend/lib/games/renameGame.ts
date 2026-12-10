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

export async function renameGame(
    request: NextRequest,
    user: AuthUser,
    context: RouteContext
) {
    await connectDB();

    const { gameId } = await context.params;

    if (!mongoose.isValidObjectId(gameId)) {
        return NextResponse.json(
            { success: false, message: "Invalid game ID" },
            { status: 400 }
        );
    }

    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid request body" },
            { status: 400 }
        );
    }

    if (
        !body ||
        typeof body !== "object" ||
        !("title" in body) ||
        typeof body.title !== "string"
    ) {
        return NextResponse.json(
            { success: false, message: "A valid title is required" },
            { status: 400 }
        );
    }

    const title = body.title.trim();

    if (!title || title.length > 100) {
        return NextResponse.json(
            {
                success: false,
                message: "Title must be between 1 and 100 characters",
            },
            { status: 400 }
        );
    }

    const game = await Game.findOneAndUpdate(
        {
            _id: gameId,
            userId: user.userId,
        },
        {
            $set: { title },
        },
        {
            new: true,
            runValidators: true,
        }
    );

    if (!game) {
        return NextResponse.json(
            { success: false, message: "Game not found" },
            { status: 404 }
        );
    }

    return NextResponse.json(
        {
            success: true,
            message: "Game renamed successfully",
            game: game.toObject({ flattenMaps: true }),
        },
        { status: 200 }
    );
}