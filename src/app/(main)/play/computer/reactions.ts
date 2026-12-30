import { playerStorage } from "@/app/playerStorage";
import type { Chess, Move } from "chess.js";
import { bots } from "@/lib/bots";
import { linesFor } from "@/lib/reef/dialogue";
import type { Reaction as Expression } from "@/lib/reef/portraits";

const expressions = {
  ready: "Neutral", sly: "Thinking", happy: "Happy", haunted: "Scary", angry: "Angry",
  startled: "Shocked", defeated: "Sad", victory: "Victory",
} satisfies Record<string, Expression>;
export type Reaction = { mood: keyof typeof expressions; text: string; san?: string };
export const expressionFor = (reaction: Reaction) => expressions[reaction.mood];

export function nextGreeting(index: number, storage = playerStorage) {
  const key = "reef-openings-" + bots[index].id;
  const pool = linesFor(index).opening;
  const recent = (storage.getItem(key) ?? "").split(",").filter(Boolean);
  const reset = recent.length >= pool.length;
  const excluded = reset ? recent.slice(-1) : recent;
  const available = pool.filter((_, i) => !excluded.includes(String(i)));
  const line = available[Math.floor(Math.random() * available.length)];
  storage.setItem(key, [...(reset ? [] : recent), pool.indexOf(line)].join(","));
  return line;
}

export function createVoice(index: number, opening?: string) {
  const lines = linesFor(index);
  const decks = new Map<string[], { left: string[]; last?: string }>();
  function pick(pool: string[]) {
    const deck = decks.get(pool) ?? { left: [] as string[], last: undefined };
    if (!deck.left.length) deck.left = [...pool];
    const options = deck.left.filter(line => line !== deck.last);
    const line = options[Math.floor(Math.random() * options.length)];
    deck.left.splice(deck.left.indexOf(line), 1);
    deck.last = line;
    decks.set(pool, deck);
    return line;
  }

  function respond(move: Move, board?: Chess, escaped = false): Reaction {
    const { san, piece, captured, promotion } = move;
    const say = (mood: Reaction["mood"], pool: string[]): Reaction => ({ mood, san, text: pick(pool) });
    if (san.endsWith("#")) return say("defeated", lines.loss);
    if (san.endsWith("+")) return say("startled", captured ? lines.fork : lines.check);
    if (move.isEnPassant()) return say("angry", lines.pass);
    if (captured) return say("angry", captured === "q" ? lines.queen : lines.capture);
    if (promotion) return say("startled", promotion === "q" ? lines.crown : lines.promotion);
    if (san.startsWith("O-O")) return say("sly", lines.castle);
    if (escaped) return say("happy", lines.escape);
    if (board?.findPiece({ type: "q", color: board.turn() })
      .some(square => board.attackers(square, move.color).includes(move.to))) {
      return say("startled", lines.danger);
    }
    const tone = Math.random();
    if (tone < .3) return say("haunted", lines.scare);
    if (tone < .6) return say("happy", lines.calm);
    return say("sly", lines[piece]);
  }
  function finish(outcome: "win" | "loss" | "draw", san?: string): Reaction {
    const mood = outcome === "win" ? "victory" : outcome === "loss" ? "defeated" : "sly";
    return { mood, text: pick(lines[outcome]), san };
  }
  return { greeting: { mood: "ready", text: opening ?? pick(lines.opening) } as Reaction, respond, finish };
}
