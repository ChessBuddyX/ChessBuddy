import User from "@/backend/models/User";
import Game from "@/backend/models/Game";
import { botMastery, medals } from "@/lib/botMastery";
import { bots } from "@/lib/bots";

export async function loadMastery(userId: string, winningGame?: string, readOnly = false) {
  const [games, user] = await Promise.all([
    Game.find({ userId, source: "bot", "metadata.event": { $ne: "Custom Bot" } })
      .select("externalGameId playerColor timeClass metadata.white metadata.black metadata.result")
      .sort({ playedAt: 1, _id: 1 }).lean(),
    User.findById(userId).select("legendaryBots").lean(),
  ]);
  const rows = botMastery(games);
  for (const [i, row] of rows.entries()) {
    const id = bots[i].id;
    const earned = user?.legendaryBots?.[id];
    // Only the winning match can trigger notifications. Loading historical
    // mastery or filling in missing medals for a saved crown must not do so.
    if (winningGame && !earned) {
      const awards: string[] = medals.filter((_, j) => row.unlocked[j] === winningGame).map(m => m.name);
      if (row.legendaryGame === winningGame) awards.push("Legendary");
      await Promise.all(awards.map(name => {
        const key = "botAwards." + id + "-" + name;
        return User.updateOne({ _id: userId, [key]: { $exists: false } }, { $set: { [key]: true } });
      }));
    }
    if (earned) {
      row.legendaryGame = earned;
      row.unlocked = medals.map((_, j) => row.unlocked[j] || earned);
    } else if (row.legendaryGame && !readOnly) {
      // Backfill historical awards and keep them independent of the game library.
      const key = "legendaryBots." + id;
      await User.updateOne({ _id: userId, [key]: { $exists: false } }, { $set: { [key]: row.legendaryGame } });
    }
  }
  return rows;
}
