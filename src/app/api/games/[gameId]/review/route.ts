
import { withAuth } from "@/backend/lib/auth/withAuth";

import { getGameReview } from "@/backend/lib/games/review/getGameReview";
import { saveGameReview } from "@/backend/lib/games/review/saveGameReview";

interface RouteContext {
  params: Promise<{ gameId: string }>;
}

export const GET = withAuth<[RouteContext]>(
  async (request, user, context) =>
    getGameReview(request, user, context)
);

export const POST = withAuth<[RouteContext]>(
  async (request, user, context) =>
    saveGameReview(request, user, context)
);
