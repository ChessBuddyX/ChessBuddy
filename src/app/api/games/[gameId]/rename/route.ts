import { NextRequest } from "next/server";

import { withAuth } from "@/backend/lib/auth/withAuth";
import { renameGame } from "@/backend/lib/games/renameGame";

interface RouteContext {
    params: Promise<{
        gameId: string;
    }>;
}

export const PATCH = withAuth<[RouteContext]>(
    async (request: NextRequest, user, context) => {
        return renameGame(request, user, context);
    }
);