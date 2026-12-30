import { NextResponse } from "next/server";

import { guestCookie } from "@/lib/guest";

const COOKIE_NAME = "token";

export function setAuthCookie(
    response: NextResponse,
    token: string
) {
    response.cookies.delete(guestCookie);
    response.cookies.delete("cb-simulation");
    response.cookies.set({
        name: COOKIE_NAME,
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
    });

    return response;
}

export function clearAuthCookie(response: NextResponse) {
    response.cookies.delete(guestCookie);
    response.cookies.delete("cb-simulation");
    response.cookies.set({
        name: COOKIE_NAME,
        value: "",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
    });

    return response;
}