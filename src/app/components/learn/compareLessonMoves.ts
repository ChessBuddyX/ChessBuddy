import { Chess, type Move, type Square } from "chess.js";
import type { Playstyle } from "@/lib/strategy/course";

export function lessonHeading(move: Move, playstyle?: Playstyle) {
  const focus = playstyle === "attack" ? "fits the attack" :
    playstyle === "defence" ? "helps your defence" :
    playstyle === "position" ? "improves your position" : "works";
  return "Why " + move.san + " " + focus;
}

// Supplement the authored explanation with a concrete difference between
// the two resulting positions. Omit the comparison if the evidence is unclear.
export function compareLessonMoves(played: Move, lesson: Move, playstyle: Playstyle, explanation: string) {
  const actual = new Chess(played.after);
  const intended = new Chess(lesson.after);
  if (actual.isGameOver() || intended.isGameOver()) return;

  if (playstyle === "attack") {
    if (intended.inCheck()) {
      const replies = intended.moves();
      if (replies.length === 1) return lesson.san + " forces a single reply, " + replies[0] + ".";
      if (!actual.inCheck()) return lesson.san + " gives check, limiting the opponent to " + replies.length + " replies.";
    } else {
      // A null move tests the threat if the opponent ignores it.
      intended.move(null);
      const mate = intended.moves().find(san => san.endsWith("#"));
      if (mate) return lesson.san + " threatens " + mate + " on your next turn.";
    }
  }

  if (playstyle === "defence") {
    const mate = actual.moves().find(san => san.endsWith("#"));
    if (mate && !intended.moves().some(san => san.endsWith("#"))) {
      return played.san + " allows " + mate + ". " + lesson.san + " removes the immediate mate.";
    }
    const threat = actual.moves({ verbose: true }).find(move => move.captured === "q" || move.captured === "r");
    if (threat && intended.get(threat.to)?.type === threat.captured &&
      !intended.moves({ verbose: true }).some(move => move.to === threat.to && move.captured)) {
      return "After " + played.san + ", " + threat.san + " is possible. " + lesson.san + " prevents that capture.";
    }
  }

  if (playstyle === "position") {
    // Only compare squares the lesson actually discusses.
    for (const square of (explanation.match(/\b[a-h][1-8]\b/g) ?? []) as Square[]) {
      if (intended.get(square) || actual.get(square)) continue;
      const target = intended.attackers(square, lesson.color);
      const alternative = actual.attackers(square, played.color);
      if (target.length > alternative.length && target.includes(lesson.to)) {
        const format = new Intl.ListFormat("en");
        return lesson.san + " gives you control of " + square + " from " + format.format(target) + ". " +
          (alternative.length ? "After " + played.san + ", you cover it from " + format.format(alternative) + " only."
            : "After " + played.san + ", you leave it unguarded.");
      }
    }
  }
}
