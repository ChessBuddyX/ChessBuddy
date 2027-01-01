import { playerStorage } from "@/app/playerStorage";
import type { Chess, Move } from "chess.js";
import { bots } from "@/lib/bots";
import { gameCommentary, moveCommentary, type MoveContext } from "@/lib/botCommentary";
import { rotateLine } from "@/lib/rotateLine";
import type { CustomBot } from "@/lib/customBots";
import { forest } from "@/lib/forest/cast";
import { speak } from "@/lib/forest/dialogue";
import { openingsFor } from "@/lib/reef/dialogue";
import type { Reaction as Expression } from "@/lib/reef/portraits";

const expressions = {
  ready: "Neutral", sly: "Thinking", happy: "Happy", haunted: "Scary", angry: "Angry",
  startled: "Shocked", defeated: "Sad", victory: "Victory",
} satisfies Record<string, Expression>;
export type Reaction = { mood: keyof typeof expressions; text: string; san?: string; position?: MoveContext };
export const expressionFor = (reaction: Reaction) => expressions[reaction.mood];

export function nextGreeting(index: number, storage = playerStorage) {
  const key = "reef-openings-" + bots[index].id;
  const pool = openingsFor(index);
  const recent = (storage.getItem(key) ?? "").split(",").filter(Boolean);
  const reset = recent.length >= pool.length;
  const excluded = reset ? recent.slice(-1) : recent;
  const available = pool.filter((_, i) => !excluded.includes(String(i)));
  const line = available[Math.floor(Math.random() * available.length)];
  storage.setItem(key, [...(reset ? [] : recent), pool.indexOf(line)].join(","));
  return line;
}

export function createVoice(index: number, opening?: string, custom?: CustomBot) {
  const actor = custom ? forest[custom.avatar].id : bots[index].id;
  const key = "chess.comment." + (custom ? custom.id + "." : "") + actor + ".";
  const greeting: Reaction = {
    mood: "ready",
    text: opening ?? (custom ? speak(forest[custom.avatar].id, "opening", undefined, custom.id).text
      : rotateLine(key + "opening", openingsFor(index))),
  };

  const square = /\b[a-h][1-8]\b/;
  let movesSinceSquare = 0;
  function respond(move: Move, board?: Chess, escaped?: boolean): Reaction {
    const { cue, mood, lines } = moveCommentary(move, board, escaped);
    const text = rotateLine(key + cue, lines, movesSinceSquare < 3 ? square : undefined);
    movesSinceSquare = square.test(text) ? 0 : movesSinceSquare + 1;
    return {
      mood, san: move.san, text,
      position: { before: move.before, lan: move.lan },
    };
  }

  function finish(outcome: "win" | "loss" | "draw", san?: string, reason?: string): Reaction {
    const mood = outcome === "win" ? "victory" : outcome === "loss" ? "defeated" : "sly";
    const { cue, lines } = gameCommentary(outcome, reason);
    return { mood, text: rotateLine(key + cue, lines), san };
  }
  return { greeting, respond, finish };
}
