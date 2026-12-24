

import { connection, NextRequest, NextResponse } from "next/server";
import { errorHandler } from "./errorHandler";

export function withErrorHandler<TArgs extends unknown[]>(
  handler: (
    request: NextRequest,
    ...args: TArgs
  ) => Promise<NextResponse>
) {
  return async (
    request: NextRequest,
    ...args: TArgs
  ): Promise<NextResponse> => {
    // Keep prerendering interruptions outside the API error handler.
    await connection();
    try {
      return await handler(request, ...args);
    } catch (error: unknown) {
      return errorHandler(error);
    }
  };
}
