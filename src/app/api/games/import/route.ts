import { NextRequest } from "next/server";

import { withAuth } from "@/backend/lib/auth/withAuth";
import { importPgnGame } from "@/backend/lib/games/pgn/importPgnGame";


export const POST = withAuth(
    async (request: NextRequest, user) => {
        return importPgnGame(request, user);
    }
);