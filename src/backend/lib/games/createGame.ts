
import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import Game from "@/backend/models/Game";
import { analysisSchema, validateVariationTree } from "@/backend/lib/validations/game-validation";
import { botGame } from "./botGame";
import { ownedBot } from "./customBots";
import type { Player } from "../developer/scope";
import { loadMastery } from "./loadMastery";

import type { VariationNode } from "@/types/chess/game";

const INITIAL_FEN =
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export async function createGame(
    request: NextRequest,
    user: Player
) {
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

    if (
        typeof body !== "object" ||
        body === null ||
        Array.isArray(body)
    ) {
        return NextResponse.json(
            {
                success: false,
                message: "Invalid request body",
            },
            { status: 400 }
        );
    }

    if ("botGame" in body) {
        const input = body.botGame;
        const custom = input && typeof input === "object" && "customId" in input
            ? await ownedBot(user, input.customId) : undefined;
        const completed = botGame(input, custom);
        if (!completed) {
            return NextResponse.json({ success: false, message: "Invalid computer game" }, { status: 400 });
        }
        await connectDB();
        const game = await Game.findOneAndUpdate(
            { userId: user.userId, source: "bot", externalGameId: completed.externalGameId },
            { $setOnInsert: { ...completed, createdAt: completed.playedAt, updatedAt: completed.playedAt } },
            { upsert: true, returnDocument: "after", timestamps: false }
        ).select("_id");
        const won = completed.metadata?.result === (completed.playerColor === "white" ? "1-0" : "0-1");
        const mastery = won && !custom ? await loadMastery(user.userId, completed.externalGameId) : undefined;
        return NextResponse.json({ success: true, id: game!._id.toString(), mastery }, { status: 201 });
    }

    const { title, analysis } = body as Record<string, unknown>;

    let gameTitle = "Untitled game";

    if (title !== undefined) {
        if (typeof title !== "string") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Title must be a string",
                },
                { status: 400 }
            );
        }

        gameTitle = title.trim();

        if (!gameTitle || gameTitle.length > 100) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Title must be between 1 and 100 characters",
                },
                { status: 400 }
            );
        }
    }

    const rootNode: VariationNode = {
        id: "root",
        parentId: null,
        move: null,
        fen: INITIAL_FEN,
        childrenIds: [],
        mainChildId: null,
        lastVisitedChildId: null,
    };

    const parsed = analysisSchema.safeParse(analysis === undefined ? {
        nodes: { root: rootNode },
        currentNodeId: "root",
        forwardNodeIds: [],
    } : analysis);

    if (!parsed.success || !validateVariationTree(
        parsed.data.nodes, parsed.data.currentNodeId, parsed.data.forwardNodeIds
    )) {
        return NextResponse.json(
            { success: false, message: "Invalid analysis or variation tree" },
            { status: 400 }
        );
    }

    await connectDB();
    const game = await Game.create({
        userId: user.userId,
        title: gameTitle,
        ...parsed.data,
        schemaVersion: 1,
    });

    return NextResponse.json(
        {
            success: true,
            message: "Game created successfully",
            game: game.toObject({
                flattenMaps: true,
            }),
        },
        { status: 201 }
    );
}
