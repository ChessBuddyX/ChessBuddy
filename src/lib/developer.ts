import type { Account, Mode, Reward } from "./rewards";

export const roles = ["Guest", "User", "Member", "Dev"] as const;
export const features = ["Animated boards", "Experimental coach", "Early access themes"] as const;
export const simulationCookie = "cb-simulation";
export type Target = "real" | "simulation";
export type Delivery = { unread: boolean; animation: boolean; sound: boolean; popup: boolean; at?: number };
export type Notice = Delivery & {
  id: string; ids: string[]; at: number; created: number; seen: boolean;
  // Dismissing a reward popup does not mean the collection was visited.
  achievementUnread?: boolean;
  pending?: string[];
  readAt?: number;
};
export type Overlay = Partial<Pick<Account, "rating" | "completed" | "mastery" | "medals" | "legendary" | "streak" | "title" | "flags" | "color" | "overrides">> & {
  dates?: Record<string, number>;
  houses?: string[];
};
export type Changes = { settings: Overlay; notices: Notice[] };
export type Workspace = Changes & {
  revision: number;
  cleared?: { token: string; until: number; notices: Notice[] };
  readAll?: string;
  snapshots: { id: string; name: string; settings: Overlay }[];
  backup?: Changes;
};
export type DeveloperData = Partial<Record<Target, Workspace>> & {
  simulationId?: string;
  session?: { role: typeof roles[number]; key: string; grant: string };
};
export type View = Workspace & {
  account: Account; username: string; natural: Account; earnedAt: Record<string, number>;
  target: Target; simulating?: string;
};
export type Command =
  | { action: "rewards"; ids: string[]; mode: Mode; delivery?: Delivery }
  | { action: "send"; ids: string[]; delivery: Delivery }
  | { action: "notice"; id?: string; operation: "read" | "unread" | "clear" | "undo" }
  | { action: "edit"; patch: Overlay; delivery?: Delivery }
  | { action: "reset" | "rollback" | "restoreProgress" | "restoreAppearance" | "clearOverrides" }
  | { action: "save" | "preset"; name: string }
  | { action: "restore" | "delete"; id: string }
  | { action: "start"; role: typeof roles[number] };
export type LiveControls = {
  view: View;
  run: (command: Command) => void;
  choose: (items: Reward[], mode?: Mode) => void;
};
export function allowed(settings: Overlay | undefined, id: string, earned: boolean) {
  const mode = settings?.overrides?.[id];
  return mode === "Unlock" || (mode !== "Lock" && earned);
}
export function publicSettings(settings: Overlay = {}) {
  const { completed, rating, streak, title, color, overrides, flags, mastery } = settings;
  return { completed, rating, streak, title, color, overrides, flags, mastery };
}
