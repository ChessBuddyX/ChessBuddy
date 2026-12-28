import { bots } from "./bots";

export const medals = [
  { name: "Bronze", goal: "Win once", target: 1, color: "#ed9964" },
  { name: "Silver", goal: "Win as White and Black", target: 2, color: "#d1dbea" },
  { name: "Gold", goal: "Win five games", target: 5, color: "#ffcd38" },
  { name: "Diamond", goal: "Win in Rapid, Blitz and Bullet", target: 3, color: "#58dffb" },
  { name: "Master", goal: "Win three in a row", target: 3, color: "#cb9cff" },
] as const;

type Result = {
  externalGameId?: string;
  playerColor?: string;
  timeClass?: string;
  metadata?: { white?: string; black?: string; result?: string };
};

// Games arrive oldest first. Keep the best streak even after a later loss.
export function botMastery(games: Result[]) {
  const stats = bots.map(() => ({
    wins: 0, colors: new Set<string>(), formats: new Set<string>(), streak: 0, best: 0,
    unlocked: [] as string[], legendaryGame: "",
  }));
  for (const { playerColor: side, metadata, timeClass, externalGameId } of games) {
    if (!metadata || !externalGameId || (side !== "white" && side !== "black")) continue;
    const opponent = side === "white" ? metadata.black : metadata.white;
    const stat = stats[bots.findIndex(bot => bot.name === opponent)];
    if (!stat) continue;
    if (metadata.result !== (side === "white" ? "1-0" : "0-1")) {
      stat.streak = 0;
      continue;
    }
    stat.wins++;
    stat.colors.add(side);
    if (timeClass && ["rapid", "blitz", "bullet"].includes(timeClass)) stat.formats.add(timeClass);
    stat.best = Math.max(stat.best, ++stat.streak);
    const counts = [stat.wins, stat.colors.size, stat.wins, stat.formats.size, stat.best];
    medals.forEach(({ target }, i) => {
      if (!stat.unlocked[i] && counts[i] >= target) stat.unlocked[i] = externalGameId;
    });
    if (!stat.legendaryGame && medals.every((_, i) => stat.unlocked[i])) stat.legendaryGame = externalGameId;
  }
  return stats.map(({ wins, colors, formats, best, unlocked, legendaryGame }) => ({
    wins, progress: [wins, colors.size, wins, formats.size, best], unlocked, legendaryGame,
  }));
}

export type Mastery = ReturnType<typeof botMastery>;
