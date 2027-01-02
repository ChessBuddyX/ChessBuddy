import { Chess, type Move } from "chess.js";
import type { Exercise, Lesson } from "../learn";

export const tierNames = ["Beginner", "Intermediate", "Intermediate+", "Advanced", "Advanced+", "Expert", "Expert+"] as const;
export const tierHelp = [
  "Start with a clear target and a guided move.",
  "Use the objective to choose a move. Hints are available.",
  "Identify the target before choosing a move.",
  "Work out the plan from the position.",
  "Watch what changes when your opponent deviates.",
  "Compare candidate moves before committing.",
  "Decide independently, then review the feedback.",
];

export type Study = {
  id: string;
  title?: string;
  concept?: string;
  start: string;
  line: string;
  branch: string;
  replies?: [main: string, alternative: string];
  test: [fen: string, move: string];
  // A null note uses the original guided exercise, including its custom feedback.
  notes: [string | null, string | null, string | null, string | null, string];
};

export type PlanPosition = { fen: string; move: string; choices: [string, string][] };
export type Playstyle = "attack" | "defence" | "position";

const pieceNames = { p: "pawn", b: "bishop", n: "knight", r: "rook", q: "queen", k: "king" };

function describe(move: Move) {
  if (move.isKingsideCastle() || move.isQueensideCastle()) return "castle";
  const piece = pieceNames[move.piece];
  if (move.san.endsWith("#")) return "deliver mate with the " + piece;
  if (move.san.endsWith("+")) return "give check with the " + piece;
  if (move.captured) return "capture the " + pieceNames[move.captured] + " with your " + piece;
  if (move.piece === "p") return "advance the " + move.from[0] + "-pawn " +
    (Math.abs(Number(move.to[1]) - Number(move.from[1])) === 2 ? "two squares" : "one square");
  return "move your " + piece + " to the " + move.to[0] + "-file";
}

// Offer plausible moves from the same position. Never reorder saved answers
// based on the order in which the board happens to display its choices.
function candidates(move: Move) {
  const others = new Chess(move.before).moves({ verbose: true }).filter(m => m.lan !== move.lan);
  others.sort((a, b) => Number(b.piece === move.piece) - Number(a.piece === move.piece));
  return [move.san, ...others.slice(0, 2).map(m => m.san)].sort();
}

function buildLesson(study: Study, tier: number, original?: Lesson): Lesson {
  const { id } = study;
  const title = study.title ?? original!.title;
  const concept = study.concept ?? original!.concept;
  const exercises: Exercise[] = [];
  const line = study.line.split(" ");
  const branch = study.branch.split(" ");

  function add(move: Move, stage: NonNullable<Exercise["strategy"]>["stage"], last?: Move, reply?: string) {
    const index = exercises.length;
    const prior = original?.exercises[index];
    const test = stage === "Test";
    const context = stage === "Adapt"
      ? "Return to the first move. This time your opponent played " + last!.san + " instead of " + line[1] + "."
      : last ? (move.color === "w" ? "Black" : "White") + " played " + last.san + "."
      : test ? "A fresh position. Apply the idea without a hint." : "";
    const action = describe(move);
    const prompt = test ? "Apply the idea in a new position." :
      tier === 0 ? "Can you " + action + "?" :
      tier === 1 ? "How can you " + action + " to carry out the plan?" :
      tier === 2 ? "Identify the target and choose your move." :
      stage === "Adapt" ? "How does this reply change your plan?" :
      tier === 5 ? "Compare the candidates and play your choice." :
      tier === 6 ? "What would you play?" : "Choose a plan and play the next move.";
    exercises.push({
      ...prior,
      id: id + "-" + (index + 1),
      fen: move.before,
      move: move.lan,
      prompt: prior && tier < 3 ? prior.prompt : prompt,
      hint: prior?.hint ?? "Look at the " + pieceNames[move.piece] + " on " + move.from + ". Try to " + action + ".",
      explanation: study.notes[index] ?? prior!.explanation,
      initialFen: last?.before,
      lastMove: last && { from: last.from, to: last.to },
      reply,
      strategy: { tier, stage, context, candidates: tier === 5 && !test ? candidates(move) : undefined },
    });
  }

  // Both branches start after the learner's first move. A different reply
  // creates a new exercise, never a new prerequisite for the original line.
  const game = new Chess(study.start);
  const first = game.move(line[0]);
  add(first, "Study", undefined, line[1]);
  if (study.replies) exercises[0].comparison = {
    replyNote: study.replies[0],
    alternative: branch[0],
    alternativeNote: study.replies[1],
  };
  for (const [moves, stage] of [[line.slice(1), "Continue"], [branch, "Adapt"]] as const) {
    const board = new Chess(first.after);
    for (let i = 0; i < moves.length; i += 2) {
      const last = board.move(moves[i]);
      add(board.move(moves[i + 1]), i === 0 ? stage : "Continue", last, moves[i + 2]);
    }
  }
  add(new Chess(study.test[0]).move(study.test[1]), "Test");
  return { id, title, concept, exercises };
}

function buildAssessment(id: string, tier: number, plan: PlanPosition): Lesson {
  const correct = [...plan.fen].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 0) % plan.choices.length;
  const choices = plan.choices.slice(1);
  choices.splice(correct, 0, plan.choices[0]);
  return {
    id, title: "Find the Plan", concept: "Choose a plan first, then demonstrate it on the board.",
    exercises: [{
      id, fen: plan.fen, move: new Chess(plan.fen).move(plan.move).lan,
      prompt: "What should you prioritize?", hint: "", explanation: plan.choices[0][1],
      assessment: { choices, correct },
      strategy: { tier, stage: "Find the Plan", context: "Play the move that carries out your plan." },
    }],
  };
}

export function buildCourse(slug: Playstyle, studies: Study[], plans: PlanPosition[], originals: Lesson[]) {
  // Only replay the lines requested by the active lesson or its diagram.
  // The overview and assessment gates only need the stable progress IDs.
  const lessons = studies.map((study, i) => {
    const original = originals.find(lesson => lesson.id === study.id);
    let cached: Lesson | undefined;
    return {
      id: study.id,
      title: study.title ?? original!.title,
      concept: study.concept ?? original!.concept,
      ids: study.notes.map((_, index) => study.id + "-" + (index + 1)),
      get exercises() {
        cached ??= buildLesson(study, Math.floor(i / 4), original);
        return cached.exercises;
      },
    };
  });
  const tiers = tierNames.map((name, i) => {
    const group = lessons.slice(i * 4, i * 4 + 4);
    return {
      name, lessons: group,
      assessment: buildAssessment(slug + "-plan-" + (i + 1), i, plans[i]),
      prerequisites: group.flatMap(item => item.ids),
    };
  });
  return { lessons, tiers, playstyle: slug };
}
