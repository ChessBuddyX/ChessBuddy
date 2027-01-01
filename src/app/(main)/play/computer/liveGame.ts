import { Chess } from "chess.js";
import type { CustomBot } from "@/lib/customBots";
import { forest } from "@/lib/forest/cast";
import { speak } from "@/lib/forest/dialogue";
import { createVoice, type Reaction } from "./reactions";
import { minutes, outcome, type BotRecord, type Ending, type Setup } from "@/lib/bots";

export type MatchSetup = Setup & { id: string; opening?: string; custom?: CustomBot };
export type Ply = { lan: string; san: string; fen: string; ms: number };

export function customOpponent(custom: CustomBot) {
  // Pick once per match, outside React's initializers. Voice selection is
  // independent of the five engine profiles used by game records.
  const character = forest[custom.avatar];
  return { custom, bot: character.profile, opening: speak(character.id, "opening", undefined, custom.id).text };
}

export class LiveGame {
  private board = new Chess();
  private moves: Ply[] = [];
  private clocks: { w: number; b: number };
  private end?: Ending;
  private paused = false;
  private voice: ReturnType<typeof createVoice>;
  private reaction: Reaction;

  constructor(private setup: MatchSetup, private started: number) {
    this.voice = createVoice(setup.bot, setup.opening, setup.custom);
    this.reaction = this.voice.greeting;
    const ms = setup.format === "untimed" ? 0 : minutes[setup.format] * 60000;
    this.clocks = { w: ms, b: ms };
  }

  snapshot() {
    const turn = this.board.turn();
    const { bot, format, side, id } = this.setup;
    const record: BotRecord | undefined = this.end && {
      ...(this.setup.custom && { customId: this.setup.custom.id }),
      bot, format, side, id, ending: this.end, moves: this.moves.map(({lan, ms}) => ({lan, ms})),
    };
    return {
      reaction: this.reaction,
      turn, moves: this.moves, fen: this.board.fen(), check: this.board.inCheck(),
      clocks: { ...this.clocks }, deadline: format === "untimed" ? null : this.started + this.clocks[turn], paused: this.paused,
      result: this.end && outcome(this.board, this.setup.side, this.end), record,
    };
  }

  // Always settle the clock before accepting a click or a late worker message.
  act(action: "timeout" | "resign" | "engineError" | "retry" | { lan: string; human: boolean }, now: number) {
    if (this.end) return false;
    const turn = this.board.turn();
    if (action === "retry") {
      if (!this.paused) return false;
      this.paused = false;
      this.started = now;
      return true;
    }
    if (this.paused) {
      if (action !== "resign") return false;
      this.paused = false;
      this.end = "resign";
      this.reaction = this.voice.finish("win", undefined, "Resignation");
      return true;
    }
    const timed = this.setup.format !== "untimed";
    const ms = timed ? this.clocks[turn] - Math.max(0, now - this.started) : 0;
    if (timed && ms <= 0) {
      this.clocks[turn] = 0;
      this.end = "timeout";
    } else if (action === "engineError") {
      this.paused = true;
      this.clocks[turn] = ms;
    } else if (action === "resign") {
      this.clocks[turn] = ms;
      this.end = "resign";
    } else {
      if (action === "timeout" || action.human !== (turn === this.setup.side[0])) return false;
      const { lan } = action;
      const escaped = this.board.inCheck();
      let move;
      try {
        move = this.board.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), promotion: lan[4] });
      } catch { return false; }
      this.clocks[turn] = ms;
      this.started = now;
      this.moves = [...this.moves, { lan: move.lan, san: move.san, fen: move.after, ms }];
      if (this.board.isGameOver()) this.end = "board";
      else if (action.human) this.reaction = this.voice.respond(move, this.board, escaped);
    }
    if (this.end) {
      const { result, reason } = outcome(this.board, this.setup.side, this.end);
      const humanWin = this.setup.side === "white" ? "1-0" : "0-1";
      this.reaction = this.voice.finish(result === "1/2-1/2" ? "draw" : result === humanWin ? "loss" : "win",
        this.end === "board" ? this.moves.at(-1)?.san : undefined, reason);
    }
    return true;
  }
}
