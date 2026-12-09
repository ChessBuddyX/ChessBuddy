
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import Game from "@/backend/models/Game";
import { connectDB } from "@/backend/lib/mongodb";

import {
    updateGameSchema,
    validateVariationTree,
} from "@/backend/lib/validations/game-validation";

type AuthUser = {
    userId: string;
};

interface RouteContext {
    params: Promise<{
        gameId: string;
    }>;
}

export async function updateGame(
    request: NextRequest,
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

    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid request body",
            },
            { status: 400 }
        );
    }

    const parsed = updateGameSchema.safeParse(body);

    if (!parsed.success) {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid game data",
                errors: parsed.error.flatten(),
            },
            { status: 400 }
        );
    }

    const {
        title,
        nodes,
        currentNodeId,
        forwardNodeIds,
        __v: expectedVersion,
    } = parsed.data;

    if (
        !validateVariationTree(
            nodes,
            currentNodeId,
            forwardNodeIds
        )
    ) {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid variation tree",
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

    if (game.__v !== expectedVersion) {
        return NextResponse.json(
            {
                success: false,
                message: "Game was updated elsewhere. Fetch the latest version before saving.",
                code: "VERSION_CONFLICT",
            },
            { status: 409 }
        );
    }

    game.set({
        ...(title !== undefined && { title }),
        nodes,
        currentNodeId,
        forwardNodeIds,
    });

    try {
        await game.save();
    } catch (error) {
        if (error instanceof mongoose.Error.VersionError) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Game was updated elsewhere. Fetch the latest version before saving.",
                    code: "VERSION_CONFLICT",
                },
                { status: 409 }
            );
        }

        throw error;
    }

    return NextResponse.json(
        {
            success: true,
            message: "Game saved successfully",
            game: game.toObject({
                flattenMaps: true,
            }),
        },
        { status: 200 }
    );
}
