import { NextResponse } from "next/server";
import { withAuth } from "@/backend/lib/auth/withAuth";
import { ANALYSIS_VERSION } from "@/backend/lib/game-review/config";
import { replayLine, savedMotifs } from "@/backend/lib/game-review/analysis/tactical-play/motifs";
import { connectDB } from "@/backend/lib/mongodb";
import { buildInsights, reviewedTime, windowStart } from "@/backend/lib/training/insights";
import { firstEligibleHouse, housesSolved, PERSONAL_INTERVAL } from "@/backend/lib/training/personal";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";
import Puzzle from "@/backend/models/Puzzle";
import User from "@/backend/models/User";
import Progress from "@/backend/models/UserPuzzleProgress";

// Only the FEN move number is sent to the dashboard. Skip engine lines and timelines.
const fields = ["gameId", "createdAt", "reviewedAt", "playerColor", "depth", "openingName",
  ...["white", "black"].flatMap((side) => [
    "accuracy", "counts", "phases",
    ...["score", "sampledPositions", "kingSafety", "minorDevelopment", "rookActivity", "moveEfficiency"]
      .map((field) => "analysis.development." + field),
    ...["score", "sampledPositions", "centralControl", "territoryControl", "pawnSpace", "opponentRestriction"]
      .map((field) => "analysis.spaceControl." + field),
    ...["score", "sampledPositions", "mobility", "coordination", "centralization", "outposts"]
      .map((field) => "analysis.pieceActivity." + field),
    ...["nodeId", "type", "color", "missedOpportunity", "ply", "fen", "playedMoveUci", "bestMoveUci", "evaluationLoss",
      "motifs.kind", "motifs.line"]
      .map((field) => "analysis.tacticalPlay.events." + field),
  ].map((field) => side + "." + field)),
].join(" ");

async function dashboard(userId: string) {
  const now = new Date();
  const cutoff = new Date(windowStart(now, 60));
  const [owner, reviews, progress] = await Promise.all([
    User.findById(userId).select("username").lean(),
    GameReview.find({
      userId, status: "completed", analysisVersion: ANALYSIS_VERSION,
      $or: [{ reviewedAt: { $gte: cutoff } }, { reviewedAt: null, createdAt: { $gte: cutoff } }],
    }).select(fields).lean(),
    Progress.findOne({ userId }).select("practiceQueue puzzleRating personalSolves").lean(),
  ]);
  const solves = progress?.personalSolves ?? [];
  const [games, pending] = await Promise.all([
    Game.find({ userId, _id: { $in: reviews.map((r) => String(r.gameId)) } }).select("title metadata.white metadata.black metadata.result").lean(),
    Puzzle.find({
      source: "mistake", userId, isActive: true, verified: true, availableHouse: { $exists: true },
      _id: { $nin: solves.map((solve) => solve.puzzleId) },
    }).select("availableHouse rating").sort({ availableHouse: 1 }).lean(),
  ]);
  const byId = new Map(games.map((game) => [String(game._id), game]));
  const valid = reviews.flatMap((review) => {
    const game = byId.get(String(review.gameId));
    return game ? [{ ...review, result: game.metadata?.result }] : [];
  }).sort((a, b) => reviewedTime(b) - reviewedTime(a));
  const completed = housesSolved(progress?.practiceQueue);
  // Only older reports lack motif tags. Fetch their saved lines in one batch,
  // never the position timelines, and keep the raw lines out of the response.
  const legacy = valid.filter((review) => {
    const side = review.playerColor;
    return side && side !== "study" && reviewedTime(review) >= windowStart(now, 30) &&
      review[side].analysis.tacticalPlay?.events.some((event) => !event.motifs);
  });
  if (legacy.length) {
    const originals = await GameReview.find({ userId, _id: { $in: legacy.map((review) => review._id) } })
      .select("depth white.analysis.tacticalPlay.events black.analysis.tacticalPlay.events").lean();
    const byReview = new Map(originals.map((review) => [String(review._id), review]));
    for (const review of legacy) {
      const side = review.playerColor;
      const full = byReview.get(String(review._id));
      if (!side || side === "study" || !full || full.depth !== review.depth) continue;
      const events = new Map(full[side].analysis.tacticalPlay.events.map((event) => [event.nodeId, event]));
      const opponent = full[side === "white" ? "black" : "white"];
      const previous = new Map(opponent?.analysis?.tacticalPlay?.events.map((event) => [event.ply, event]));
      for (const event of review[side].analysis.tacticalPlay.events) {
        const source = events.get(event.nodeId);
        if (event.motifs || !source || source.fen !== event.fen) continue;
        const prior = previous.get(source.ply - 1);
        const move = prior && replayLine(prior.fen, [prior.playedMoveUci])[0];
        event.motifs = savedMotifs(source, move?.captured && move.after === source.fen ? move.to : undefined);
      }
    }
  }
  const last = Math.max(0, ...solves.map((solve) => solve.house));
  const houses = pending.map((p) => firstEligibleHouse(p.rating,
    Math.max(completed + 1, last + PERSONAL_INTERVAL, p.availableHouse!))).filter((h) => h !== null);
  return {
    username: owner?.username,
    rating: progress?.puzzleRating ?? 300,
    pending: houses.length,
    nextHouse: houses.length ? Math.min(...houses) : null,
    windows: {
      9: buildInsights(valid, solves, 9, now),
      30: buildInsights(valid, solves, 30, now),
    },
    recent: valid.filter((review) => reviewedTime(review) >= windowStart(now, 30)).map((review) => {
      const game = byId.get(String(review.gameId))!;
      const side = review.playerColor;
      const { white, black } = game.metadata ?? {};
      return {
        id: String(review.gameId), title: white && black ? white + " vs " + black : game.title,
        day: new Date(reviewedTime(review)).toISOString().slice(0, 10),
        side, depth: review.depth, opening: review.openingName,
        accuracy: side && side !== "study" ? review[side].accuracy : null,
      };
    }),
  };
}

export type DashboardData = Awaited<ReturnType<typeof dashboard>>;

export const GET = withAuth(async (_request, user) => {
  await connectDB();
  return NextResponse.json(await dashboard(user.userId), { headers: { "Cache-Control": "private, no-store" } });
});
