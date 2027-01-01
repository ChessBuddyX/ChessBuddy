import { strategyCourses } from "@/lib/strategy";
import { tierNames, type Playstyle } from "@/lib/strategy/course";
import { mirrorFiles, mirroredPosition, techniques } from "@/lib/techniques";
import { endgameStudies } from "@/lib/endgames";
import type { TacticalMotif } from "@/types/game-review";
import type { Exercise } from "@/lib/learn";
import type { Focus } from "@/lib/learnTraining";
import type { TrainingPuzzle } from "./woodpecker";
import { libraryId } from "./learnPuzzles";

export const tracks: Record<Focus, string[]> = {
  offensive: ["loose-target", "aim-at-h7", "set-up-a-fork", "battery", "pawn-storm", "king-hunt", "initiative", "convert"],
  defensive: ["spot-danger", "rescue", "interpose", "double-threat", "unpin", "prophylaxis", "escape-route", "active-defence"],
  punishment: ["loose-target", "trap-the-bishop", "deflect", "open-mask", "overload", "king-in-centre", "missed-threat", "cash-in"],
  accuracy: ["spot-danger", "loose-target", "defend-with-tempo", "in-between", "good-trade", "central-reply", "quiet-move", "imbalance"],
  development: ["piece-activity", "free-the-bishop", "bishop-scope", "minor-match", "good-trade", "reroute", "restrict", "imbalance"],
  safety: ["shield-f7", "back-rank", "exchange-attacker", "deny-entry", "shelter", "escape-route", "perpetual", "active-defence"],
  activity: ["piece-activity", "free-the-bishop", "open-file", "knight-outpost", "seventh", "reroute", "restrict", "transform"],
  space: ["central-control", "pawn-chain", "weak-square", "pawn-break", "space", "blockade", "minority", "restrict", "waiting"],
  endgame: ["escort", "rook-pawn", "key-squares", "square-rule", "breakthrough", "reti", "connected-passers", "endgame-choice",
    ...endgameStudies.map(study => study.id)],
};
export const motifs: Record<TacticalMotif, string> = {
  fork: "set-up-a-fork", pin: "break-the-pin", skewer: "battery", discoveredAttack: "open-mask",
  deflection: "deflect", overloadedDefender: "overload", zwischenzug: "in-between", removingDefender: "deflect",
};

export type Pick = {
  title: string; concept: string; level: number; exercise: Exercise;
  style?: Playstyle; gameId?: string; lessonId?: string; href: string; label: string;
  reviewOf?: string; reviewRound?: number;
  puzzle?: TrainingPuzzle;
};

export const pool: Pick[] = [];
const variations = new Map<string, Pick[]>();

// Keep the extra boards out of ordinary practice. Each one is a legal position
// from the same lesson with its own move, reply and explanation.
function addPick(pick: Pick, variationsForLesson: Exercise[]) {
  pool.push(pick);
  const offset = pick.exercise.strategy?.stage === "Test" ? 1 : 0;
  const boards = variationsForLesson.map(exercise => {
    const strategy = exercise.strategy;
    if (strategy?.stage === "Adapt") {
      exercise = { ...exercise, strategy: { ...strategy, context: "Find a continuation after this reply." } };
    }
    const concept = exercise.id.endsWith("-mirror") ? mirrorFiles(pick.concept) : pick.concept;
    return { ...pick, exercise, concept, level: Math.floor(pick.level) };
  });
  variations.set(pick.exercise.id, [...boards.slice(offset), ...boards.slice(0, offset)]);
}

for (const [tab, course] of Object.entries(strategyCourses)) {
  for (const lesson of course.lessons) {
    for (const exercise of lesson.exercises) {
      const strategy = exercise.strategy!;
      // Study and test diagrams stand on their own without a preceding variation.
      if (strategy.stage !== "Study" && strategy.stage !== "Test") continue;
      addPick({ lessonId: lesson.id, title: lesson.title, concept: lesson.concept, exercise, style: course.playstyle,
        level: strategy.tier + (strategy.stage === "Test" ? .5 : 0),
        label: tierNames[strategy.tier], href: "/learn?tab=" + tab + "&lesson=" + lesson.id },
        lesson.exercises.slice(1, -1));
    }
  }
}
for (const drill of techniques.filter(item => item.group === "endgames")) {
  const [exercise, ...later] = drill.exercises;
  // Repeated checks can revisit the very same diagram. Keep distinct
  // revision boards even when the guided line only has two learner moves.
  const seen = new Set([positionKey(exercise)]);
  const alternatives = later.filter(step => {
    const key = positionKey(step);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (alternatives.length < 2) {
    alternatives.push({
      id: drill.id + "-mirror", ...mirroredPosition(exercise),
      move: mirrorFiles(exercise.move), prompt: mirrorFiles(exercise.prompt),
      hint: mirrorFiles(exercise.hint), explanation: mirrorFiles(exercise.explanation),
      reply: exercise.reply && mirrorFiles(exercise.reply),
    });
  }
  addPick({ lessonId: drill.id, title: drill.title, concept: drill.concept, exercise,
    level: { Basic: 0, Intermediate: 1, Advanced: 3, Expert: 5 }[drill.level],
    label: drill.level, href: "/learn?tab=endgames&drill=" + drill.id + "&mode=learn" }, alternatives);
}

// Use the same tier and position identity for selection, validation and rating changes.
export function positionKey(exercise: { fen: string }) {
  return exercise.fen.split(" ", 4).join(" ");
}
const positions = new Map<string, string>();
const originals = new Map(pool.map(pick => [pick.exercise.id, pick]));
const entries = new Map([...pool, ...Array.from(variations.values()).flat()].map(pick => {
  const { exercise, level, lessonId } = pick;
  const key = positionKey(exercise);
  if (!positions.has(key)) positions.set(key, exercise.id);
  return [exercise.id, { level, lessonId: lessonId!, position: positions.get(key)! }];
}));

export function ratedExercise(focus: Focus, id: string, reviewOf?: string) {
  const entry = entries.get(id);
  const source = reviewOf ?? id;
  if (!originals.has(source)) return;
  if (source !== id && !variations.get(source)?.some(pick => pick.exercise.id === id)) return;
  const tactical = ["offensive", "defensive", "punishment", "accuracy"].includes(focus);
  if (entry && (tracks[focus].includes(entry.lessonId) || (tactical && Object.values(motifs).includes(entry.lessonId)))) return entry;
}

export function reviewBoard(exerciseId: string, step: number, variation?: string) {
  const original = originals.get(exerciseId);
  if (!original) return;
  if (step !== 1 && step !== 3) return original;
  const boards = variations.get(exerciseId)!;
  return boards.find(p => p.exercise.id === variation) ?? (step === 3 ? boards.at(-1) : boards[0]) ?? original;
}

export function nextVariation(exerciseId: string, step: number, seen: Set<string>, previous?: string) {
  const alternatives = variations.get(exerciseId)!.filter(p =>
    boardKey(p.exercise.id) !== boardKey(exerciseId) && boardKey(p.exercise.id) !== boardKey(previous ?? ""));
  const preferred = step === 3 ? alternatives.slice().reverse() : alternatives;
  const pick = preferred.find(p => !seen.has(boardKey(p.exercise.id)!)) ?? preferred[0];
  return pick?.exercise.id;
}

export function boardKey(id: string) {
  return libraryId(id) ? id : entries.get(id)?.position;
}
