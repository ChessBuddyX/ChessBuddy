import type { DashboardData } from "@/app/api/dashboard/route";
import type { Insights } from "@/backend/lib/training/insights";

export type ProfileReport = Pick<Insights, "days" | "daily" | "games" | "results" | "blunders" | "mistakes"
  | "opportunities" | "missed" | "indicators" | "prior"> & Partial<Pick<Insights, "inaccuracies" | "priorBlunders">>;

export type ActivityDay = DashboardData["activity"][number];

export function volume(day: ActivityDay) {
  return day.games + (day.studyReviews ?? 0) + day.practice + day.personal + Number(day.daily) + day.recalls;
}

export function activityStats(days: ActivityDay[]) {
  let active = 0, streak = 0, best = 0;
  for (const day of days) {
    if (volume(day)) {
      active++;
      streak++;
      best = Math.max(best, streak);
    } else {
      streak = 0;
    }
  }
  return { active, streak, best };
}
