import { Chess, SQUARES, type Color, type Square } from "chess.js";
import type { Format } from "@/lib/bots";
import type { BotSettings } from "@/lib/customBots";

export type Candidate = { lan: string; cp: number; mate?: number };
type Profile = Pick<BotSettings, "rating" | "aggression" | "defense" | "risk" | "trades">;

const strength = (rating: number) => Math.min(1, Math.max(0, (rating - 400) / 2600));

// Limit the number of positions searched so fast devices don't accidentally
// give beginner bots expert calculation. Time and depth remain hard ceilings.
export function searchPlan(rating: number, format: Format, remaining = Infinity) {
  const skill = strength(rating);
  const cap = { bullet: 620, blitz: 1450, rapid: 2650, untimed: 3500 }[format];
  const depth = rating >= 2000 ? 26 : rating >= 1700 ? 24 : rating >= 1300 ? 22 : rating >= 1000 ? 18 : 16;
  return {
    depth,
    count: Math.max(3, 10 - Math.round(10 * skill)),
    nodes: rating === 3000 ? undefined : Math.round(1200 * 2 ** ((rating - 400) / 220)),
    time: Math.max(5, Math.round(Math.min(cap * (.24 + .76 * skill), remaining / 24))),
  };
}

// A preference sets the first move only. Against uncommon first moves use the engine.
export function openingMove(preference: BotSettings["opening"], history: string[]) {
  if (preference === "Adaptive" || history.length > 1) return;
  const index = preference === "King’s pawn" ? 0 : preference === "Queen’s pawn" ? 1 : 2;
  if (!history.length) return ["e2e4", "d2d4", "c2c4"][index];
  if (history[0] === "e2e4") return ["e7e5", "d7d5", "c7c5"][index];
  if (history[0] === "d2d4") return ["e7e6", "d7d5", "g8f6"][index];
}

const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function kingPressure(board: Chess, color: Color) {
  const king = board.findPiece({ type: "k", color })[0];
  const enemy = color === "w" ? "b" : "w";
  let pressure = 0;
  for (const file of "abcdefgh") {
    if (Math.abs(file.charCodeAt(0) - king.charCodeAt(0)) > 1) continue;
    for (let rank = Math.max(1, +king[1]-1); rank <= Math.min(8, +king[1]+1); rank++) {
      if (board.isAttacked((file + rank) as Square, enemy)) pressure++;
    }
  }
  return pressure;
}

// Compare resulting positions, so moving a threatened rook OR interposing a
// defender improves safety. The engine still evaluates the tactical consequences.
export function styleSignals(fen: string, lan: string) {
  const board = new Chess(fen);
  const move = board.move(lan);
  const us = move.color, them = board.turn();
  let threats = 0, loose = 0;
  for (const square of SQUARES) {
    const piece = board.get(square);
    if (!piece || piece.type === "k") continue;
    const mine = piece.color === us;
    if (!board.isAttacked(square, mine ? them : us)) continue;
    const weight = value[piece.type] * (board.isAttacked(square, piece.color) ? .25 : 1);
    if (mine) loose += weight;
    else threats += weight;
  }
  const exposed = board.isAttacked(move.to, them);
  const enemyPressure = kingPressure(board, them), ownPressure = kingPressure(board, us);
  const sacrifice = exposed ? Math.max(0, value[move.piece] - (move.captured ? value[move.captured] : 0)) : 0;
  const advance = (+move.to[1] - +move.from[1]) * (us === "w" ? 1 : -1);
  return {
    aggression: +board.inCheck() * 1.25 + .32 * enemyPressure + .15 * threats + .12 * advance,
    defense: (move.san.startsWith("O-O") ? 1.3 : 0) - .4 * ownPressure - .26 * loose,
    risk: .5 * +exposed + .26 * sacrifice + .12 * loose + .1 * (ownPressure + enemyPressure),
    trades: move.captured && move.captured !== "p" && exposed ? 1.4 : move.captured ? .5 : 0,
  };
}

export function chooseMove(fen: string, moves: Candidate[], bot: Profile, roll: number) {
  // Mate scores are distances, not centipawns. Take a forced win, avoid a
  // forced loss where possible and otherwise choose the longest resistance.
  const wins = moves.filter(m => m.mate !== undefined && m.mate > 0);
  if (wins.length) return wins.sort((a,b) => a.mate! - b.mate!)[0].lan;
  const safe = moves.filter(m => m.mate === undefined).sort((a,b) => b.cp - a.cp);
  if (!safe.length) return [...moves].sort((a,b) => a.mate! - b.mate!)[0]?.lan;
  const best = safe[0].cp;
  const skill = strength(bot.rating);
  const weakness = (1 - skill) ** 3;
  const bias = (percent: number) => (percent - 50) / 50;
  const risk = bias(bot.risk);
  // First rule out costly moves, even for a very aggressive personality.
  // Loss is measured in centipawns from this side's best available move.
  const maxLoss = 5 + 500 * weakness;
  const temperature = 1 + 155 * weakness;
  const options = safe.filter(m => best - m.cp <= maxLoss);
  if (options.length === 1) return options[0].lan;
  // Softmax over score gaps and style. Ranking still matters at shallow depth
  // where several moves can share a noisy evaluation.
  const scores = options.map(({ lan, cp }, index) => {
    const s = styleSignals(fen, lan);
    const style = bias(bot.aggression) * s.aggression + bias(bot.defense) * s.defense
      + risk * s.risk + bias(bot.trades) * s.trades;
    return (cp - best) / temperature + 1.5 * Math.tanh(style) - index * (.03 + .75 * skill);
  });
  const max = Math.max(...scores);
  const weights = scores.map(score => Math.exp(score - max));
  let ticket = roll * weights.reduce((sum, weight) => sum + weight, 0);
  for (const [i, weight] of weights.entries()) {
    ticket -= weight;
    if (ticket < 0) return options[i].lan;
  }
  return options[0].lan;
}
