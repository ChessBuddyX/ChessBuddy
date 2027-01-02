import { Chess, SQUARES, type Move, type Square } from "chess.js";
import { preservingMove, type EndgameTable, type Outcome } from "./endgameTablebase";

const pieces = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const distance = (a: Square, b: Square) =>
  Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])));

function queenStalemates(move: Move) {
  const game = new Chess(move.before);
  game.move({ from: move.from, to: move.to, promotion: "q" });
  return game.isStalemate();
}

// Describe concrete board changes. The result and the choice of move come
// exclusively from the table, never from a material or positional heuristic.
export function explainEndgameMove(move: Move) {
  const after = new Chess(move.after);
  const replies = after.moves({ verbose: true });
  if (!replies.length) return after.isCheck()
    ? "The king is in check with no legal escape."
    : "The opponent has no legal move and is outside check. That’s stalemate.";
  if (after.isInsufficientMaterial()) return "Neither side has enough material to mate.";
  if (after.isDrawByFiftyMoves()) return "The 50-move rule ends the game here.";
  if (move.promotion) {
    if (move.promotion !== "q" && queenStalemates(move)) {
      return "A queen would stalemate the king. The " + pieces[move.promotion] + " leaves " + replies[0].san + " available.";
    }
    return "Your pawn becomes a " + pieces[move.promotion] + (after.isCheck() ? " with check." : ".");
  }
  if (replies.length === 1) return "The only legal reply is " + replies[0].san + ".";
  const enemy = after.turn();
  const other = after.findPiece({ color: enemy, type: "k" })[0];
  const board = after.board().flat();
  const target = board.find(piece =>
    piece && piece.color === enemy && piece.type !== "k" && after.attackers(piece.square, move.color).includes(move.to));
  const pawns = board.filter(piece => piece?.type === "p");
  const before = new Chess(move.before);
  if (before.isCheck() && after.isCheck() && move.piece !== "k" && !move.captured) {
    return "Your " + pieces[move.piece] + " blocks the check and checks back. The opponent must answer immediately.";
  }
  if (after.isCheck() && target) {
    return "You give check and attack the " + pieces[target.type] + " on " + target.square + " at the same time.";
  }
  if (move.captured) {
    const recapture = replies.find(reply => reply.to === move.to && reply.captured);
    if (recapture && new Chess(recapture.after).isInsufficientMaterial()) {
      return "After " + recapture.san + " neither side has mating material.";
    }
    return "Your " + pieces[move.piece] + " removes the " + pieces[move.captured] + " on " + move.to +
      (after.isCheck() ? " with check." : ".");
  }
  if (after.isCheck() && move.piece === "r" && move.to[1] === other[1] && distance(move.to, other) >= 3) {
    return "The rook checks from the side, too far away for the king on " + other + " to attack it in one step.";
  }
  if (after.isCheck()) return "The check limits the opponent to " + replies.length + " legal replies.";
  if (before.isCheck() && move.piece !== "k") {
    return "Your " + pieces[move.piece] + " blocks the check on " + move.to +
      (after.isAttacked(move.to, move.color) ? " with support." : ".");
  }
  if (move.piece === "p") {
    const capture = replies.find(reply => reply.piece === "p" && reply.to === move.to);
    const runner = pawns.find(piece => piece?.color === move.color && piece.square !== move.to);
    if (capture && runner && move.to[0] !== runner.square[0] && capture.from[0] === runner.square[0]) {
      return "If " + capture.san + ", the pawn leaves the " + runner.square[0] + "-file and clears the way for your other pawn.";
    }
    const steps = Math.abs(Number(move.to[1]) - (move.color === "w" ? 8 : 1));
    return steps === 1 ? "The pawn is one step from promotion." :
      "The pawn now needs " + steps + " more advances to promote.";
  }
  for (const pawn of pawns) {
    if (!pawn) continue;
    const last = (pawn.square[0] + (pawn.color === "w" ? "8" : "1")) as Square;
    const ahead = (pawn.square[0] + (Number(pawn.square[1]) + (pawn.color === "w" ? 1 : -1))) as Square;
    if (move.piece === "r" && pawn.color === enemy && move.to[1] === ahead[1] &&
        distance(other, ahead) === 1 && after.attackers(ahead, move.color).includes(move.to)) {
      return "Your rook covers the rank ahead of the pawn. The king on " + other + " cannot step onto " + ahead + " to lead it forward.";
    }
    if (last === move.to && pawn.color === enemy) return "Your " + pieces[move.piece] + " occupies the promotion square " + last + ".";
    if (after.attackers(last, move.color).includes(move.to) && !before.attackers(last, move.color).includes(move.from)) {
      return "Your " + pieces[move.piece] + " now covers the promotion square " + last + ".";
    }
    if (pawn.color === move.color && after.attackers(pawn.square, move.color).includes(move.to)) {
      return "Your " + pieces[move.piece] + " protects the pawn on " + pawn.square + ".";
    }
    if (pawn.color === enemy && (move.piece === "b" || move.piece === "n")) {
      const stop = SQUARES.find(sq => sq[0] === last[0] && distance(sq, last) < distance(pawn.square, last)
        && after.attackers(sq, move.color).includes(move.to));
      if (stop) return "Your " + pieces[move.piece] + " covers " + stop + " on the pawn’s path to " + last + ".";
    }
    if (pawn.color === enemy && move.piece === "k" && distance(move.to, last) < distance(move.from, last)) {
      return "Your king moves closer to " + last + ", where the pawn on " + pawn.square + " wants to promote.";
    }
  }
  if (target) return "Your " + pieces[move.piece] + " attacks the " + pieces[target.type] + " on " + target.square + ".";
  if (move.piece === "k") {
    if (distance(move.to, other) === 2 && (move.to[0] === other[0] || move.to[1] === other[1])) {
      return "Your king takes direct opposition against the king on " + other + ".";
    }
    for (const pawn of pawns) {
      if (pawn && distance(move.to, pawn.square) < distance(move.from, pawn.square)) {
        return "Your king closes in on the pawn on " + pawn.square + ".";
      }
    }
  }
  const denied = SQUARES.find(sq => distance(sq, other) === 1 && !after.get(sq)
    && after.attackers(sq, move.color).includes(move.to));
  if (denied) return "The " + pieces[move.piece] + " keeps the opposing king off " + denied + ".";
  const exits = replies.filter(reply => reply.piece === "k").map(reply => reply.to);
  if (!exits.length) return "The opposing king has no legal move. Another piece has to move.";
  if (exits.length <= 3) return "The opposing king can move only to " + new Intl.ListFormat("en", { type: "disjunction" }).format(exits) + ".";
  return "The opposing king has " + exits.length + " legal squares after this move.";
}

export function reviewEndgameMove(table: EndgameTable, played: Move, terminal?: Outcome) {
  const after = terminal ?? table.moves.get(played.lan);
  if (!after) return;
  const before = table.outcome;
  const mistake = before === "win" ? after !== "win" : before === "draw" && after === "loss";
  const best = mistake ? preservingMove(played.before, table) : played;
  if (!best) return;
  const count = [...table.moves.values()].filter(value => value === before).length;
  const title = mistake ? before === "win" ? "Missed win" : "Missed draw"
    : after === "win" ? count === 1 ? "Only winning move" : "Win preserved"
    : after === "draw" ? count === 1 ? "Only drawing move" : "Draw held"
    : "Still losing";
  const action = before === "win" ? "wins" : "holds the draw";
  const correction = mistake ? best.san + (count === 1 ? " is the only move that " : " ") + action + ". " : "";
  const mate = mistake && after === "loss" ? new Chess(played.after).moves().find(san => san.endsWith("#")) : null;
  const consequence = mate ? played.san + " allows " + mate + ". " : "";
  return { before, after, mistake, title, san: played.san,
    explanation: consequence + correction + explainEndgameMove(best) };
}
