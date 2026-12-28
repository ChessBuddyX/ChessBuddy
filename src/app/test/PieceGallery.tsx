import { useRef, useState } from "react";
import { SQUARES } from "chess.js";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { readDraft } from "../components/chess/analysisPosition";
import { sampleFen } from "./Preview";
import { kinds, Piece, sets } from "../components/chess/PieceArt";
import s from "./Gallery.module.css";

const board = readDraft(sampleFen);
// Keep the original design references after retiring 3J and 3O.
const label = (index: number) => "3" + "ABCDEFGHIKLMNP"[index];

export default function PieceGallery() {
  const [active, choose] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const name = sets[active].name;

  function step(direction: number) {
    const next = (active + direction + sets.length) % sets.length;
    choose(next);
    const container = list.current;
    const item = container?.children[next];
    if (container && item instanceof HTMLElement && container.scrollHeight > container.clientHeight) {
      container.scrollTop = item.offsetTop - (container.clientHeight - item.offsetHeight) / 2;
    }
  }

  return <div className={s.pieces}>
    <div ref={list} className={s.sets} role="group" aria-label="Piece sets">
      {sets.map(({ name, detail }, index) => (
        <button key={name} aria-pressed={index === active} onClick={() => choose(index)}>
          <strong><b>{label(index)}</b> {name}<small>{detail}</small></strong>
          {[true, false].map(white => <span key={String(white)}>
            {kinds.map(kind => <Piece key={kind} set={sets[index]} code={white ? kind : kind.toLowerCase()} />)}
          </span>)}
        </button>
      ))}
    </div>
    <div className={s.boardPanel}>
      <div className={s.pager}>
        <button aria-label="Previous piece set" onClick={() => step(-1)}><ChevronLeft /></button>
        <h3 aria-live="polite">{label(active)} · {name}<small>1. e4 e5 2. Nf3 Nc6</small></h3>
        <button aria-label="Next piece set" onClick={() => step(1)}><ChevronRight /></button>
      </div>
      <div className={s.board} role="img" aria-label={name + " chessboard after Nc6"}>
        {SQUARES.map((square, i) => {
          const piece = board.squares[square];
          return <span key={square} data-dark={(i + Math.floor(i / 8)) % 2 === 1}>
            {piece && <Piece set={sets[active]} code={piece} />}
          </span>;
        })}
      </div>
    </div>
  </div>;
}
