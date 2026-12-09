import { NextResponse } from "next/server";

import { clearAuthCookie } from "@/backend/lib/auth/authCookie";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";

export const POST = withErrorHandler(
    async () => {
        const response = NextResponse.json({
            success: true,
            message: "Logged out successfully",
        });

        return clearAuthCookie(response);
    }
);