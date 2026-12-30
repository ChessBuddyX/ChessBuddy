import { bots } from "@/lib/bots";
import { medals } from "@/lib/botMastery";
import { chapters, levels } from "@/app/components/puzzles/village";
import { initialAccount, type Account } from "@/lib/rewards";
import type { Overlay } from "@/lib/developer";
import { loadMastery } from "../games/loadMastery";
import { housesSolved, LEVEL_SIZE } from "../training/personal";
import { ANALYSIS_VERSION } from "../game-review/config";
import Progress from "@/backend/models/UserPuzzleProgress";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";

export async function naturalAccount(userId?: string) {
  const earnedAt: Record<string, number> = {};
  const natural: Account = {
    ...initialAccount, rating: 300, completed: 0, streak: 0, unread: [],
    mastery: bots.map(() => 0), title: "", flags: [], overrides: {},
  };
  if (!userId) return { natural, earnedAt };
  const since = new Date(Date.now() - 91 * 86400000);
  const [progress, rows, reviews] = await Promise.all([
    Progress.findOne({ userId }).select("practiceQueue puzzleRating practiceDays recallDays personalSolves.solvedAt dailyCompletions.dateKey levelDates").lean(),
    loadMastery(userId, undefined, true),
    GameReview.find({ userId, status: "completed", analysisVersion: ANALYSIS_VERSION,
      $or: [{ reviewedAt: { $gte: since } }, { reviewedAt: null, createdAt: { $gte: since } }] })
      .select("reviewedAt createdAt").lean(),
  ]);
  const day = (value: Date) => value.toISOString().slice(0, 10);
  const active = new Set([
    ...Object.keys(progress?.practiceDays ?? {}), ...Object.keys(progress?.recallDays ?? {}),
    ...(progress?.dailyCompletions ?? []).map(item => item.dateKey),
    ...(progress?.personalSolves ?? []).map(item => day(item.solvedAt)),
    ...reviews.map(item => day(item.reviewedAt ?? item.createdAt ?? new Date(0))),
  ]);
  while (natural.streak < 90 && active.has(day(new Date(Date.now() - natural.streak * 86400000)))) natural.streak++;
  natural.completed = Math.floor(housesSolved(progress?.practiceQueue) / LEVEL_SIZE);
  natural.rating = progress?.puzzleRating ?? 300;
  natural.medals = rows.map(row => medals.map((_, i) => !!row.unlocked[i]));
  natural.mastery = natural.medals.map(row => row.filter(Boolean).length);
  natural.legendary = rows.map(row => !!row.legendaryGame);
  for (const [level, date] of Object.entries(progress?.levelDates ?? {})) {
    const time = new Date(date).getTime();
    earnedAt["house-" + level] = time;
    const chapter = chapters.find(c => c.last === Number(level));
    if (chapter) earnedAt["badge-" + chapter.number] = time;
    if (Number(level) === levels.length) earnedAt.mythic = time;
  }
  const ids = rows.flatMap(row => [...row.unlocked, row.legendaryGame]).filter(Boolean);
  const games = ids.length ? await Game.find({ userId, source: "bot", externalGameId: { $in: ids } }).select("externalGameId playedAt").lean() : [];
  const dates = new Map(games.map(g => [g.externalGameId, g.playedAt?.getTime()]));
  rows.forEach((row, i) => {
    const time = dates.get(row.legendaryGame);
    if (time) earnedAt["legendary-" + i] = time;
    row.unlocked.forEach((id, j) => {
      const when = dates.get(id);
      if (when) earnedAt[bots[i].id + "-" + j] = when;
    });
  });
  return { natural, earnedAt };
}

export function masteryView(rows: Awaited<ReturnType<typeof loadMastery>>, settings?: Overlay) {
  if (!settings) return rows;
  const award = (key: string, original: string, earned: boolean) => {
    const mode = settings.overrides?.[key];
    return mode === "Unlock" || (mode !== "Lock" && earned) ? original || "developer" : "";
  };
  return rows.map((row, i) => {
    const count = settings.mastery?.[i];
    const unlocked = medals.map((_, j) => award(bots[i].id + "-" + j, row.unlocked[j],
      settings.medals?.[i]?.[j] ?? (count === undefined ? !!row.unlocked[j] : count > j)));
    return { ...row, unlocked, legendaryGame: award("legendary-" + i, row.legendaryGame,
      settings.legendary?.[i] ?? (count === undefined ? !!row.legendaryGame : count === medals.length)),
      progress: count === undefined ? row.progress : medals.map((m, j) => unlocked[j] ? m.target : 0) };
  });
}
