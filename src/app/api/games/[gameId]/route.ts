

import { withAuth } from "@/backend/lib/auth/withAuth";
import { getGame } from "@/backend/lib/games/getGame";
import { updateGame } from "@/backend/lib/games/updateGame";
import { deleteGame } from "@/backend/lib/games/deleteGame";

interface RouteContext {
    params: Promise<{
        gameId: string;
    }>;
}

export const GET = withAuth<[RouteContext]>(
    async (request, user, context) => {
        return getGame(request, user, context);
    }
);

export const PATCH = withAuth<[RouteContext]>(
    async (request, user, context) => {
        return updateGame(request, user, context);
    }
);
export const DELETE = withAuth<[RouteContext]>(
    async (_request, user, context) => {
        return deleteGame(user, context);
    }
);
