import type { UserRole } from "./user";

// No current role uses the trial. Keep its policy separate from staff privileges.
export const playerPlans: Readonly<Record<UserRole, "full" | "standard" | "trial">> = {
  user: "full", member: "full", dev: "standard", admin: "standard",
};

export const TRIAL_DAYS = 30;
export const TRIAL_LOCK_LABEL = `Locked after ${TRIAL_DAYS} active days`;
export const TRIAL_ENDED_MESSAGE = `Your free trial ended after ${TRIAL_DAYS} active days on the Activity Map.`;
export const DAILY_LIMITS = { reviews: 3, imports: 10, practice: 3 } as const;
export const FREE_CHOICES = 3;
export const FREE_WEAKNESS_MOVES = 5;
export type Feature = keyof typeof DAILY_LIMITS;
export type Usage = Record<Feature, number> & { period: string };
export type Access = {
  username?: string;
  hasFullAccess: boolean;
  inTrial: boolean;
  limited: boolean;
  activeDays: number;
  timeZone: string;
  period: string;
  remaining: Record<Feature, number> | null;
};

// House positions are zero-based. The same three houses stay available for
// replay until reset, even if completing one advances the player to a new level.
export function practiceAllowed(position: number, solved: number, remaining?: number) {
  if (remaining === undefined) return true;
  const end = solved + remaining;
  return position >= end - DAILY_LIMITS.practice && position < end;
}

export function validZone(input: unknown) {
  if (typeof input !== "string" || !input || input.length > 80) return;
  try {
    return new Intl.DateTimeFormat("en", { timeZone: input }).resolvedOptions().timeZone;
  } catch {
    return;
  }
}

// The Activity Map uses UTC dates. Only the usage window follows local time.
export function usagePeriod(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const part = (name: string) => Number(parts.find(p => p.type === name)?.value);
  const startDay = part("day") - (part("hour") < 20 ? 1 : 0);
  return new Date(Date.UTC(part("year"), part("month") - 1, startDay)).toISOString().slice(0, 10);
}

export function trialActivityDays(dates: Iterable<string>, today: string) {
  return [...new Set(dates)].filter(day => day <= today).sort().slice(0, TRIAL_DAYS);
}

export function accountAccess(role: UserRole, dates: string[], timeZone: string, usage?: Usage, now = new Date()): Access {
  const today = now.toISOString().slice(0, 10);
  const days = trialActivityDays(dates, today);
  // The entire last active UTC day is included, even after the first event of that day.
  const onTrialPlan = playerPlans[role] === "trial";
  const limited = onTrialPlan && days.length === TRIAL_DAYS && days[TRIAL_DAYS - 1] < today;
  const period = usagePeriod(now, timeZone);
  const left = (feature: Feature) => DAILY_LIMITS[feature] - (usage?.period === period ? usage[feature] ?? 0 : 0);
  return {
    hasFullAccess: playerPlans[role] === "full",
    inTrial: onTrialPlan && !limited, limited, activeDays: days.length, timeZone, period,
    remaining: limited ? { reviews: left("reviews"), imports: left("imports"), practice: left("practice") } : null,
  };
}
