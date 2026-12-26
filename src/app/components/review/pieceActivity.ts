import { Chess, SQUARES, type Color, type PieceSymbol, type Square } from "chess.js";
import type { ReviewPosition } from "@/types/game-review";

export const pieceNames = {
  r: "Rook", b: "Bishop", n: "Knight", q: "Queen", k: "King", p: "Pawn",
};
export const pieceTypes = Object.keys(pieceNames) as PieceSymbol[];

export type PieceTurn = {
  index: number;
  from: Square;
  to: Square;
  label: string;
};

export function pieceTurns(positions: ReviewPosition[], side: Color) {
  const turns: Record<PieceSymbol, PieceTurn[]> = {
    r: [], b: [], n: [], q: [], k: [], p: [],
  };
  positions.forEach(({ move }, index) => {
    if (!move || move.color !== side || !index) return;
    const number = positions[index - 1].fen.split(" ")[5];
    const label = number + (side === "w" ? ". " : "... ") + move.san;
    turns[move.piece as PieceSymbol]?.push({
      index, label, from: move.from as Square, to: move.to as Square,
    });
    // A castle is also a rook movement. Show it in both histories.
    const rank = side === "w" ? "1" : "8";
    if (move.piece === "k" && move.from === "e" + rank &&
        (move.to === "g" + rank || move.to === "c" + rank)) {
      const short = move.to[0] === "g";
      turns.r.push({
        index, label,
        from: ((short ? "h" : "a") + rank) as Square,
        to: ((short ? "f" : "d") + rank) as Square,
      });
    }
  });
  return turns;
}

export function inspectPiece(board: Chess, square: Square) {
  const piece = board.get(square);
  if (!piece) return null;
  const side = piece.color;
  const enemy = side === "w" ? "b" : "w";
  const targets = SQUARES.filter(target =>
    board.get(target)?.color === enemy && board.attackers(target, side).includes(square)
  );
  const defenders = board.attackers(square, side);
  const attackers = board.attackers(square, enemy);
  const moves = board.turn() === side
    ? [...new Set(board.moves({ square, verbose: true }).map(move => move.to))]
    : null;

  let insight: string;
  if (board.isCheckmate()) {
    insight = board.turn() === side
      ? "Checkmate. Go back one move to see how your king was trapped."
      : "Checkmate. Your opponent’s king has no legal way out of check.";
  } else if (board.isStalemate()) {
    insight = "Stalemate. The side to move has no legal moves and its king is not in check.";
  } else if (attackers.length) {
    insight = piece.type === "k"
      ? "Your king is in check. The next move must get it out of check."
      : defenders.length
        ? "This piece is under attack, but it has support. Check what you would lose in a trade."
        : "This piece is under attack and no friendly piece guards it. Look for a way to move or protect it.";
  } else if (moves?.length === 0) {
    insight = "This piece has no legal move right now. Look for a blocker, a pin or a check on your king.";
  } else if (targets.length) {
    insight = "This piece puts pressure on " + targets.join(", ") + ". Check what could take it back before capturing.";
  } else if (piece.type === "r") {
    const pawns = board.findPiece({ type: "p", color: side });
    insight = pawns.some(pawn => pawn[0] === square[0])
      ? "A friendly pawn shares this file. Look for an open file where the rook can reach farther."
      : "No friendly pawn blocks this file. Look for a way to bring the rook into the opponent’s half.";
  } else {
    insight = {
      n: "Look for a square where the knight could attack two pieces at once.",
      b: "Follow both diagonals. Moving a pawn out of the way can open a line for this bishop.",
      q: "Look for a target the queen can attack together with another piece.",
      p: "Check which pieces this pawn protects before pushing it forward.",
      k: "The king is out of check. Watch the nearby squares before bringing it forward.",
    }[piece.type];
  }
  return { targets, defenders, attackers, moves, insight };
}
