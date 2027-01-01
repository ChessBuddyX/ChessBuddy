"use client";

import type { DashboardData } from "./api/dashboard/route";
import type { Notices } from "./components/AchievementNotices";
import { isDeveloper } from "@/types/user";
import type { Access } from "@/types/access";
import { resetClientRequests } from "./clientRequests";

// Reuse reads in this tab through a remount or a burst of focus events. Explicit
// changes invalidate immediately. A failed read must never block the next retry.
function sharedRead<T>(maxAge: number) {
  let entry: { promise: Promise<T>; expires: number; refreshing?: boolean } | undefined;
  function clear() { entry = undefined; }
  function read(load: () => Promise<T>, refresh = false) {
    // A refresh supersedes a cached or startup read. Concurrent refreshes share it.
    if (entry && (refresh ? entry.refreshing : Date.now() < entry.expires)) return entry.promise;
    const next = { promise: load(), expires: Infinity, refreshing: refresh };
    entry = next;
    next.promise.then(
      () => { next.refreshing = false; next.expires = Date.now() + maxAge; },
      () => { if (entry === next) clear(); },
    );
    return next.promise;
  }
  function replace(value: T) {
    entry = { promise: Promise.resolve(value), expires: Date.now() + maxAge };
  }
  return { read, clear, replace };
}

type DashboardResponse = DashboardData & { access: Access };
// The access check can finish well before the dashboard hydrates. Keep all
// three startup reads fresh for the same interval, including slow page loads.
const report = sharedRead<DashboardResponse>(30_000);
const access = sharedRead<Access>(30_000);
const notices = sharedRead<Notices>(30_000);

function zoneHeaders() {
  return { "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone };
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  if (!response.ok) throw new Error("Request failed", { cause: response.status });
  return response.json();
}

export const invalidateDashboard = report.clear;
export const invalidateAchievements = notices.clear;
export const rememberAchievements = notices.replace;

export function resetAccountRequests() {
  resetClientRequests();
  report.clear();
  access.clear();
  notices.clear();
}

export function loadDashboard() {
  return report.read(() => json<DashboardResponse>("/api/dashboard", { headers: zoneHeaders() }));
}

// On a direct dashboard visit all three consumers share the report request.
// Outside the dashboard, or if the report fails, only load the small resource.
function startingOnDashboard() {
  return typeof window !== "undefined" && window.location.pathname === "/dashboard";
}

export function loadAccess(mode: "startup" | "check" | "refresh" = "check") {
  return access.read(async () => {
    if (mode === "startup" && startingOnDashboard()) {
      try { return (await loadDashboard()).access; }
      catch (error) { if (error instanceof Error && error.cause === 401) throw error; }
    }
    return json<Access>("/api/access", { method: "POST", headers: zoneHeaders() });
  }, mode === "refresh");
}

export function loadAchievements(initial = false) {
  return notices.read(async () => {
    if (initial && startingOnDashboard()) {
      try {
        const dashboard = await loadDashboard();
        // Developer deliveries and scheduled notices are scoped to the active workspace.
        if (!dashboard.simulation && !isDeveloper(dashboard.role)) return dashboard.achievements;
      }
      catch (error) { if (error instanceof Error && error.cause === 401) throw error; }
    }
    return json<Notices>("/api/achievements");
  });
}
