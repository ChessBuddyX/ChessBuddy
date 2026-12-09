import { NextResponse } from "next/server";

function isAppError(
    error: unknown
): error is Error & { statusCode: number } {
    return (
        error instanceof Error &&
        "statusCode" in error &&
        typeof error.statusCode === "number"
    );
}

export function errorHandler(error: unknown) {
    // MongoDB duplicate key error
    if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
    ) {
        return NextResponse.json(
            {
                success: false,
                message: "Email or username already exists",
            },
            { status: 409 }
        );
    }

    if (isAppError(error)) {
        return NextResponse.json(
            {
                success: false,
                message: error.message,
            },
            {
                status: error.statusCode,
            }
        );
    }

    console.error("[API ERROR]", error);

    return NextResponse.json(
        {
            success: false,
            message: "Internal server error",
        },
        {
            status: 500,
        }
    );
}