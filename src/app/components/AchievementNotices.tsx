"use client";

import { apiFetch } from "../clientRequests";
import { invalidateAchievements, loadAchievements, rememberAchievements } from "../accountRequests";
import { guestSession } from "../playerStorage";
import { useEffect, useSyncExternalStore } from "react";
import { collectionOf, type Collection } from "@/lib/rewards";
import { bots } from "@/lib/bots";
import { medals } from "@/lib/botMastery";
import { levelRewards, levels } from "./puzzles/village";

export type Notices = {
  levels: number[];
  bots: Record<string, boolean>;
  natural?: string[];
  settings?: { id: string; ids: string[] }[];
  readAll?: string;
  next?: number;
  deliveries?: { id: string; ids: string[] }[];
};
const none: Notices = { levels: [], bots: {} };
const empty = { unread: none, shown: none, completed: 0 };
const endpoint = "/api/achievements";
const listeners = new Set<() => void>();
let inbox = empty;
let version = 0;
let channel: BroadcastChannel | undefined;
let rewardsChannel: BroadcastChannel | undefined;
let scheduled: ReturnType<typeof setTimeout> | undefined;
let active: Collection | undefined;
let mounted = false;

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
    if (request !== version || !Array.isArray(data?.levels) || !data.bots) return;
    clearTimeout(scheduled);
    scheduled = setTimeout(onChange, Math.min(60000, Math.max(500, (data.next ?? Infinity) - Date.now())));
    if (data !== inbox.unread) publish(data, data.readAll !== inbox.unread.readAll ? none : inbox.shown);
  } catch {
    if (request === version && listeners.size) scheduled = setTimeout(onChange, 30000);
  }
}

function onFocus() {
  if (typeof document === "undefined" || !document.hidden) void refresh();
}

function onChange() {
  invalidateAchievements();
  if (listeners.size) void refresh();
}

function skipSubscription() { return () => {}; }

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("chessbuddy.achievements");
      channel.onmessage = onChange;
      rewardsChannel = new BroadcastChannel("cb-rewards");
      rewardsChannel.onmessage = onChange;
    }
    window.addEventListener("focus", onFocus);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", onFocus);
    void refresh(true);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.removeEventListener("focus", onFocus);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onFocus);
    channel?.close();
    rewardsChannel?.close();
    rewardsChannel = undefined;
    clearTimeout(scheduled);
    channel = undefined;
    version++;
    inbox = empty;
  };
}

export function achievementsChanged() {
  channel?.postMessage("refresh");
  onChange();
}

// Use exact collection IDs. A manual level card does not imply completing
// that level, earning its chapter badge, or unlocking the Mythic card.
const botIds = new Map<string, string>();
bots.forEach((bot, i) => {
  botIds.set(bot.id + "-Legendary", "legendary-" + i);
  medals.forEach((medal, j) => botIds.set(bot.id + "-" + medal.name, bot.id + "-" + j));
});

export function freshAchievements(data: Notices) {
  const ids = new Set(data.deliveries?.flatMap(n => n.ids));
  for (const [key, fresh] of Object.entries(data.bots)) {
    if (fresh) ids.add(botIds.get(key) ?? key);
  }
  for (const number of new Set(data.levels)) {
    const level = levels[number - 1];
    if (!level) continue;
    for (const reward of levelRewards(level)) {
      ids.add(reward.kind === "card" ? "house-" + number :
        reward.kind === "badge" ? "badge-" + reward.chapter.number : "mythic");
    }
  }
  return ids;
}

export function countAchievements(data: Notices) {
  return freshAchievements(data).size;
}

export function useUnreadAchievementCount() {
  return useSyncExternalStore(guestSession ? skipSubscription : subscribe, () => countAchievements(inbox.unread), () => 0);
}

export function achievementLabel(count: number) {
  return `${count} new achievement${count === 1 ? "" : "s"}`;
}

function extras(data: Notices) {
  return new Set([...(data.natural ?? []), ...(data.settings ?? []).flatMap(n => n.ids)]);
}

export function useSettingsCount(collection?: Collection | "Appearance") {
  const { unread } = useSyncExternalStore(guestSession ? skipSubscription : subscribe, () => inbox, () => empty);
  return [...extras(unread)].filter(id => !collection || (collection === "Appearance"
    ? collectionOf(id) !== "Buddies" : collectionOf(id) === collection)).length;
}

export function splitVisit(data: Notices, collection: Collection) {
  if (collection === "Achievements") {
    const { levels, bots, deliveries, ...rest } = data;
    return { viewed: { levels, bots, deliveries } as Notices, remaining: { ...none, ...rest } };
  }
  const select = (match: boolean) => {
    const include = (id: string) => (collectionOf(id) === collection) === match;
    return {
      natural: data.natural?.filter(include),
      settings: data.settings?.map(n => ({ ...n, ids: n.ids.filter(include) })).filter(n => n.ids.length),
    };
  };
  return { viewed: { ...none, ...select(true) } as Notices, remaining: { ...data, ...select(false) } };
}

function mergeVisit(a: Notices, b: Notices): Notices {
  return {
    levels: [...new Set([...a.levels, ...b.levels])],
    bots: { ...a.bots, ...Object.fromEntries(Object.entries(b.bots).filter(([, fresh]) => fresh)) },
    deliveries: [...(a.deliveries ?? []), ...(b.deliveries ?? [])],
    natural: [...extras(a), ...extras(b)],
  };
}

// Only a mounted collection acknowledges its own items. Retain its tags until navigation.
export function useCollectionVisit(collection?: Collection) {
  const state = useSyncExternalStore(guestSession ? skipSubscription : subscribe, () => inbox, () => empty);
  useEffect(() => {
    if (active !== collection && inbox.shown !== none) publish(inbox.unread, none);
    active = collection;
    mounted = true;
    return () => {
      mounted = false;
      queueMicrotask(() => {
        if (active === collection && !mounted) {
          active = undefined;
          if (inbox.shown !== none) publish(inbox.unread, none);
        }
      });
    };
  }, [collection]);
  useEffect(() => {
    if (guestSession || !collection || (typeof document !== "undefined" && document.hidden) || inbox !== state) return;
    const { viewed, remaining } = splitVisit(state.unread, collection);
    if (!countAchievements(viewed) && !extras(viewed).size) return;
    const bots = Object.keys(viewed.bots).filter(key => viewed.bots[key]);
    const deliveries = (viewed.deliveries ?? viewed.settings ?? []).map(n => n.id);
    version++;
    rememberAchievements(remaining);
    publish(remaining, mergeVisit(state.shown, viewed));
    void apiFetch(endpoint, {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collection, levels: viewed.levels, bots, deliveries, natural: viewed.natural }),
    }).then(response => {
      if (response.ok) {
        if (deliveries.length) rewardsChannel?.postMessage("visited");
        else channel?.postMessage("refresh");
      } else invalidateAchievements();
    }).catch(invalidateAchievements);
  }, [collection, state]);
  const visible = collection ? mergeVisit(active === collection ? state.shown : none, splitVisit(state.unread, collection).viewed) : none;
  return { bots: visible.bots, ids: collection === "Achievements" ? freshAchievements(visible) : extras(visible), completed: state.completed };
}

export function useAchievementVisit() {
  return useCollectionVisit("Achievements");
}
