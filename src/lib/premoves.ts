import { Chess, SQUARES, type Color, type Square } from "chess.js";
import type { PositionDataType } from "react-chessboard";

export type Premove = {
  from: Square;
  to: Square;
  piece: string;
  promotion?: "q";
};

// Show possible destinations without assuming which squares the opponent
// will vacate, capture or attack. Only the real reply determines legality.
export function premoveTargets(position: string, pieces: PositionDataType, from: Square) {
  const piece = pieces[from]?.pieceType;
  if (!piece) return [];
  const side = piece[0];
  const white = side === "w";
  const board = new Chess(position);
  const file = from.charCodeAt(0);
  const rank = Number(from[1]);
  const moves: { to: Square; captured: boolean }[] = [];

  for (const to of SQUARES) {
    if (to === from) continue;
    const target = pieces[to]?.pieceType;
    const dx = to.charCodeAt(0) - file;
    const dy = Number(to[1]) - rank;
    const x = Math.abs(dx), y = Math.abs(dy);
    // A recapture can be queued while our piece still occupies the square.
    if (target?.[0] === side && (target[1] === "K" || !board.isAttacked(to, board.turn()))) continue;

    let possible = false;
    switch (piece[1]) {
      case "P": {
        const forward = white ? 1 : -1;
        possible = dy === forward && (x === 1 || (x === 0 && target?.[0] !== side));
        if (x === 0 && dy === 2 * forward && rank === (white ? 2 : 7)) {
          possible = !pieces[from[0] + (rank + forward)] && !target;
        }
        break;
      }
      case "N":
        possible = x * y === 2;
        break;
      case "K":
        possible = Math.max(x, y) === 1;
        if (from === (white ? "e1" : "e8") && y === 0 && x === 2) {
          const kingSide = dx > 0;
          const right = kingSide ? "k" : "q";
          possible = position.split(" ")[2].includes(white ? right.toUpperCase() : right)
            && pieces[(kingSide ? "h" : "a") + rank]?.pieceType === side + "R"
            && (kingSide ? ["f", "g"] : ["b", "c", "d"]).every(f => !pieces[f + rank]);
        }
        break;
      default: {
        const diagonal = x === y && piece[1] !== "R";
        const straight = (!x || !y) && piece[1] !== "B";
        if (!diagonal && !straight) break;
        possible = true;
        for (let i = 1; i < Math.max(x, y); i++) {
          const between = String.fromCharCode(file + Math.sign(dx) * i) + (rank + Math.sign(dy) * i);
          if (pieces[between]) { possible = false; break; }
        }
        break;
      }
    }
    if (possible) moves.push({ to, captured: !!target || (piece[1] === "P" && x === 1) });
  }
  return moves;
}

// This is a display copy only. Clocks, sounds and move history use the real FEN.
export function previewPremoves(pieces: PositionDataType, moves: Premove[], enPassant: string) {
  const preview = { ...pieces };
  for (const { from, to, piece, promotion } of moves) {
    delete preview[from];
    preview[to] = { pieceType: promotion ? piece[0] + "Q" : piece };
    if (piece[1] === "P" && to === enPassant) delete preview[to[0] + from[1]];
    if (piece[1] === "K" && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
      const kingSide = to[0] === "g";
      delete preview[(kingSide ? "h" : "a") + from[1]];
      preview[(kingSide ? "f" : "d") + from[1]] = { pieceType: piece[0] + "R" };
    }
  }
  return preview;
}

// Reject history jumps, changed pieces, checks and other invalidated plans
// before a queued move can reach the game's normal move handler.
export function validatePremove(before: string, position: string, side: Color, move: Premove) {
  const game = new Chess(position);
  if (game.turn() !== side || game.isGameOver()) return null;
  const source = game.get(move.from);
  if (source?.color !== side || side + source.type.toUpperCase() !== move.piece) return null;
  const fen = game.fen();
  if (!new Chess(before).moves({ verbose: true }).some(reply => reply.after === fen)) return null;
  try {
    return game.move({ from: move.from, to: move.to, promotion: move.promotion }).after;
  } catch {
    return null;
  }
}
