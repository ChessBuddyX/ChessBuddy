"use client";

import { useEffect, useSyncExternalStore } from "react";
import { invalidateDashboard, loadAccess, resetAccountRequests } from "./accountRequests";
import { guestSession, playerStorage } from "./playerStorage";
import { resetLockedPreferences } from "./freePreferences";
import { usePathname } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { DAILY_LIMITS, usagePeriod, type Access, type Feature } from "@/types/access";

let current: Access | null = null;
let version = 0;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(access: Access | null) {
  current = access;
  listeners.forEach(notify => notify());
}

export function useAccess() {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

async function syncAccess(mode: "startup" | "check" | "refresh") {
  const request = ++version;
  try {
    const access = await loadAccess(mode);
    if (request === version && access !== current) {
      if (current && current.hasFullAccess !== access.hasFullAccess) invalidateDashboard();
      if (access.limited) {
        try { resetLockedPreferences(playerStorage, access.username); }
        catch { /* In-memory access checks still apply without browser storage. */ }
      }
      publish(access);
    }
    return access;
  } catch (error) {
    if (request === version && error instanceof Error && error.cause === 401) publish(null);
    // Keep the last known limits on a temporary network failure.
    return null;
  }
}

// A completed action can change the allowance even if we just read it.
export function refreshAccess() {
  return syncAccess("refresh");
}

// Keep the Activity Map and trial progress in sync after a confirmed event.
export function refreshActivity() {
  invalidateDashboard();
  return refreshAccess();
}

export function checkAccess() {
  return syncAccess("check");
}

export function AccessSession() {
  const path = usePathname();
  const signedIn = !guestSession && !["/login", "/signup", "/forgot-password", "/reset-password"].includes(path);
  useEffect(() => {
    if (!signedIn) {
      version++;
      resetAccountRequests();
      publish(null);
      return;
    }
    void syncAccess("startup");
    // Keep open tabs current across UTC day changes and local 8 PM resets.
    let today = new Date().toISOString().slice(0, 10);
    let timer: number;
    const check = (focused = false) => {
      const now = new Date();
      const day = now.toISOString().slice(0, 10);
      const reset = day !== today || (!!current && usagePeriod(now, current.timeZone) !== current.period);
      if (reset || focused || !current) void syncAccess(reset ? "refresh" : "check");
      today = day;
    };
    const onFocus = () => check(true);
    const tick = () => {
      check();
      timer = window.setTimeout(tick, 60000 - Date.now() % 60000);
    };
    timer = window.setTimeout(tick, 60000 - Date.now() % 60000);
    window.addEventListener("focus", onFocus);
    return () => {
      version++;
      window.clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [signedIn, path]);
  return null;
}

const labels = { reviews: "Game reviews", practice: "Practice puzzles", imports: "Game imports" };
export function Allowance({ feature }: { feature: Feature }) {
  const remaining = useAccess()?.remaining?.[feature];
  if (remaining === undefined) return null;
  return <p role="status" className="flex items-center gap-2 py-2 text-xs font-semibold text-muted">
    {!remaining && <LockKeyhole size={14} />}
    {labels[feature]} · {remaining}/{DAILY_LIMITS[feature]} left · Resets at 8 PM
  </p>;
}
