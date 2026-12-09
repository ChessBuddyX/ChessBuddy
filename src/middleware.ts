
import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const AUTH_ROUTES = ["/login", "/signup"];

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    const token = request.cookies.get("token")?.value;

    const isAuthRoute = AUTH_ROUTES.includes(pathname);

    // No token: allow auth pages, redirect protected pages.
    if (!token) {
        if (isAuthRoute) {
            return NextResponse.next();
        }

        const loginUrl = new URL("/login", request.url);

        loginUrl.searchParams.set(
            "next",
            pathname + request.nextUrl.search
        );

        return NextResponse.redirect(loginUrl);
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

        // Already authenticated users should not visit login/signup.
        if (isAuthRoute) {
            return NextResponse.redirect(
                new URL("/", request.url)
            );
        }

        return NextResponse.next();

    } catch {
        // Invalid or expired token.
        const loginUrl = new URL("/login", request.url);

        loginUrl.searchParams.set(
            "next",
            pathname + request.nextUrl.search
        );

        const response = NextResponse.redirect(loginUrl);

        // Remove invalid cookie.
        response.cookies.delete("token");

        return response;
    }
}

export const config = {
    matcher: [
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
