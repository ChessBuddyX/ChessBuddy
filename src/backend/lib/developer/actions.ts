import { pending, prune, setPending } from "./notices";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { levels } from "@/app/components/puzzles/village";
import { bots } from "@/lib/bots";
import { medals } from "@/lib/botMastery";
import { isAchievement, modes, override, presets, rewards, unlocked, type Account } from "@/lib/rewards";
import { features, roles, type Command, type Overlay, type Workspace } from "@/lib/developer";
import { createAppError } from "../errors/createAppError";

const unique = (values: string[]) => new Set(values).size === values.length;
const ids = z.array(z.enum(rewards.map(item => item.id))).min(1).max(rewards.length).refine(unique);
const delivery = z.strictObject({
  unread: z.boolean(), animation: z.boolean(), sound: z.boolean(), popup: z.boolean(),
  at: z.number().int().nonnegative().optional(),
});
const patch = z.strictObject({
  completed: z.int().min(0).max(levels.length),
  rating: z.int().min(0).max(3500),
  streak: z.int().min(0).max(365),
  mastery: z.array(z.int().min(0).max(medals.length)).length(bots.length),
  color: z.string().regex(/^#[a-f0-9]{6}$/i),
  title: z.string().trim().max(32),
  flags: z.array(z.enum(features)).max(features.length).refine(unique),
}).partial().refine(value => Object.keys(value).length > 0);
export const requestSchema = z.strictObject({
  target: z.enum(["real", "simulation"]), revision: z.int().min(0),
  command: z.discriminatedUnion("action", [
    z.strictObject({ action: z.literal("rewards"), ids, mode: z.enum(modes), delivery: delivery.optional() }),
    z.strictObject({ action: z.literal("edit"), patch, delivery: delivery.optional() }),
    z.strictObject({ action: z.literal("send"), ids, delivery }),
    z.strictObject({ action: z.literal("notice"), id: z.uuid().optional(), operation: z.enum(["read", "unread", "clear", "undo"]) }),
    z.strictObject({ action: z.literal("save"), name: z.string().trim().min(1).max(45) }),
    z.strictObject({ action: z.literal("preset"), name: z.enum(Object.keys(presets)) }),
    z.strictObject({ action: z.enum(["delete", "restore"]), id: z.uuid() }),
    z.strictObject({ action: z.literal("start"), role: z.enum(roles) }),
    z.strictObject({ action: z.enum(["reset", "rollback", "restoreProgress", "restoreAppearance", "clearOverrides"]) }),
  ]),
});

export function emptyWorkspace(): Workspace {
  return { revision: 0, settings: {}, notices: [], snapshots: [] };
}

export function effective(base: Account, settings: Overlay): Account {
  const account = { ...base, ...settings };
  if (settings.mastery) {
    account.medals = settings.medals;
    account.legendary = settings.legendary;
  }
  return account;
}

function progression({ completed, rating, streak, mastery, medals, legendary }: Account) {
  return { completed, rating, streak, mastery, medals, legendary };
}

export function change(current: Workspace, base: Account, command: Command, now = Date.now()) {
  const next = structuredClone(current);
  prune(next, now);
  next.revision++;
  const before = effective(base, current.settings);
  const settings = next.settings;
  const backup = { settings: current.settings, notices: current.notices };
  if (!["start", "save", "delete"].includes(command.action)) next.backup = backup;
  switch (command.action) {
    case "rewards": {
      const items = rewards.filter(item => command.ids.includes(item.id));
      settings.overrides = override(before, items, command.mode).overrides;
      break;
    }
    case "edit":
      if (command.patch.completed !== undefined) delete settings.houses;
      if (command.patch.mastery) {
        // A player can earn badges out of order. Preserve the exact badges
        // for bots that were not changed in this edit.
        const counts = command.patch.mastery;
        settings.medals = counts.map((count, i) => count === before.mastery[i] && before.medals?.[i]
          ? before.medals[i] : medals.map((_, j) => j < count));
        settings.legendary = counts.map((count, i) => count === before.mastery[i] && before.legendary
          ? before.legendary[i] : count === medals.length);
      }
      Object.assign(settings, command.patch);
      break;
    case "restoreProgress":
      for (const key of ["completed", "houses", "rating", "streak", "mastery", "medals", "legendary"] as const) delete settings[key];
      break;
    case "restoreAppearance":
      delete settings.color;
      delete settings.title;
      break;
    case "clearOverrides": delete settings.overrides; break;
    case "reset":
      next.settings = {};
      next.notices = [];
      delete next.cleared;
      break;
    case "rollback":
      if (!current.backup) throw createAppError("No backup available.", 409);
      Object.assign(next, structuredClone(current.backup));
      delete next.cleared;
      prune(next, now);
      return next;
    case "save":
      if (next.snapshots.length >= 20) throw createAppError("Delete a snapshot to make room.", 409);
      next.snapshots.unshift({ id: randomUUID(), name: command.name, settings: { ...settings, ...progression(before) } });
      break;
    case "delete":
    case "restore": {
      const snapshot = next.snapshots.find(item => item.id === command.id);
      if (!snapshot) throw createAppError("Snapshot unavailable.", 404);
      if (command.action === "restore") next.settings = structuredClone(snapshot.settings);
      else next.snapshots = next.snapshots.filter(item => item !== snapshot);
      break;
    }
    case "preset":
      next.settings = progression(presets[command.name]);
      if (command.name === "Fully Unlocked") next.settings.overrides = override(base, rewards, "Unlock").overrides;
      break;
    case "notice": {
      if (command.operation === "undo") {
        const batch = next.cleared;
        if (!batch || command.id !== batch.token) throw createAppError("Undo expired.", 409);
        next.notices.push(...batch.notices);
        next.notices.sort((a, b) => b.created - a.created);
        delete next.cleared;
        break;
      }
      if (command.operation === "clear") {
        const removed = next.notices.filter(n => command.id ? n.id === command.id : n.at <= now && !pending(n).length);
        if (removed.length) {
          next.cleared = { token: randomUUID(), until: now + 5000, notices: removed };
          next.notices = next.notices.filter(n => !removed.includes(n));
        }
        break;
      }
      if (!command.id && command.operation === "read") next.readAll = randomUUID();
      for (const notice of next.notices) {
        if (notice.at > now || (command.id && notice.id !== command.id)) continue;
        setPending(notice, command.operation === "unread" ? notice.ids : [], now);
        if (!notice.unread) notice.seen = true;
      }
      break;
    }
  }
  const after = effective(base, next.settings);
  const owned = rewards.filter(item => unlocked(item, after));
  const newIds = owned.filter(item => !unlocked(item, before)).map(item => item.id);
  const valid = new Set(owned.map(item => item.id));
  if (command.action === "send" && command.ids.some(id => !valid.has(id))) {
    throw createAppError("Only unlocked rewards can be sent.", 400);
  }
  if (command.action === "edit" || command.action === "rewards") {
    for (const id of newIds) {
      if (!next.settings.dates) next.settings.dates = {};
      next.settings.dates[id] ??= now;
    }
  }
  // Cancel queued deliveries for items that were re-locked. Keep past events for history.
  next.notices = next.notices.filter(notice => {
    setPending(notice, pending(notice).filter(id => valid.has(id)), Math.max(now, notice.at));
    if (notice.at > now || !notice.seen) {
      notice.ids = notice.ids.filter(id => valid.has(id));
      return notice.ids.length > 0;
    }

    return true;
  });
  const send = command.action === "send" ? command.ids : newIds;
  if ("delivery" in command && command.delivery && send.length) {
    const at = command.delivery.at ?? now;
    if (at > now + 30 * 86400000) throw createAppError("Schedule within 30 days.", 400);
    next.notices.unshift({ ...command.delivery, id: randomUUID(), ids: send, created: now, at: Math.max(now, at), seen: false,
      pending: command.delivery.unread ? send : [], achievementUnread: command.delivery.unread && send.some(isAchievement),
      ...(!command.delivery.unread && { readAt: Math.max(now, at) }) });
    if (next.notices.length + (next.cleared?.notices.length ?? 0) > 100) {
      const index = next.notices.findLastIndex(n => n.at <= now && !pending(n).length && (n.seen || !n.popup || !n.ids.some(isAchievement)));
      if (index < 0) throw createAppError("Clear older notifications to make room.", 409);
      next.notices.splice(index, 1);
    }
  }
  return next;
}

export function describe(command: Command) {
  switch (command.action) {
    case "rewards": return command.mode + " " + command.ids.join(", ") + (command.delivery ? " with notification" : "");
    case "send": return "Notify " + command.ids.join(", ");
    case "notice": return command.operation + " notification " + (command.id ?? "all");
    case "edit": return "Change " + Object.keys(command.patch).join(", ");
    case "start": return "Start simulation as " + command.role;
    case "preset": return "Apply " + command.name;
    default: return command.action;
  }
}
