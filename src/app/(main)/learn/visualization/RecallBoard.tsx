import { SQUARES, type Square } from "chess.js";
import { useState, type KeyboardEvent } from "react";
import { useBoardAppearance } from "@/app/components/chess/ChessBoard";
import { visionSquare, type VisionDrill } from "@/lib/visualization";
import s from "./Visualization.module.css";

const names: Record<string, string> = { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight", P: "pawn" };
export const pieceName = (symbol: string) => names[symbol.toUpperCase()];
export const pieceLabel = (code: string) => (code[0] === "w" ? "White" : "Black") + " " + pieceName(code[1]);
const fromBlack = SQUARES.slice().reverse();

type Props = {
  side: VisionDrill["side"];
  placed: string[];
  labels?: boolean;
  miss?: Square;
  selected?: Square;
  hint?: Square;
  onPick?: (square: Square) => void;
};

// Render only the puzzle clues and answers already placed. There is no hidden
// chessboard, FEN, piece image or accessible label containing the solution.
export default function RecallBoard({ side, placed, labels, miss, selected, hint, onPick }: Props) {
  const { colors, pieces, boardState, boardTheme, surface, prefs } = useBoardAppearance(side);
  const order = side === "white" ? SQUARES : fromBlack;
  const [focus, setFocus] = useState(0);
  const occupied = new Map(placed.map(code => [visionSquare(code), code]));
  function navigate(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    const direction: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -8, ArrowDown: 8 };
    const delta = direction[event.key];
    if (!delta) return;
    event.preventDefault();
    event.stopPropagation();
    const next = i + delta;
    if (!order[next] || (Math.abs(delta) === 1 && Math.floor(next / 8) !== Math.floor(i / 8))) return;
    const button = event.currentTarget.parentElement?.children[next] as HTMLButtonElement;
    button?.focus();
  }

  return <div className={s.board} role="group" aria-label={"Board from " + side + "’s side"}
    data-board-state={boardState} style={surface}>
    {order.map((square, i) => {
      const dark = (i + Math.floor(i / 8)) % 2;
      const code = occupied.get(square);
      const piece = code?.length === 4 ? code.slice(0, 2) : undefined;
      const Piece = piece && pieces[piece];
      const status = miss === square ? "miss" : hint === square ? "hint" : selected === square ? "selected" : undefined;
      return <button key={square} type="button" disabled={!onPick}
        data-square={square} data-mark={status} tabIndex={focus === i ? 0 : -1}
        aria-label={square + (piece ? ", " + pieceLabel(piece) : code ? ", found" : "")}
        onFocus={() => setFocus(i)} onKeyDown={e => navigate(e, i)} onClick={() => onPick?.(square)}
        style={{ backgroundColor: surface ? "transparent" : colors[dark], backgroundImage: boardTheme?.texture, color: colors[1 - dark] }}>
        {labels && prefs.coordinates && i % 8 === 0 && <small className={s.rank}>{square[1]}</small>}
        {labels && prefs.coordinates && i >= 56 && <small className={s.file}>{square[0]}</small>}
        {Piece ? <Piece/> : code && <span className={s.dot}>{square}</span>}
      </button>;
    })}
  </div>;
}
