
import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { developerRoles } from "@/types/user";

import { guestCookie, guestDestination } from "@/lib/guest";

const AUTH_ROUTES = ["/login", "/signup"];

// Only offer login for existing protected pages. Unknown paths and restricted
// console paths must produce the same response for signed-out visitors.
const loginDestinations = [
    /^\/(?:analysis|dashboard|learn(?:\/named-checkmates)?|puzzles|settings(?:\/appearance)?|testing)?$/,
    /^\/games(?:\/[^/]+(?:\/review)?)?$/,
    /^\/openings(?:\/[^/]+)?$/,
    /^\/play(?:\/computer|\/local|\/custom)?$/,
    /^\/test(?:\/dev(?:\/users)?|\/reef|\/forest|\/village|\/learn)?$/,
];

function missingPage(request: NextRequest) {
    return NextResponse.rewrite(new URL("/404", request.url), {
        status: 404,
        headers: { "Cache-Control": "private, no-store" },
    });
}

async function developerPage(request: NextRequest, userId: string, sessionVersion: number) {
    const { connectDB } = await import("@/backend/lib/mongodb");
    const { default: User } = await import("@/backend/models/User");
    await connectDB();
    const allowed = await User.exists({
        _id: userId, role: { $in: [...developerRoles] },
        sessionVersion: sessionVersion === 0 ? { $in: [0, null] } : sessionVersion,
    });
    if (!allowed) return missingPage(request);

    const response = NextResponse.next();
    response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
    response.headers.set("X-Frame-Options", "DENY");
    return response;
}

function signedOut(request: NextRequest) {
    const { pathname } = request.nextUrl;
    if (AUTH_ROUTES.includes(pathname)) return NextResponse.next();
    if (guestDestination(pathname) && request.cookies.get(guestCookie)?.value === "1") return NextResponse.next();
    if (!loginDestinations.some(route => route.test(pathname))) {
        return missingPage(request);
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    // Recovery and re-authentication must work even with a revoked session cookie.
    if (["/forgot-password", "/reset-password", "/login"].includes(pathname)) return NextResponse.next();
    const isDeveloperPage = pathname === "/dev" || pathname.startsWith("/dev/");
    const token = request.cookies.get("token")?.value;
    if (!token) return signedOut(request);
    // A developer previewing Guest still has a signed-in owner cookie.
    if (request.cookies.get(guestCookie)?.value === "1" && /^\/play\/custom\/?$/.test(pathname)) {
        return NextResponse.redirect(new URL("/play", request.url));
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET is not configured");
    }

    try {
        const { payload } = await jwtVerify(
            token,
            new TextEncoder().encode(secret)
        );

        // Make sure the token contains a valid user ID.
        if (typeof payload.userId !== "string") {
            throw new Error("Invalid authentication token");
        }

        if (isDeveloperPage) {
            const version = payload.sessionVersion ?? 0;
            if (typeof version !== "number") return missingPage(request);
            return developerPage(request, payload.userId, version);
        }

        // Already authenticated users should not visit signup.
        if (AUTH_ROUTES.includes(pathname)) {
            return NextResponse.redirect(
                new URL("/", request.url)
            );
        }

        return NextResponse.next();

    } catch {
        const response = signedOut(request);

        // Remove invalid cookie.
        response.cookies.delete("token");

        return response;
    }
}

export const config = {
    matcher: [
        "/dev/:path*",
        /*
         * Exclude:
         * - API routes (protected separately using withAuth)
         * - Next.js internal assets
         * - Static files
         * - Favicon
         */
        "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
    ],
};
