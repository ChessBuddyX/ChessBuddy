import { reviewDay } from "@/backend/lib/access";
import { ANALYSIS_VERSION } from "@/backend/lib/game-review/config";
import { replayLine, savedMotifs } from "@/backend/lib/game-review/analysis/tactical-play/motifs";

import { buildInsights, reviewedTime, windowStart } from "@/backend/lib/training/insights";
import { dailyTraining } from "@/backend/lib/training/dailyTraining";
import { assignedTraining } from "./assignedTraining";
import { activitySolves, excludedPersonalPuzzles } from "./activity";
import { resultFor } from "./performance";
import { firstEligibleHouse, housesSolved, LEVEL_SIZE, PERSONAL_INTERVAL } from "@/backend/lib/training/personal";
import { repetitionsOf } from "@/backend/lib/training/repetition";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";
import Puzzle from "@/backend/models/Puzzle";
import User from "@/backend/models/User";
import Progress from "@/backend/models/UserPuzzleProgress";

// Reduce evaluations and clocks on the server. Do not expose engine lines or FENs.
const fields = ["gameId", "createdAt", "reviewedAt", "playerColor", "depth", "openingName",
  "moves.ply", "moves.nodeId", "moves.phase", "moves.classification", "moves.evaluationBeforeWhiteCp", "moves.bestMoveUci",
  "criticalMoments.nodeId", "criticalMoments.fen", "criticalMoments.sideToMove",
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

export async function dashboard(userId: string) {
  const now = new Date();
  const cutoff = new Date(windowStart(now, 180));
  const [owner, reviews, progress] = await Promise.all([
    User.findById(userId).select("username role botAwards").lean(),
    GameReview.find({
      userId, status: "completed", analysisVersion: ANALYSIS_VERSION,
      $or: [{ reviewedAt: { $gte: cutoff } }, { reviewedAt: null, createdAt: { $gte: cutoff } }],
    }).select(fields).lean(),
    Progress.findOne({ userId }).select("practiceQueue puzzleRating personalSolves dailyCompletions.dateKey practiceDays recallDays repetitions unreadLevels unreadRewards").lean(),
  ]);
  const allSolves = progress?.personalSolves ?? [];
  const excludedPuzzles = excludedPersonalPuzzles(reviews);
  const personalPuzzle = excludedPuzzles.length ? { $nor: excludedPuzzles } : {};
  const dueIds = progress ? [...repetitionsOf(progress)].filter(([, entry]) => entry.dueAt <= now).map(([id]) => id) : [];
  const [games, pending, due, solves] = await Promise.all([
    Game.find({ userId, _id: { $in: reviews.map((r) => String(r.gameId)) } })
      .select("title metadata.white metadata.black metadata.result metadata.clocks timeControl timeClass nodes.root.fen").lean(),
    Puzzle.find({
      source: "mistake", userId, ...personalPuzzle, isActive: true, verified: true, availableHouse: { $exists: true },
      _id: { $nin: allSolves.map((solve) => solve.puzzleId) },
    }).select("availableHouse rating").sort({ availableHouse: 1 }).lean(),
    dueIds.length ? Puzzle.countDocuments({
      _id: { $in: dueIds }, isActive: true,
      $or: [{ source: "library" }, { source: "mistake", userId, ...personalPuzzle, verified: true }],
    }) : 0,
    activitySolves(userId, allSolves, excludedPuzzles),
  ]);
  const byId = new Map(games.map((game) => [String(game._id), game]));
  const valid = reviews.flatMap((review) => {
    const game = byId.get(String(review.gameId));
    return game && reviewedTime(review) <= now.getTime() ? [{
      ...review, result: game.metadata?.result, clocks: game.metadata?.clocks,
      timeClass: game.timeClass, timeControl: game.timeControl, firstTurn: game.nodes?.root?.fen?.split(" ")[1],
    }] : [];
  }).sort((a, b) => reviewedTime(b) - reviewedTime(a));
  // Count study sessions on the map without attributing either player's moves to the account.
  const studies = new Map<string, number>();
  for (const review of valid) {
    if (review.playerColor !== "study") continue;
    const day = reviewDay(review);
    if (day) studies.set(day, (studies.get(day) ?? 0) + 1);
  }
  const played = valid.filter(r => r.playerColor === "white" || r.playerColor === "black");
  const completed = housesSolved(progress?.practiceQueue);
  // Only older reports lack motif tags. Fetch their saved lines in one batch,
  // never the position timelines, and keep the raw lines out of the response.
  const legacy = played.filter((review) => {
    const side = review.playerColor;
    return side && side !== "study" &&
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
  const last = Math.max(0, ...allSolves.map((solve) => solve.house));
  const houses = pending.map((p) => firstEligibleHouse(p.rating,
    Math.max(completed + 1, last + PERSONAL_INTERVAL, p.availableHouse!))).filter((h) => h !== null);
  const quarter = buildInsights(played, solves, 90, now);
  const month = buildInsights(played, solves, 30, now);
  const daily = new Set(progress?.dailyCompletions?.map(item => item.dateKey));
  const personal = new Map<string, number>();
  for (const solve of solves) {
    if (solve.solvedAt > now) continue;
    const day = solve.solvedAt.toISOString().slice(0, 10);
    personal.set(day, (personal.get(day) ?? 0) + 1);
  }
  const count = (days: Map<string, number> | Record<string, number> | undefined, date: string) =>
    (days instanceof Map ? days.get(date) : days?.[date]) ?? 0;
  return {
    due,
    training: await assignedTraining(userId, now, dailyTraining(played, month.games ? month : quarter, now), played),
    activity: quarter.daily.map(({ date, games }) => ({
      date, games: games ?? 0, studyReviews: studies.get(date) ?? 0,
      daily: daily.has(date), personal: personal.get(date) ?? 0,
      practice: count(progress?.practiceDays, date), recalls: count(progress?.recallDays, date),
    })),
    achievements: { levels: progress?.unreadLevels ?? [], bots: owner?.botAwards ?? {}, natural: progress?.unreadRewards },
    username: owner?.username,
    role: owner?.role ?? "user",
    completedLevels: Math.floor(completed / LEVEL_SIZE),
    rating: progress?.puzzleRating ?? 300,
    pending: houses.length,
    nextHouse: houses.length ? Math.min(...houses) : null,
    windows: {
      9: buildInsights(played, solves, 9, now),
      30: month,
      90: quarter,
    },
    recent: valid.filter((review) => reviewedTime(review) >= windowStart(now, 90)).map((review) => {
      const game = byId.get(String(review.gameId))!;
      const side = review.playerColor;
      const { white, black } = game.metadata ?? {};
      return {
        id: String(review.gameId), title: white && black ? white + " vs " + black : game.title,
        opponent: side === "white" ? black : side === "black" ? white : undefined,
        outcome: side && side !== "study" ? resultFor(review.result, side) : undefined,
        day: new Date(reviewedTime(review)).toISOString().slice(0, 10),
        side, depth: review.depth, opening: review.openingName,
        accuracy: side && side !== "study" ? review[side].accuracy : null,
      };
    }),
  };
}

export type DashboardData = Awaited<ReturnType<typeof dashboard>>;
