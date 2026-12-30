"use client";

import { apiFetch } from "@/app/clientRequests";
import { useEffect, useSyncExternalStore } from "react";
import { invalidateAchievements, loadAchievements, rememberAchievements } from "../accountRequests";
import { levelRewards, levels } from "./puzzles/village";

type Notices = { levels: number[]; bots: Record<string, boolean> };
const none: Notices = { levels: [], bots: {} };
const empty = { unread: none, shown: none, completed: 0 };
const endpoint = "/api/achievements";
const listeners = new Set<() => void>();
let inbox = empty;
let version = 0;
let channel: BroadcastChannel | undefined;

function publish(unread: Notices, shown = inbox.shown) {
  // A different tab can earn a level after this dashboard was fetched.
  const completed = Math.max(inbox.completed, ...unread.levels);
  inbox = { unread, shown, completed };
  listeners.forEach(listener => listener());
}

async function refresh(initial = false) {
  const request = ++version;
  try {
    const data = await loadAchievements(initial);
    if (request === version && data !== inbox.unread && Array.isArray(data?.levels) && data.bots) publish(data);
  } catch {
    // Keep the last known state until focus returns or another award arrives.
  }
}

function onFocus() { void refresh(); }

function onChange() {
  version++;
  invalidateAchievements();
  if (listeners.size) void refresh();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("chessbuddy.achievements");
      channel.onmessage = onChange;
    }
    window.addEventListener("focus", onFocus);
    void refresh(true);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.removeEventListener("focus", onFocus);
    channel?.close();
    channel = undefined;
    version++;
    inbox = empty;
  };
}

export function achievementsChanged() {
  channel?.postMessage("refresh");
  onChange();
}

export function countAchievements(data: Notices) {
  let count = Object.values(data.bots).filter(Boolean).length;
  for (const number of new Set(data.levels)) {
    const level = levels[number - 1];
    if (level) count += levelRewards(level).length;
  }
  return count;
}

export function useUnreadAchievementCount() {
  return useSyncExternalStore(subscribe, () => countAchievements(inbox.unread), () => 0);
}

export function achievementLabel(count: number) {
  return `${count} new achievement${count === 1 ? "" : "s"}`;
}

// Keep earlier tags visible through acknowledgements and additional unlocks.
function duringVisit({ unread, shown }: typeof inbox) {
  if (shown === none) return unread;
  const bots = { ...unread.bots };
  for (const [key, fresh] of Object.entries(shown.bots)) {
    if (fresh) bots[key] = true;
  }
  return { levels: [...new Set([...shown.levels, ...unread.levels])], bots };
}

export function useAchievementVisit() {
  const state = useSyncExternalStore(subscribe, () => inbox, () => empty);
  useEffect(() => () => {
    if (inbox.shown !== none) publish(inbox.unread, none);
  }, []);
  useEffect(() => {
    const { unread } = state;
    if (!countAchievements(unread) || inbox !== state) return;
    const bots = Object.keys(unread.bots).filter(key => unread.bots[key]);
    const cleared = { ...unread.bots };
    for (const key of bots) cleared[key] = false;
    version++;
    const acknowledged = { levels: [], bots: cleared };
    rememberAchievements(acknowledged);
    publish(acknowledged, duringVisit(state));
    void apiFetch(endpoint, {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ levels: unread.levels, bots }),
    }).then(response => {
      if (response.ok) channel?.postMessage("refresh");
      else invalidateAchievements();
    }).catch(invalidateAchievements);
  }, [state]);
  return { ...duringVisit(state), completed: state.completed };
}

