import { useState } from "react";
import { Chess, SQUARES } from "chess.js";
import { ArrowUpRight, ChevronLeft, ChevronRight, Pin, Undo2 } from "lucide-react";
import { draftFen, readDraft, type BoardDraft } from "../components/chess/analysisPosition";
import type { EditorModel } from "./EditorPreviews";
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

function attackedSquares(draft: BoardDraft, color: "w" | "b") {
  try {
    const game = new Chess(draftFen(draft, sampleFen));
    return SQUARES.filter(square => game.isAttacked(square, color));
  } catch {
    return null;
  }
}

export default function Experiments({ model }: { model: EditorModel }) {
  const { draft, flipped, choose, setDraft } = model;
  const [pinned, pin] = useState(draft);
  const [color, setColor] = useState<"w" | "b">("w");
  const [index, setIndex] = useState(0);
  const [title, fen] = positions[index];
  const changed = SQUARES.filter(square => pinned.squares[square] !== draft.squares[square]);
  const identical = draftFen(pinned, sampleFen) === draftFen(draft, sampleFen);
  const attacks = attackedSquares(draft, color);

  function load(position: BoardDraft) {
    choose("move");
    setDraft(position);
  }

  return (
    <Comparisons section={3} ideas={ideas}>
      {layout => (
        <div className={s.experiment}>
          {layout === 0 ? (
            <>
              <Board draft={pinned} flipped={flipped} highlight={changed} />
              <p role="status">{identical ? "Matches the editor" : changed.length ?
                `${changed.length} square${changed.length === 1 ? "" : "s"} changed` : "Turn or castling rights changed"}</p>
              <div>
                <button disabled={identical} onClick={() => pin(draft)}><Pin /> Pin current</button>
                <button disabled={identical} onClick={() => load(pinned)}><Undo2 /> Restore</button>
              </div>
            </>
          ) : layout === 1 ? (
            <>
              <Board draft={draft} flipped={flipped} highlight={attacks ?? []} />
              <p role="status">{attacks ? `${attacks.length} squares controlled` : "Complete a valid position to see attacks."}</p>
              <div>
                <button aria-pressed={color === "w"} onClick={() => setColor("w")}>White</button>
                <button aria-pressed={color === "b"} onClick={() => setColor("b")}>Black</button>
              </div>
            </>
          ) : (
            <>
              <Board draft={readDraft(fen)} flipped={flipped} />
              <p role="status">{title} · White to move</p>
              <div>
                <button aria-label="Previous endgame" onClick={() => setIndex((index + positions.length - 1) % positions.length)}><ChevronLeft /></button>
                <a href="#editors" onClick={() => load(readDraft(fen))}>Open in editor <ArrowUpRight /></a>
                <button aria-label="Next endgame" onClick={() => setIndex((index + 1) % positions.length)}><ChevronRight /></button>
              </div>
            </>
          )}
        </div>
      )}
    </Comparisons>
  );
}
