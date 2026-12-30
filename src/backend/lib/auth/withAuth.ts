
import { NextRequest, NextResponse } from "next/server";

import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";
import { guestCookie } from "@/lib/guest";
import { getAuthUser } from "./getAuthUser";

import { playerFor, preferences, type Player } from "../developer/scope";

export function withAuth<TArgs extends unknown[] = []>(
    handler: (
        request: NextRequest,
        user: Player,
        ...args: TArgs
    ) => Promise<NextResponse>,
    context: "owner" | "player" | "preferences" = "player",
) {
    return withErrorHandler(
        async (request: NextRequest, ...args: TArgs) => {
            if (context !== "owner" && request.cookies?.get(guestCookie)?.value === "1") {
                return NextResponse.json({ success: false, message: "Authentication required" }, { status: 401 });
            }
            const user = await getAuthUser();

            if (context === "owner") return handler(request, user, ...args);
            const player = await playerFor(request, user);
            if (context === "preferences") player.settings = await preferences(player);
            return handler(request, player, ...args);
        }
    );
}
