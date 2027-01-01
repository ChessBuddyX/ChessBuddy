import type { Focus, ReviewCounts, TrainingData } from "./learnTraining";

const day = 86_400_000;
export const reassessDays = 30;

function performance(counts?: ReviewCounts) {
  if (counts?.samples) return counts.scoreSum / counts.samples / 100;
  if (counts?.opportunities) return 1 - counts.missed / counts.opportunities;
}

function reviewEvidence(recent?: ReviewCounts, lifetime?: ReviewCounts) {
  if (!recent || recent.games < 3) return;
  const recurring = recent.missedGames ?? 0;
  const critical = (recent.criticalGames ?? 0) >= 3;
  const rate = performance(recent);
  // Critical moments alone have no opportunity count. Never infer a success rate from them.
  if (rate === undefined || (recent.samples < 3 && recent.opportunities < 6)) {
    if (critical) return { weak: true, strong: false, priority: .5 + .05 * Math.min(5, recurring) };
    return;
  }
  const longTerm = performance(lifetime) ?? rate;
  const weak = critical || (rate < .65 && (recent.samples >= 3 || recurring >= 2));
  const strong = rate >= .85 && longTerm >= .75 && recurring < 2;
  return { weak, strong, priority: .7 * (1 - rate) + .3 * (1 - longTerm) + .05 * Math.min(5, recurring) };
}

export function assessSkill(data: TrainingData, focus: Focus, now: number) {
  const skill = data.ratings?.[focus];
  const history = skill?.history ?? [];
  const distinct = new Set(skill?.positions).size;
  const confidence = history.length >= 6 && distinct >= 9 ? "High"
    : history.length >= 3 && distinct >= 6 ? "Moderate" : skill ? "Low" : undefined;
  const established = confidence === "Moderate" || confidence === "High";
  const rounds = history.slice(-4);
  const solved = rounds.reduce((sum, item) => sum + item.independent, 0);
  const total = rounds.reduce((sum, item) => sum + item.positions, 0);
  const assistedRounds = rounds.filter(item => item.independent < item.positions).length;
  const practice = data.practice?.byFocus[focus];
  const rate = total ? solved / total : 0;
  const lifetime = practice?.positions ? practice.independent / practice.positions : rate;
  const practiceWeak = established && rate < .65 && assistedRounds >= 2;
  const practiceStrong = established && rate >= .85 && lifetime >= .75 && assistedRounds < 2;

  const recent = data.recent?.byFocus[focus];
  const review = reviewEvidence(recent, data.games?.byFocus[focus]);
  const weak = practiceWeak || review?.weak;
  // Either source can establish a pattern. Conflicting or inconclusive substantial
  // evidence prevents a strength label, even after a perfect last round.
  const strong = (practiceStrong || review?.strong) && (!established || practiceStrong) && (!review || review.strong);
  const finishedAt = rounds.at(-1)?.finishedAt;
  const elapsed = finishedAt ? now - Date.parse(finishedAt) : 0;
  const due = strong && practiceStrong && elapsed >= reassessDays * day;
  const status = weak ? "Weakness" : due ? "Reassess" : strong ? "Strength"
    : established || review ? "Developing" : skill || recent ? "Gathering evidence" : "Unrated";
  const priority = Math.max(
    practiceWeak ? .7 * (1 - rate) + .3 * (1 - lifetime) + .05 * assistedRounds : 0,
    review?.weak ? review.priority : 0,
  );
  const practiceEvidence = solved + "/" + total + " rated positions unaided";
  const gameCount = recent && recent.games + (recent.games === 1 ? " game" : " games");
  const gameEvidence = recent?.criticalMistakes && ((!recent.samples && !recent.opportunities) || (recent.criticalGames ?? 0) >= 3)
    ? recent.criticalMistakes + (recent.criticalMistakes === 1 ? " critical mistake" : " critical mistakes") + " in " + gameCount
    : recent?.samples ? Math.round(recent.scoreSum / recent.samples) + "/100 average in " + gameCount
    : recent?.opportunities ? recent.missed + " of " + recent.opportunities + " chances missed in " + gameCount : "";
  const reason = due ? Math.floor(elapsed / day) + " days since practice"
    : review?.weak || (strong && !practiceStrong) ? gameEvidence : practiceEvidence;
  return { focus, skill, confidence, status, distinct, priority, reason, practiceEvidence, gameEvidence, elapsed };
}

export type SkillInsight = ReturnType<typeof assessSkill>;
