import { Chess } from "chess.js";
import { foundations, type Lesson } from "@/lib/learn";
import { strategyCourses } from "@/lib/strategy";
import { techniques } from "@/lib/techniques";

function findLesson(exerciseId: string) {
  for (const course of Object.values(strategyCourses)) {
    const lesson = course.lessons.find(item => item.ids.includes(exerciseId)) ??
      course.tiers.find(tier => tier.assessment.id === exerciseId)?.assessment;
    if (lesson) return { lesson, focus: course.playstyle };
  }
  const includes = (lesson: Lesson) => lesson.exercises.some(step => step.id === exerciseId);
  const technique = techniques.find(includes);
  if (technique) return { lesson: technique, focus: technique.group };
  const lesson = foundations.find(includes);
  if (lesson) return { lesson, focus: "foundations" };
}

// Reconstruct the two alternatives from the same starting board, regardless
// of which preview is visible when the player opens chat.
export function lessonComparisonFacts(exerciseId: string, played: string) {
  const source = findLesson(exerciseId);
  const step = source?.lesson.exercises.find(item => item.id === exerciseId);
  if (!source || !step || played === step.move) return null;
  const board = new Chess(step.fen);
  const moves = board.moves({ verbose: true });
  const alternative = moves.find(move => move.lan === played);
  const target = moves.find(move => move.lan === step.move);
  if (!alternative || !target) return null;
  return {
    lesson: source.lesson.title,
    concept: source.lesson.concept,
    focus: source.focus,
    startingFen: step.fen,
    side: board.turn() === "w" ? "White" : "Black",
    playerMove: alternative.san,
    playerMoveNote: step.mistake?.move === alternative.san ? step.mistake.feedback : undefined,
    lessonMove: target.san,
    objective: step.assessment?.choices[step.assessment.correct][0] ?? step.prompt,
    explanation: step.explanation,
    exampleReplyAfterLessonMove: step.reply,
  };
}
