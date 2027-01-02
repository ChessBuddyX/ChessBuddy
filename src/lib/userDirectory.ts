import type { DeveloperRole, UserRole } from "@/types/user";

export const areas = [
  "Puzzles", "Play Computer", "Analysis", "Openings", "Game review", "Dashboard", "Saved games",
  "Settings", "Play", "Home", "Developer console", "Learn",
] as const;
export type Area = typeof areas[number];
export const labels = { user: "User", member: "Member", dev: "Dev", admin: "Admin" } as const;
export const statuses = ["Online", "Offline", "Active in 24h", "New in 7 days"] as const;
export const sorts = ["Default order", "Newest first", "Highest rating", "Username A–Z"] as const;
export const day = 86_400_000;
export const heartbeat = 30_000;
export const onlineWindow = 3 * heartbeat;
export const pageSize = 10;

export function areaForPath(path: string): Area | undefined {
  const [, section, item, action] = path.split("/");
  switch (section) {
    case "": return "Home";
    case "dashboard": return "Dashboard";
    case "learn": return "Learn";
    case "puzzles": return "Puzzles";
    case "analysis": return "Analysis";
    case "openings": return "Openings";
    case "games": return action === "review" ? "Game review" : item ? "Analysis" : "Saved games";
    case "play": return item === "computer" || item === "custom" ? "Play Computer" : "Play";
    case "settings": return "Settings";
    case "dev": return "Developer console";
  }
}

export type DirectoryAccount = {
  id: string;
  username: string;
  email?: string;
  role: UserRole;
  area: Area | "Offline";
  joined: number;
  seen: number | null;
  rating: number;
  solved: number;
  games: number;
  levels: number;
};

export type Filters = {
  live: boolean; query: string; role: string; status: string; sort: string; page: number;
};
export const defaults: Filters = { live: false, query: "", role: "", status: "", sort: sorts[0], page: 0 };

export type Directory = {
  owner: string;
  viewer: DeveloperRole;
  now: number;
  total: number;
  online: number;
  recent: number;
  joined: number;
  byArea: Partial<Record<Area, number>>;
  count: number;
  rows: DirectoryAccount[];
};

function csvCell(value: string | number) {
  const text = String(value);
  const safe = /^[\s]*[=+@-]/.test(text) ? "'" + text : text;
  return /[",\r\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe;
}

export const csvHeader = "ID,Username,Email,Role,Activity,Puzzle rating,Puzzles solved,Levels completed,Saved games,Joined,Last seen";

export function csvRow(a: DirectoryAccount) {
  return [
    a.id, a.username, a.email ?? "", labels[a.role], a.area, a.rating, a.solved, a.levels, a.games,
    new Date(a.joined).toISOString(), a.area !== "Offline" ? "Online" : a.seen ? new Date(a.seen).toISOString() : "",
  ].map(csvCell).join(",");
}
