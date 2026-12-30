import { withQuota } from "@/backend/lib/access";
import { NextRequest, NextResponse } from "next/server";
import {parse} from "@echecs/pgn";

import {connectDB} from "@/backend/lib/mongodb";
import Game from "@/backend/models/Game";

import { buildVariationTreeFromPgn } from "./buildVariationTreeFromPgn";

interface AuthUser {
    userId: string;
}

const MAX_PGN_SIZE = 1024 * 1024; // 1 MB

export async function importPgnGame(
    request: NextRequest,
    user: AuthUser
) {
    await connectDB();

    // Read request body.
    const body = await request.json().catch(() => null);

    if (!body || typeof body.pgn !== "string") {
        return NextResponse.json(
            { message: "A valid PGN string is required." },
            { status: 400 }
        );
    }

    const pgnText = body.pgn.trim();

    if (!pgnText) {
        return NextResponse.json(
            { message: "The PGN file is empty." },
            { status: 400 }
        );
    }

    // Limit upload size.
    if (Buffer.byteLength(pgnText, "utf8") > MAX_PGN_SIZE) {
        return NextResponse.json(
            { message: "PGN file must be smaller than 1 MB." },
            { status: 413 }
        );
    }

    // Collect parser errors.
    const parserErrors: string[] = [];

    const parsedGames = parse(pgnText, {
        onError(error) {
            parserErrors.push(
                `Line ${error.line}: ${error.message}`
            );
        },
    });

    if (parserErrors.length > 0) {
        return NextResponse.json(
            {
                message: "Unable to parse the PGN file.",
                errors: parserErrors,
            },
            { status: 400 }
        );
    }

    if (parsedGames.length === 0) {
        return NextResponse.json(
            { message: "No valid chess game was found in this PGN." },
            { status: 400 }
        );
    }

    // V1 supports one game per import.
    if (parsedGames.length !== 1) {
        return NextResponse.json(
            {
                message:
                    "Please import a PGN file containing exactly one game.",
            },
            { status: 400 }
        );
    }

    let importedGame;

    try {
        importedGame = buildVariationTreeFromPgn(
            parsedGames[0]
        );
    } catch (error) {
        return NextResponse.json(
            {
                message:
                    error instanceof Error
                        ? error.message
                        : "Invalid chess game in PGN.",
            },
            { status: 400 }
        );
    }

    // Save the variation tree, not the original PGN text.
    const game = await withQuota(user.userId, "imports", 1, () => Game.create({
        userId: user.userId,
        ...importedGame,
    }));

    return NextResponse.json(
        {
            message: "PGN imported successfully.",
            game: game.toObject({
                flattenMaps: true,
            }),
        },
        { status: 201 }
    );
}