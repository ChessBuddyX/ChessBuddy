import type { Player } from "./developer/scope";
import { connectDB } from "./mongodb";
import { createAppError } from "./errors/createAppError";
import { ANALYSIS_VERSION } from "./game-review/config";
import { activitySolves, excludedPersonalPuzzles } from "./training/activity";
import User, { type User as Account } from "@/backend/models/User";
import Game from "@/backend/models/Game";
import Review from "@/backend/models/GameReview";
import Progress from "@/backend/models/UserPuzzleProgress";
import { accountAccess, DAILY_LIMITS, TRIAL_DAYS, trialActivityDays, type Access, type Feature } from "@/types/access";
import { PHASES } from "@/types/game-review";

const fields = "username role trialDays trialHistoryLimit timeZone usage";
const dateKey = (date: Date) => date.toISOString().slice(0, 10);

type ActivityReview = {
  playerColor?: string | null;
  reviewedAt?: Date | null;
  createdAt?: Date;
  white: { phases: Record<typeof PHASES[number], { moveCount: number }> };
  black: { phases: Record<typeof PHASES[number], { moveCount: number }> };
};

export function reviewDay(review: ActivityReview) {
  const side = review.playerColor;
  const at = review.reviewedAt ?? review.createdAt;
  if (!at) return;
  // Completed study reviews are activity even though neither side is the player's.
  if (side === "study") return dateKey(at);
  if ((side === "white" || side === "black") && PHASES.some(phase => review[side].phases[phase].moveCount > 0)) {
    return dateKey(at);
  }
}

// Bootstrap existing accounts from the same events as the heatmap, without its 90-day cutoff.
async function history(userId: string, recorded: string[] = []) {
  const [progress, reviews] = await Promise.all([
    Progress.findOne({ userId }).select("dailyCompletions.dateKey personalSolves.puzzleId personalSolves.solvedAt practiceDays recallDays").lean(),
    Review.find({ userId, status: "completed", analysisVersion: ANALYSIS_VERSION, playerColor: { $in: ["white", "black", "study"] } })
      .select("gameId reviewedAt createdAt playerColor white.phases black.phases").lean(),
  ]);
  const [owned, solves] = await Promise.all([
    Game.find({ userId, _id: { $in: reviews.map(r => String(r.gameId)) } }).select("_id").lean(),
    activitySolves(userId, progress?.personalSolves ?? [], excludedPersonalPuzzles(reviews)),
  ]);
  const games = new Set(owned.map(game => String(game._id)));
  const dates = new Set(recorded);
  const now = new Date();
  for (const review of reviews) {
    const at = review.reviewedAt ?? review.createdAt;
    if (!at || at > now) continue;
    const day = reviewDay(review);
    if (day && games.has(String(review.gameId))) dates.add(day);
  }
  for (const item of progress?.dailyCompletions ?? []) dates.add(item.dateKey);
  for (const item of solves) if (item.solvedAt <= now) dates.add(dateKey(item.solvedAt));
  for (const counts of [progress?.practiceDays, progress?.recallDays]) {
    for (const [day, n] of counts instanceof Map ? counts : Object.entries(counts ?? {})) {
      if (n > 0) dates.add(day);
    }
  }
  return trialActivityDays(dates, dateKey(now));
}

function needsHistory(user: Pick<Account, "trialDays" | "trialHistoryLimit">) {
  // Unversioned accounts stopped recording after ten days. Recover later map events once.
  const previousLimit = user.trialHistoryLimit ?? 10;
  return user.trialDays == null || (user.trialDays.length >= previousLimit && user.trialDays.length < TRIAL_DAYS);
}

export async function getAccess(player: string | Player, zone?: string) {
  // playerFor has verified this workspace. Practice IDs have no User document,
  // and must never consume the developer's trial or daily quota.
  if (typeof player !== "string" && player.simulation) {
    const { role } = player.simulation;
    if (role !== "User" && role !== "Member" && role !== "Dev") throw createAppError("Invalid simulation.", 403);
    const access = accountAccess(role === "Member" ? "member" : role === "Dev" ? "dev" : "user", [], zone ?? "Asia/Kolkata");
    return { ...access, username: "Practice player" };
  }
  const userId = typeof player === "string" ? player : player.userId;
  await connectDB();
  let user = await User.findById(userId).select(fields).lean();
  if (!user) throw createAppError("Account not found.", 401);
  while (needsHistory(user) || (user.timeZone == null && zone)) {
    if (needsHistory(user)) {
      // If activity was added during the read, merge it on the next pass.
      const trialDays = await history(userId, user.trialDays);
      await User.updateOne({ _id: userId, trialDays: user.trialDays ?? null },
        { $set: { trialDays, trialHistoryLimit: TRIAL_DAYS } }, { timestamps: false });
    }
    if (user.timeZone == null && zone) {
      await User.updateOne({ _id: userId, timeZone: null }, { $set: { timeZone: zone } });
    }
    user = await User.findById(userId).select(fields).lean();
    if (!user) throw createAppError("Account not found.", 401);
  }
  const access = accountAccess(user.role ?? "user", user.trialDays ?? [], user.timeZone ?? "Asia/Kolkata", user.usage);
  return { ...access, username: user.username };
}

// Only successful Activity Map events call this. Never count a login or a page view.
export async function recordActivity(userId: string, day: string) {
  const result = await User.updateOne({
    _id: userId, trialDays: { $type: "array" }, ["trialDays." + (TRIAL_DAYS - 1)]: { $exists: false },
  }, { $addToSet: { trialDays: day } }, { timestamps: false });
  // A legacy account can complete a daily puzzle before visiting the dashboard.
  if (!result.matchedCount && await User.exists({ _id: userId, trialDays: null })) await getAccess(userId);
}

export class LimitError extends Error {
  readonly statusCode = 429;
  constructor(feature: Feature) {
    const label = { practice: "practice puzzles", reviews: "game reviews", imports: "game imports" }[feature];
    super("Daily limit of " + DAILY_LIMITS[feature] + " " + label + ". Your limit resets at 8 PM.");
  }
}

// Reserve the whole request before saving. The conditional increment serializes
// concurrent tabs. Refund failed writes only inside the original window.
export async function withQuota<T>(
  player: string | Player, feature: Feature, amount: number, save: () => Promise<T>,
  charged: (result: T) => number = () => amount,
  access?: Pick<Access, "limited" | "period">,
) {
  if (!amount) return save();
  const { limited, period } = access ?? await getAccess(player);
  if (!limited) return save();
  const userId = typeof player === "string" ? player : player.userId;
  const key = "usage." + feature;
  await User.updateOne({
    _id: userId, $or: [{ "usage.period": null }, { "usage.period": { $lt: period } }],
  }, { $set: { usage: { period, practice: 0, reviews: 0, imports: 0 } } });
  const reserved = await User.updateOne({
    _id: userId, "usage.period": period, [key]: { $lte: DAILY_LIMITS[feature] - amount },
  }, { $inc: { [key]: amount } });
  if (!reserved.modifiedCount) throw new LimitError(feature);
  let used = 0;
  try {
    const result = await save();
    used = charged(result);
    return result;
  } finally {
    if (used < amount) {
      await User.updateOne({ _id: userId, "usage.period": period }, { $inc: { [key]: used - amount } });
    }
  }
}
