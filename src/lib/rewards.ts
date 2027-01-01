import { buddyNames } from "@/app/buddyChat";
import { chapters, levels } from "@/app/components/puzzles/village";
import { chapterThemes } from "@/app/themes";
import { bots } from "@/lib/bots";
import { medals } from "@/lib/botMastery";

export const modes = ["Auto", "Unlock", "Lock"] as const;
export type Mode = typeof modes[number];
export const categories = ["Buddies", "Themes", "Boards", "Pieces", "Cards", "Badges"] as const;
export type Category = typeof categories[number];

export type Account = {
  completed: number;
  rating: number;
  streak: number;
  mastery: number[];
  medals?: boolean[][];
  legendary?: boolean[];
  overrides: Record<string, Mode>;
  unread: string[];
  role: string;
  title: string;
  color: string;
  flags: string[];
};

export const initialAccount: Account = {
  completed: 14,
  rating: 1482,
  streak: 12,
  mastery: [5, 3, 1, 0, 0],
  overrides: {},
  unread: ["badge-II", "legendary-0"],
  role: "Dev",
  title: "Developer",
  color: "#c4adff",
  flags: [],
};

export const presets: Record<string, Account> = {
  "Fresh Account": { ...initialAccount, completed: 0, rating: 300, streak: 0, mastery: bots.map(() => 0), unread: [] },
  "Fully Unlocked": { ...initialAccount, completed: levels.length, mastery: bots.map(() => medals.length) },
  "Mid Journey": initialAccount,
  "Almost There": { ...initialAccount, completed: levels.length - 1, rating: 1860, streak: 27, mastery: [5, 5, 5, 4, 3] },
  Completionist: { ...initialAccount, completed: levels.length, rating: 2150, streak: 60, mastery: bots.map(() => medals.length) },
};

export type Reward = {
  id: string;
  name: string;
  category: Category;
  requirement: string;
  art: "buddy" | "theme" | "board" | "piece" | "house" | "badge" | "bot" | "medal";
  index: number;
  earned: (account: Account) => boolean;
};

const levelGoal = (level: number) => ({
  requirement: "Complete level " + level,
  earned: (account: Account) => account.completed >= level,
});

export const rewards: Reward[] = [
  ...buddyNames.map((name, index): Reward => ({
    id: "buddy-" + index, name, category: "Buddies", art: "buddy", index,
    ...(name === "The Eternal Pawn" ? levelGoal(levels.length) : { requirement: "Available by default", earned: () => true }),
  })),
  ...chapterThemes.flatMap((theme, index): Reward[] => {
    const source = { name: theme.name, index, ...levelGoal(chapters[index].last) };
    return [
      { ...source, id: "theme-" + theme.chapter, category: "Themes", art: "theme" },
      { ...source, id: "board-" + theme.chapter, category: "Boards", art: "board" },
      { ...source, id: "piece-" + theme.chapter, category: "Pieces", art: "piece" },
    ];
  }),
  { id: "mythic", name: "The Eternal Pawn", category: "Cards", art: "buddy", index: 1,
    ...levelGoal(levels.length), requirement: "Mythic · Complete Puzzle Village" },
  ...bots.map((bot, index): Reward => ({
    id: "legendary-" + index, name: bot.name, category: "Cards", art: "bot", index,
    requirement: "Legendary · Earn all five badges", earned: account => account.legendary?.[index] ?? (account.mastery[index] === medals.length),
  })),
  ...levels.map((level, index): Reward => ({
    id: "house-" + level.number, name: level.name, category: "Cards", art: "house", index, ...levelGoal(level.number),
  })),
  ...chapters.map((chapter, index): Reward => ({
    id: "badge-" + chapter.number, name: chapter.title, category: "Badges", art: "badge", index, ...levelGoal(chapter.last),
  })),
  ...bots.flatMap((bot, botIndex) => medals.map((medal, index): Reward => ({
    id: bot.id + "-" + index, name: bot.name + " · " + medal.name, category: "Badges", art: "medal", index,
    requirement: medal.goal, earned: account => account.medals?.[botIndex]?.[index] ?? (account.mastery[botIndex] > index),
  }))),
];

export const achievements = rewards.filter(item => item.category === "Cards" || item.category === "Badges");
const achievementIds = new Set(achievements.map(item => item.id));
export const isAchievement = (id: string) => achievementIds.has(id);
export const quickRewards = ["buddy-1", "theme-IV", "board-II", "piece-V", "badge-I"]
  .map(id => rewards.find(item => item.id === id)!);

export function unlocked(item: Reward, account: Account) {
  const mode = account.overrides[item.id];
  return mode && mode !== "Auto" ? mode === "Unlock" : item.earned(account);
}

export function override(account: Account, items: Reward[], mode: Mode) {
  const overrides = { ...account.overrides };
  for (const { id } of items) {
    if (mode === "Auto") delete overrides[id];
    else overrides[id] = mode;
  }
  return { overrides };
}

export type DemoProps = {
  live?: import("@/lib/developer").LiveControls;
  account: Account;
  update: (patch: Partial<Account>, message?: string) => void;
};

// Each catalog category must have a destination before it can be shipped.
export const destinations = {
  Cards: "Achievements", Badges: "Achievements", Themes: "Themes",
  Boards: "Chessboards", Pieces: "Chess pieces", Buddies: "Buddies",
} as const satisfies Record<Category, string>;
export type Collection = typeof destinations[Category];
const routes = new Map(rewards.map(item => [item.id, destinations[item.category]]));
export const collectionOf = (id: string) => routes.get(id);

export function levelUnlocks(level: number) {
  const account = { ...initialAccount, completed: level };
  const previous = { ...account, completed: level - 1 };
  return rewards.filter(item => item.earned(account) && !item.earned(previous)).map(item => item.id);
}
