import { NextRequest, NextResponse } from "next/server";

import { withAuth } from "@/backend/lib/auth/withAuth";

import { explainMove } from "@/backend/ai/explainMove";
import { explainMoveRequestSchema } from "@/backend/ai/validation/moveExplanation-validation";

export const POST = withAuth(
    async (request: NextRequest) => {
        try {
            const body = await request.json();

            const validation =
                explainMoveRequestSchema.safeParse(body);

            if (!validation.success) {
                return NextResponse.json(
                    {
                        message: "Invalid request",
                        errors: validation.error.flatten(),
                    },
                    { status: 400 }
                );
            }

            const explanation = await explainMove(validation.data);

            return NextResponse.json({
                success: true,
                explanation,
            });

        } catch (error) {
            console.error("Move explanation error:", error);

            if (
                error instanceof Error &&
                error.message === "Stockfish analysis is not ready."
            ) {
                return NextResponse.json(
                    { message: error.message },
                    { status: 409 }
                );
            }

            return NextResponse.json(
                { message: "Unable to explain this move." },
                { status: 500 }
            );
        }
    }
);