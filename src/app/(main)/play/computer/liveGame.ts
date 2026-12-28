import { Chess } from "chess.js";
import { minutes, outcome, type BotRecord, type Ending, type Setup } from "@/lib/bots";

export type MatchSetup = Setup & { id: string };
export type Ply = { lan: string; san: string; fen: string; ms: number };

export class LiveGame {
  private board = new Chess();
  private moves: Ply[] = [];
  private clocks: { w: number; b: number };
  private end?: Ending;
  private paused = false;

  constructor(private setup: MatchSetup, private started: number) {
    const ms = setup.format === "untimed" ? 0 : minutes[setup.format] * 60000;
    this.clocks = { w: ms, b: ms };
  }

  snapshot() {
    const turn = this.board.turn();
    const { bot, format, side, id } = this.setup;
    const record: BotRecord | undefined = this.end && {
      bot, format, side, id, ending: this.end, moves: this.moves.map(({lan, ms}) => ({lan, ms})),
    };
    return {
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
      let move;
      try {
        move = this.board.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), promotion: lan[4] });
      } catch { return false; }
      this.clocks[turn] = ms;
      this.started = now;
      this.moves = [...this.moves, { lan: move.lan, san: move.san, fen: move.after, ms }];
      if (this.board.isGameOver()) this.end = "board";
    }
    return true;
  }
}
