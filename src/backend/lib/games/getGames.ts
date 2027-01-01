
import { NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import Game from "@/backend/models/Game";

type AuthUser = {
    userId: string;
};

export async function getGames(user: AuthUser) {
    await connectDB();

    const games = await Game.find({
        userId: user.userId,
    })
        .sort({ updatedAt: -1 })
        .select("_id title currentNodeId createdAt updatedAt source playerColor playedAt timeClass metadata.white metadata.black")
        .lean();

    return NextResponse.json({
        success: true,
        games: games.map((game) => ({
            id: game._id.toString(),
            title: game.title,
            source: game.source,
            playerColor: game.source === "bot" ? game.playerColor : undefined,
            metadata: game.source === "chesscom" ? game.metadata : undefined,
            playedAt: game.playedAt,
            timeClass: game.timeClass,
            currentNodeId: game.currentNodeId,
            createdAt: game.createdAt,
            updatedAt: game.updatedAt,
        })),
    });
}
