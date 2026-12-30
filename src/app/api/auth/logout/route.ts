import { NextResponse } from "next/server";

import { clearAuthCookie } from "@/backend/lib/auth/authCookie";
import { devCookie, revokeDevSession, setDevCookie } from "@/backend/lib/auth/devAccess";
import { getAuthUser } from "@/backend/lib/auth/getAuthUser";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";

export const POST = withErrorHandler(
    async (request) => {
        const grant = request.cookies.get(devCookie)?.value;
        if (grant) {
            const user = await getAuthUser().catch(() => null);
            if (user) {
                try {
                    await revokeDevSession(user.userId, request.cookies.get("token")?.value, grant);
                } catch {
                    // A database outage must not leave either cookie on this device.
                    const error = NextResponse.json({
                        success: false,
                        message: "Signed out locally. The developer session could not be revoked on the server.",
                    }, { status: 503 });
                    return clearAuthCookie(setDevCookie(error, ""));
                }
            }
        }
        const response = NextResponse.json({
            success: true,
            message: "Logged out successfully",
        });

        return clearAuthCookie(setDevCookie(response, ""));
    }
);
