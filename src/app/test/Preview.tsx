import { useState, type ReactNode } from "react";
import { Chess, SQUARES, type Square } from "chess.js";
import { defaultPieces } from "react-chessboard";
import { useTheme } from "../useTheme";
import type { BoardDraft } from "../components/chess/analysisPosition";
import s from "./page.module.css";

const opening = ["e4", "e5", "Nf3", "Nc6"];
const game = new Chess();
opening.forEach(move => game.move(move));
export const sampleFen = game.fen();

function Piece({ code }: { code: string }) {
  const key = (code === code.toUpperCase() ? "w" : "b") + code.toUpperCase();
  const Icon = defaultPieces[key];
  return <Icon />;
}

export function Board({ draft, selected, onPlace, highlight }: {
  draft: BoardDraft;
  selected?: Square | null;
  onPlace?: (square: Square) => void;
  highlight?: Square[];
}) {
  const { boardState } = useTheme();
  return (
    <div className={s.board} data-board-state={boardState} aria-hidden={!onPlace}>
      {SQUARES.map((square, i) => {
        const piece = draft.squares[square];
        const icon = piece && <Piece code={piece} />;
        const color = (i + Math.floor(i / 8)) % 2 ? s.darkSquare : s.lightSquare;
        if (!onPlace) return <span key={square} className={color} data-mark={highlight?.includes(square)}>{icon}</span>;
        return (
          <button key={square} className={color} onClick={() => onPlace(square)}
            data-square={square}
            aria-label={square} data-mark={highlight?.includes(square)} aria-pressed={selected === square}>
            {icon}
            {i % 8 === 0 && <i>{square[1]}</i>}
            {i >= 56 && <b>{square[0]}</b>}
          </button>
        );
      })}
    </div>
  );
}

export function Comparisons({ section, ideas, children, active, select }: {
  section: 1 | 2 | 4;
  active?: number;
  select?: (index: number) => void;
  ideas: readonly (readonly [string, string])[];
  children: (index: number) => ReactNode;
}) {
  const [local, setActive] = useState(0);
  const current = active ?? local;
  return (
    <div>
      <div className={s.switches} role="group" aria-label={section === 4 ? "Piece finish" : section === 1 ? "Experiments" : "Explorer layouts"}>
        {ideas.map(([name], index) => (
          <button key={name} aria-pressed={current === index} onClick={() => (select ?? setActive)(index)}>
            {name}
          </button>
        ))}
      </div>
      <div className={s.grid}>
        {ideas.map(([name, detail], index) => (
          <article key={name} aria-label={name} className={s.example} data-active={index === current}>
            <header className={s.caption}>
              <strong>{section}{String.fromCharCode(65 + index)}</strong>
              <div><h3>{name}</h3><p>{detail}</p></div>
            </header>
            {children(index)}
          </article>
        ))}
      </div>
    </div>
  );
}
