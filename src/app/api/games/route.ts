
import { NextRequest } from "next/server";

import { withAuth } from "@/backend/lib/auth/withAuth";

import { createGame } from "@/backend/lib/games/createGame";
import { getGames } from "@/backend/lib/games/getGames";

export const POST = withAuth(
    async (request: NextRequest, user) => {
        return createGame(request, user);
    }
);

export const GET = withAuth(
    async (_request: NextRequest, user) => {
        return getGames(user);
    }
);
