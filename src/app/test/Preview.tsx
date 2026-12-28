import { useState, type ReactNode } from "react";
import { Chess, SQUARES, type Square } from "chess.js";
import { defaultPieces } from "react-chessboard";
import type { BoardDraft } from "../components/chess/analysisPosition";
import s from "./page.module.css";

const opening = ["e4", "e5", "Nf3", "Nc6"];
const game = new Chess();
opening.forEach(move => game.move(move));
export const sampleFen = game.fen();
export const flippedSquares = [...SQUARES].reverse();

export function Piece({ code }: { code: string }) {
  const key = (code === code.toUpperCase() ? "w" : "b") + code.toUpperCase();
  const Icon = defaultPieces[key];
  return <Icon />;
}

export function Board({ draft, flipped, selected, onPlace, highlight, draggable }: {
  draft: BoardDraft;
  flipped?: boolean;
  selected?: Square | null;
  onPlace?: (square: Square) => void;
  highlight?: Square[];
  draggable?: boolean;
}) {
  return (
    <div className={s.board} aria-hidden={!onPlace}>
      {(flipped ? flippedSquares : SQUARES).map((square, i) => {
        const piece = draft.squares[square];
        const icon = piece && <Piece code={piece} />;
        const color = (i + Math.floor(i / 8)) % 2 ? s.darkSquare : s.lightSquare;
        if (!onPlace) return <span key={square} className={color} data-mark={highlight?.includes(square)}>{icon}</span>;
        return (
          <button key={square} className={color} onClick={() => onPlace(square)}
            data-square={square} data-drag-piece={draggable ? piece : undefined}
            aria-label={square} aria-pressed={selected === square}>
            {icon}
            {i % 8 === 0 && <i>{square[1]}</i>}
            {i >= 56 && <b>{square[0]}</b>}
          </button>
        );
      })}
    </div>
  );
}

export function Comparisons({ section, ideas, children }: {
  section: 1 | 2 | 3;
  ideas: readonly (readonly [string, string])[];
  children: (index: number) => ReactNode;
}) {
  const [active, setActive] = useState(0);
  return (
    <div className={section === 2 ? s.desktop : undefined}>
      <div className={s.switches} role="group" aria-label={["Mobile layouts", "Desktop layouts", "Experiments"][section - 1]}>
        {ideas.map(([name], index) => (
          <button key={name} aria-pressed={active === index} onClick={() => setActive(index)}>
            {name}
          </button>
        ))}
      </div>
      <div className={s.grid}>
        {ideas.map(([name, detail], index) => (
          <article key={name} aria-label={name} className={s.example} data-active={index === active}>
            <header className={s.caption}>
              <strong>{section}{"ABC"[index]}</strong>
              <div><h3>{name}</h3><p>{detail}</p></div>
            </header>
            {(section !== 2 || active === index) && children(index)}
          </article>
        ))}
      </div>
    </div>
  );
}
