import { Chess, type Move } from "chess.js";
import { exchange, gain } from "../game-review/analysis/tactical-play/motifs";
import type { GameReviewMove, PuzzleComparison, TacticalMotif } from "@/types/game-review";

type Payoff = "mate" | "material" | "defense";
type Result = { nextFen: string } | {
  payoff: Payoff; solution: string[]; branches: number[]; quiet: number;
} | null;

const forcedMate = 90000; // getComparableScore encodes mate as +/- (100000 - distance).
export const MAX_DECISIONS = 6;

// Scores are from the current solver's perspective. Don't demand one of
// two winning mates, or distinguish moves on a small evaluation fluctuation.
function unique(check: PuzzleComparison, legal: Move[]) {
  if (legal.length === 1) return true;
  if (!check.alternative || check.alternative === check.move || check.second == null ||
      !legal.some((move) => move.lan === check.alternative)) return false;
  if (check.score >= forcedMate) return check.second < forcedMate;
  return check.score - check.second >= 100;
}

// Subtract the opponent's best immediate exchange anywhere on the board.
// A captured queen followed by loss of our queen is not a nine-point win.
function secureGain(board: Chess, material: number) {
  if (material < 1) return false;
  const replies = board.moves({ verbose: true });
  if (replies.some((m) => m.san.endsWith("#") || m.isPromotion() || m.isEnPassant())) return false;
  const targets = new Set(replies.filter((m) => m.captured).map((m) => m.to));
  return [...targets].every((square) => exchange(board, square) < material);
}

// Run the same legal replay while collecting engine evidence in the browser
// and when selecting exercises from the saved review on the server.
export function assessCombination(fen: string, record: GameReviewMove): Result {
  const pv = record.bestLineUci;
  if (!pv?.length || pv[0] !== record.bestMoveUci) return null;
  const board = new Chess(fen);
  const sign = board.turn() === "w" ? 1 : -1;
  const branches: number[] = [];
  let material = 0;
  let quiet = 0;
  let mating = false;
  let saving = false;
  for (let i = 0; i < Math.min(pv.length, MAX_DECISIONS * 2 - 1); i++) {
    if (board.isGameOver()) return null;
    const legal = board.moves({ verbose: true });
    const move = legal.find((m) => m.lan === pv[i]);
    if (!move || (!i && legal.length < 2)) return null;
    if (i % 2) {
      material -= gain(move);
      board.move(move);
      continue;
    }
    branches.push(legal.length);
    if (!move.captured && !move.promotion && !/[+#]$/.test(move.san)) quiet++;
    const solution = pv.slice(0, i + 1);
    if (move.san.endsWith("#")) {
      if (legal.filter((m) => m.san.endsWith("#")).length !== 1) return null;
      return { solution, branches, quiet, payoff: "mate" };
    }
    const check = record.puzzleChecks?.[i / 2];
    if (!check) return { nextFen: board.fen() };
    if (check.move !== move.lan || !unique(check, legal) || check.score < -50) return null;
    if (i === 0) {
      mating = check.score >= forcedMate;
      saving = check.score <= 75 && (check.second ?? 0) <= -150 &&
        (record.evaluationAfterWhiteCp * sign <= -150 || record.expectedPointsLoss >= 0.2);
    }
    if (mating && check.score < forcedMate) return null;
    board.move(move);
    material += gain(move);
    if (board.isDraw()) return saving ? { solution, branches, quiet, payoff: "defense" } : null;
    if (check.score >= forcedMate) {
      mating = true;
      continue;
    }
    const reply = board.moves({ verbose: true }).find((m) => m.lan === pv[i + 1]);
    // Follow forcing replies through the exchange, including counterchecks.
    if (reply && (reply.captured || reply.promotion || /[+#]$/.test(reply.san))) continue;
    if (pv[i + 1] && !reply) return null;
    // A checking capture can itself be the fork. Keep the following
    // capture after the king moves, even if the first pawn was already safe.
    if (reply && pv[i + 2]) {
      const follow = new Chess(reply.after).moves({ verbose: true }).find((m) => m.lan === pv[i + 2]);
      if (!follow) return null;
      if (follow.captured || follow.promotion || follow.san.endsWith("#")) continue;
    }
    if ((move.captured || move.promotion) && secureGain(board, material)) {
      return { solution, branches, quiet, payoff: "material" };
    }
    if (saving && reply && !board.isCheck() &&
        !board.moves({ verbose: true }).some((m) => m.san.endsWith("#"))) {
      return { solution, branches, quiet, payoff: "defense" };
    }
  }
  return null;
}

const complexity: Record<TacticalMotif, number> = {
  fork: 40, pin: 75, skewer: 75, discoveredAttack: 110, removingDefender: 135,
  deflection: 180, overloadedDefender: 200, zwischenzug: 240,
};

// A local estimate on the village scale. log2(branches) measures the
// information needed to choose among legal moves at each decision.
export function estimateRating(result: Extract<Result, { payoff: Payoff }>, motifs: TacticalMotif[]) {
  const { branches, quiet, payoff } = result;
  const depth = branches.length;
  const bits = branches.reduce((sum, n) => sum + Math.log2(n), 0);
  const themes = [...new Set(motifs)].map((kind) => complexity[kind]);
  const tactics = Math.max(0, ...themes) + Math.max(0, themes.length - 1) * 60;
  const base = payoff === "mate" && depth === 1 ? 300 + bits * 8 :
    350 + 195 * (depth - 1) + bits * 36 + quiet * 110 + tactics + (payoff === "defense" ? 140 : 0);
  return Math.min(2890, Math.max(300, Math.round(base / 10) * 10));
}
