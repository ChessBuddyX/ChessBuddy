import type { Insights } from "@/backend/lib/training/insights";
import type { ProfileReport } from "@/app/(main)/dashboard/profileData";

type Period = Insights['days'];

// One sample player, Oct 1 – Dec 29. Fixed UTC dates keep the calendar stable across time zones.
const log: [games: number, accuracy: number, errors: number, chances: number, missed: number, practice: number][] = [
  [2,71,3,6,0,0], [1,83,4,1,1,0], [0,0,0,0,0,2], [3,73,5,5,4,0], [1,77,1,1,1,3],
  [0,0,0,0,0,0], [2,79,4,4,0,1], [2,73,2,3,1,3], [3,83,5,4,2,0], [1,76,1,2,0,3],
  [1,83,2,1,1,4], [0,0,0,0,0,0], [0,0,0,0,0,2], [3,78,2,5,2,4], [2,82,2,4,0,4],
  [2,76,2,4,2,0], [0,0,0,0,0,4], [1,85,4,3,2,3], [3,87,5,4,0,4], [2,86,2,3,1,0],
  [0,0,0,0,0,1], [1,80,4,1,1,1], [2,75,5,2,0,1], [1,81,3,4,2,4], [3,86,4,3,1,2],
  [1,85,1,4,1,3], [0,0,0,0,0,2], [2,76,2,2,0,1], [1,80,4,3,1,4], [2,87,2,2,1,1],
  [0,0,0,0,0,0], [1,85,4,3,1,3], [2,81,6,4,1,4], [3,75,2,6,1,1], [1,83,2,3,0,0],
  [0,0,0,0,0,3], [1,80,0,3,0,4], [2,77,3,2,0,3], [2,79,2,3,0,0], [1,77,4,1,0,0],
  [3,86,4,5,0,3], [1,85,3,1,0,1], [1,83,4,2,1,2], [0,0,0,0,0,1], [1,86,3,4,2,1],
  [2,85,3,4,1,0], [1,80,3,1,1,1], [3,84,2,6,0,4], [2,87,1,2,1,0], [0,0,0,0,0,2],
  [3,82,2,7,1,0], [2,79,2,2,0,2], [0,0,0,0,0,0], [1,80,4,4,2,3], [2,79,2,6,0,0],
  [1,79,4,4,3,1], [3,85,2,4,0,0], [0,0,0,0,0,3], [1,77,1,4,1,3], [1,79,4,3,2,0],
  [1,80,2,3,0,4], [2,79,2,3,0,0], [1,88,1,3,1,0], [2,83,4,4,1,1], [0,0,0,0,0,2],
  [1,85,2,1,0,0], [2,80,2,4,0,0], [3,76,3,4,3,0], [0,0,0,0,0,0], [1,80,4,4,2,4],
  [2,90,0,5,0,0], [1,79,2,4,2,0], [1,87,3,2,1,0], [0,0,0,0,0,2], [2,88,3,4,1,0],
  [2,85,3,2,0,4], [3,83,3,4,0,0], [0,0,0,0,0,0], [1,86,4,3,0,4], [2,86,0,2,0,3],
  [2,79,4,7,1,4], [1,83,0,1,0,4], [1,76,2,1,0,1], [2,85,2,3,0,0], [1,82,4,3,3,1],
  [2,87,1,3,0,3], [1,92,2,2,0,0], [1,85,3,2,0,2], [1,88,1,3,0,1], [1,91,1,3,1,4],
];

type SampleDay = Required<Insights["daily"][number]> & { practice: number };
const history: SampleDay[] = log.map(([games, score, errors, opportunities, missed, practice], i) => ({
  date: new Date(Date.UTC(2026, 9, i + 1)).toISOString().slice(0, 10),
  games, errors, opportunities, missed, practice,
  accuracy: games ? score : null,
  tactics: opportunities ? Math.round(1000 * (opportunities - missed) / opportunities) / 10 : null,
}));

// Additional game and skill statistics for each reporting window.
const details = {
  9: { wins: 7, draws: 1, blunders: 4, moves: 412, skills: [92, 76, 89, 81, 73], prior: [85, 77, 78, 73, 63] },
  30: { wins: 23, draws: 5, blunders: 16, moves: 1472, skills: [89, 74, 83, 78, 69], prior: [83, 76, 70, 67, 60] },
  90: { wins: 65, draws: 16, blunders: 57, moves: 4356, skills: [86, 72, 76, 73, 65], prior: [77, 66, 61, 60, 68] },
};

function summarize(days: SampleDay[]) {
  const games = days.reduce((total, d) => total + d.games, 0);
  const chances = days.reduce((total, d) => total + d.opportunities, 0);
  const handled = chances - days.reduce((total, d) => total + d.missed, 0);
  const accuracy = days.reduce((total, d) => total + (d.accuracy ?? 0) * d.games, 0) / games;
  return { games, chances, handled, accuracy, tactics: 100 * handled / chances };
}

function buildReport(days: Period): ProfileReport {
  const daily = history.slice(-days);
  const { wins, draws, moves, blunders, skills, prior } = details[days];
  const current = summarize(daily);
  const previous = days === 90
    ? { games: 108, accuracy: 76.5, tactics: 67.4 }
    : summarize(history.slice(-2 * days, -days));
  const labels = ["Tactics", "Opening", "Middlegame", "Endgame", "Activity", "King safety"];
  const radar = (tactics: number, values: number[]) => labels.map((label, i) => ({
    label, score: i ? values[i - 1] : +tactics.toFixed(1),
  }));
  return {
    days, daily, games: current.games, blunders,
    results: { wins, draws, losses: current.games - wins - draws },
    mistakes: daily.reduce((total, d) => total + d.errors, 0) - blunders,
    opportunities: current.chances, missed: current.chances - current.handled,
    indicators: {
      ...current, tactics: +current.tactics.toFixed(1), blunderRate: 100 * blunders / moves,
      radar: radar(current.tactics, skills),
    },
    prior: {
      ...previous, blunderRate: { 9: 1.4, 30: 1.6, 90: 1.9 }[days],
      radar: radar(previous.tactics, prior),
    },
  };
}

export const reports = { 9: buildReport(9), 30: buildReport(30), 90: buildReport(90) };
export const activity = history.map(({ date, games, practice }) => ({
  date, games, studyReviews: 0, practice, personal: 0, daily: false, recalls: 0,
}));
export const focus = {
  9: "Tactical success fell. Check for forks and pins before committing to a capture.",
  30: "King safety is your lowest score. Before pushing a pawn, check which squares it leaves undefended.",
  90: "King safety fell. Replay the moves just before your opponent’s first check.",
};
