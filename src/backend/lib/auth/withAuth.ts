
import { NextRequest, NextResponse } from "next/server";

import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";
import { getAuthUser } from "./getAuthUser";

type AuthUser = Awaited<ReturnType<typeof getAuthUser>>;

export function withAuth<TArgs extends unknown[] = []>(
    handler: (
        request: NextRequest,
        user: AuthUser,
        ...args: TArgs
    ) => Promise<NextResponse>
) {
    return withErrorHandler(
        async (request: NextRequest, ...args: TArgs) => {
            const user = await getAuthUser();

            return handler(request, user, ...args);
        }
    );
}
