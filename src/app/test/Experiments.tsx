import { useState } from "react";
import { Chess, SQUARES, type Square } from "chess.js";
import { ArrowUpRight, ChevronLeft, ChevronRight, Pin, Undo2 } from "lucide-react";
import { readDraft } from "../components/chess/analysisPosition";
import { Board, Comparisons, sampleFen } from "./Preview";
import s from "./page.module.css";

const ideas = [
  ["Snapshot", "Pin a position and compare your edits."],
  ["Attack map", "See which squares each side controls."],
  ["Endgames", "Load a starting point for practice."],
] as const;

const positions = [
  ["Pawn race", "8/5k2/8/P7/7p/8/2K5/8 w - - 0 1"],
  ["Rook vs. king", "8/8/2k5/8/5K2/8/8/R7 w - - 0 1"],
  ["Opposition", "8/4k3/8/4K3/4P3/8/8/8 w - - 0 1"],
];

export default function Experiments() {
  const [position, setPosition] = useState(sampleFen);
  const draft = readDraft(position);
  const [active, select] = useState(0);
  const [from, pick] = useState<Square | null>(null);
  const [snapshot, pin] = useState(sampleFen);
  const pinned = readDraft(snapshot);
  const [color, setColor] = useState<"w" | "b">("w");
  const [index, setIndex] = useState(0);
  const [title, fen] = positions[index];
  const changed = SQUARES.filter(square => pinned.squares[square] !== draft.squares[square]);
  const identical = snapshot === position;
  const game = new Chess(position);
  const attacks = SQUARES.filter(square => game.isAttacked(square, color));

  function load(next: string) {
    pick(null);
    select(1);
    setPosition(next);
  }

  function play(square: Square) {
    if (from) {
      const move = game.moves({ square: from, verbose: true }).find(m => m.to === square && (!m.promotion || m.promotion === "q"));
      if (move) {
        game.move(move);
        load(game.fen());
        return;
      }
    }
    pick(square !== from && game.get(square)?.color === draft.turn ? square : null);
  }

  return (
    <Comparisons active={active} select={select} section={1} ideas={ideas}>
      {layout => (
        <div className={s.experiment}>
          {layout === 0 ? (
            <>
              <Board draft={pinned} highlight={changed} />
              <p role="status">{identical ? "Matches current position" : changed.length ?
                `${changed.length} square${changed.length === 1 ? "" : "s"} changed` : "Position details changed"}</p>
              <div>
                <button disabled={identical} onClick={() => pin(position)}><Pin /> Pin current</button>
                <button disabled={identical} onClick={() => load(snapshot)}><Undo2 /> Restore</button>
              </div>
            </>
          ) : layout === 1 ? (
            <>
              <Board draft={draft} selected={from} onPlace={play} highlight={attacks} />
              <p role="status">{`${attacks.length} controlled · ${draft.turn === "w" ? "White" : "Black"} to move`}</p>
              <div>
                <button aria-pressed={color === "w"} onClick={() => setColor("w")}>White</button>
                <button aria-pressed={color === "b"} onClick={() => setColor("b")}>Black</button>
              </div>
            </>
          ) : (
            <>
              <Board draft={readDraft(fen)} />
              <p role="status">{title} · White to move</p>
              <div>
                <button aria-label="Previous endgame" onClick={() => setIndex((index + positions.length - 1) % positions.length)}><ChevronLeft /></button>
                <button onClick={() => load(fen)}>Load position <ArrowUpRight /></button>
                <button aria-label="Next endgame" onClick={() => setIndex((index + 1) % positions.length)}><ChevronRight /></button>
              </div>
            </>
          )}
        </div>
      )}
    </Comparisons>
  );
}
