import { userRoles, type DeveloperRole, type UserRole } from "@/types/user";
import { areas, csvHeader, csvRow, day, type DirectoryAccount } from "@/lib/userDirectory";

export const start = Date.UTC(2026, 11, 30, 9);
export const interval = 5000;
export const owner = "U-10839";
export type Account = DirectoryAccount & { email: string; seen: number };

const names = [
  "KnightOwl", "SicilianFox", "PawnStorm", "KnightShift", "LunaBlitz", "RookNinja", "BishopBlue", "CheckmateKai",
  "CastleKing", "EnPassant", "QueenBee", "ArcticAce", "MarbleKnight", "BlackFile", "NovaGambit", "SkyRook",
  "RedPanda", "TacticTiger", "KingFisher", "SoloPawn", "QuietMove", "OpenFile", "RapidRay", "MistyKnight",
  "ChessMint", "PixelRook", "SilverFox", "WinterWolf", "NightOwl", "CopperCat", "SwiftBishop", "KingSide",
];

// Fixed dates keep the server and first browser render identical.
export const sampleAccounts: Account[] = Array.from({ length: 128 }, (_, i) => {
  const username = names[i % names.length] + (i < names.length ? "" : i);
  const joined = start - ((i * 17) % 105 + 1) * day;
  const levels = (i * 11 + 12) % 27;
  return {
    id: "U-" + (10842 - i), username, email: username.toLowerCase() + "@example.com",
    role: i % 43 === 3 ? "admin" : i % 13 === 5 ? "dev" : i % 4 === 1 ? "member" : "user",
    area: i % 5 === 0 || i % 5 === 3 || i === 1 ? areas[i % areas.length] : "Offline",
    joined, seen: Math.max(joined, start - (i * i * 71_000) % (6 * day)),
    rating: 300 + levels * 100, levels, solved: levels * 10 + i % 10, games: (i * 79 + 33) % 402,
  };
});

export function advance(accounts: Account[], now: number): Account[] {
  const tick = (now - start) / interval;
  const index = (tick * 19) % accounts.length;
  return accounts.map((account, i) => i !== index ? account : {
    ...account,
    area: account.area === "Offline" ? areas[tick % areas.length] : "Offline",
    seen: now,
  });
}

export function visibleAccounts(accounts: Account[], viewer: DeveloperRole) {
  return viewer === "admin" ? accounts : accounts.filter(account => account.role !== "admin");
}

export function changeRole(accounts: Account[], viewer: DeveloperRole, id: string, role: UserRole) {
  if (viewer !== "admin" || id === owner || !userRoles.includes(role)) return accounts;
  return accounts.map(account => account.id === id ? { ...account, role } : account);
}

export function directoryCsv(accounts: Account[], viewer: DeveloperRole) {
  if (viewer !== "admin") return;
  return [csvHeader, ...accounts.map(csvRow)].join("\r\n");
}
