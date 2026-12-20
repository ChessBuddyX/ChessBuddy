import { NextRequest, NextResponse } from "next/server";

import { withAuth } from "@/backend/lib/auth/withAuth";
import { explainOpening } from "@/backend/ai/explainOpening";
import { openingAnalysisRequestSchema } from "@/backend/ai/openingAnalysis-validation";

export const POST = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    const validation = openingAnalysisRequestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Invalid request",
          errors: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const analysis = await explainOpening(validation.data);

    return NextResponse.json({
      success: true,
      analysis,
    });
  } catch (error) {
    console.error("Opening analysis error:", error);

    if (
      error instanceof Error &&
      (error.message === "Stockfish analysis is not ready." ||
        error.message === "LLM environment variables are missing.")
    ) {
      return NextResponse.json(
        { message: error.message },
        { status: error.message.includes("Stockfish") ? 409 : 503 },
      );
    }

    return NextResponse.json(
      { message: "Unable to analyze this opening right now." },
      { status: 500 },
    );
  }
});
