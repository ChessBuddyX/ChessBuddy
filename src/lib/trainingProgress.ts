import { focuses, focusNames, type Focus, type PracticeData, type Ratings, type SkillRating, type TrainingRound } from "./learnTraining";

export function masteryProgress(skill?: SkillRating) {
  const history = skill?.history ?? [];
  const recent = history.slice(-4);
  const solved = recent.reduce((sum, row) => sum + row.independent, 0);
  const total = recent.reduce((sum, row) => sum + row.positions, 0);
  const boards = new Set(skill?.positions).size;
  const rounds = history.length;
  const earned = rounds >= 6 && boards >= 9 && total > 0 && solved / total >= .85;
  return { rounds, boards, solved, total, earned };
}

// Retain practice milestones even if the player's recent results change.
export function mastery(ratings: Ratings = {}, previous: Focus[] = []) {
  return focuses.filter(focus => previous.includes(focus) || masteryProgress(ratings[focus]).earned);
}

export function milestones({ practice, ratings, mastered }: PracticeData) {
  const trained = focuses.filter(key => practice.byFocus[key]?.positions).length;
  return [
    { title: "First round", value: practice.rounds, goal: 1, description: "Complete a training round" },
    { title: "On your own", value: practice.independent, goal: 25, description: "Solve 25 positions unaided" },
    { title: "All-rounder", value: trained, goal: focuses.length, description: "Practise all nine skills" },
    ...mastery(ratings, mastered).map(focus => ({
      title: focusNames[focus] + " mastery", value: 1, goal: 1, description: "Practice mastery earned", focus,
    })),
  ];
}

export function newMilestones(before: PracticeData, after: PracticeData) {
  const earned = (data: PracticeData) => milestones(data).filter(item => item.value >= item.goal).map(item => item.title);
  const previous = new Set(earned(before));
  return earned(after).filter(title => !previous.has(title));
}

export type CalendarRound = { id: string; finishedAt?: string; independent: number; positions: number };
export function calendarRound(round: TrainingRound): CalendarRound {
  return { id: round.id, finishedAt: round.finishedAt, positions: round.answers.length,
    independent: round.answers.filter(answer => answer.independent).length };
}

// Month boundaries are local midnights, including months with a daylight saving change.
export function calendarMonth(date: Date) {
  const year = date.getFullYear(), month = date.getMonth();
  const from = new Date(year, month, 1);
  const to = new Date(year, month + 1, 1);
  return { from: from.getTime(), to: to.getTime(), days: new Date(year, month + 1, 0).getDate(),
    offset: (from.getDay() + 6) % 7 };
}

export function calendarDays(date: Date, rounds: TrainingRound[], archive: CalendarRound[] = []) {
  const { from, to, days } = calendarMonth(date);
  const records = Array.from({ length: days }, () => ({ rounds: 0, positions: 0, independent: 0 }));
  // An archived receipt can overlap a live round during eviction or after a retry.
  const seen = new Set<string>();
  for (const item of [...rounds.map(calendarRound), ...archive]) {
    if (seen.has(item.id) || !item.finishedAt) continue;
    seen.add(item.id);
    const stamp = Date.parse(item.finishedAt);
    if (!Number.isFinite(stamp) || stamp < from || stamp >= to) continue;
    const day = records[new Date(stamp).getDate() - 1];
    day.rounds++;
    day.positions += item.positions;
    day.independent += item.independent;
  }
  return records;
}
