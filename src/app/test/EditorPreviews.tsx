import { useState } from "react";
import DragStage from "../components/chess/DragStage";
import { SQUARES, type Square } from "chess.js";
import {
  ArrowUpDown, Check, ChevronDown, Clipboard, Eraser, MousePointer2,
  RotateCcw, SlidersHorizontal, Trash2, X,
} from "lucide-react";
import {
  draftFen, possibleRights, readDraft, validatePosition,
} from "../components/chess/analysisPosition";
import { Board, Comparisons, Piece, sampleFen } from "./Preview";
import s from "./page.module.css";

const ideas = [
  ["Twin trays", "Pieces above and below the board."],
  ["Side rails", "Vertical trays with room for tools."],
  ["Single tray", "Switch colours in one compact tray."],
] as const;
const pieces = { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight", P: "pawn" };
type Color = "w" | "b";
type Panel = "clear" | "settings" | "fen" | null;

export function useDraft() {
  const [draft, setDraft] = useState(() => readDraft(sampleFen));
  const [tool, setTool] = useState("move");
  const [selected, select] = useState<Square | null>(null);
  const [flipped, flip] = useState(false);
  const [color, setColor] = useState<Color>("w");

  function choose(next: string) {
    select(null);
    setTool(next);
  }

  function placePiece(square: Square, code?: string, from?: Square) {
    const squares = { ...draft.squares };
    if (from) delete squares[from];
    if (code) {
      if (code.toUpperCase() === "K") {
        const previous = SQUARES.find(key => squares[key] === code);
        if (previous) delete squares[previous];
      }
      squares[square] = code;
    } else delete squares[square];
    select(null);
    setDraft({ ...draft, squares });
  }

  function place(square: Square) {
    if (tool === "delete") placePiece(square);
    else if (tool !== "move") placePiece(square, tool);
    else if (selected) placePiece(square, draft.squares[selected], selected);
    else if (draft.squares[square]) select(square);
  }

  function clear(side: "White" | "Black" | "All") {
    const squares = { ...draft.squares };
    for (const square of SQUARES) {
      const piece = squares[square];
      if (piece && (side === "All" || (side === "White") === (piece === piece.toUpperCase()))) {
        delete squares[square];
      }
    }
    setDraft({ ...draft, squares });
    choose("move");
  }

  function reset() {
    setDraft(readDraft(sampleFen));
    choose("move");
    flip(false);
    setColor("w");
  }
  return { draft, setDraft, tool, selected, flipped, flip, color, setColor, choose, place, placePiece, clear, reset };
}

export type EditorModel = ReturnType<typeof useDraft>;

function Editor({ model, layout, desktop }: { model: EditorModel; layout: number; desktop: boolean }) {
  const { draft, setDraft, tool, selected, flipped, flip, color, setColor, choose, place, clear, reset } = model;
  const [panel, setPanel] = useState<Panel>(null);
  const [copied, setCopied] = useState("");
  const fen = draftFen(draft, sampleFen);
  const toggle = (value: Panel) => setPanel(value === panel ? null : value);
  const top = flipped ? "w" : "b";
  const bottom = flipped ? "b" : "w";
  const available = possibleRights(draft.squares);
  async function copyPosition() {
    try {
      validatePosition(fen);
      await navigator.clipboard.writeText(fen);
      setCopied("Copied");
    } catch (error) {
      setCopied(error instanceof Error ? error.message : "Select the FEN to copy it.");
    }
  }

  function tray(side: Color) {
    const name = side === "w" ? "White" : "Black";
    return (
      <div className={s.tray} data-side={side} role="group" aria-label={name + " pieces"}>
        {Object.entries(pieces).map(([type, piece]) => {
          const code = side === "w" ? type : type.toLowerCase();
          const label = `Place ${name} ${piece}`;
          return (
            <button key={code} aria-label={label} title={label} aria-pressed={tool === code} data-drag-piece={code}
              onClick={() => { setColor(side); choose(tool === code ? "move" : code); }}>
              <Piece code={code} />
            </button>
          );
        })}
      </div>
    );
  }
  const rights = (
    <div className={s.rights}>
      {[..."KQkq"].map(right => (
        <label key={right}>
          <input type="checkbox" disabled={!available.includes(right)}
            checked={available.includes(right) && draft.rights.includes(right)}
            onChange={event => setDraft({ ...draft, rights: event.target.checked ?
              draft.rights + right : draft.rights.replace(right, "") })} />
          {right === right.toUpperCase() ? "White" : "Black"} {right.toUpperCase() === "K" ? "O-O" : "O-O-O"}
        </label>
      ))}
    </div>
  );
  const tools = (
    <div className={s.tools}>
      <button aria-pressed={tool === "move"} onClick={() => choose("move")}><MousePointer2 /> Move</button>
      <button aria-pressed={tool === "delete"} onClick={() => choose("delete")}><Eraser /> Delete</button>
      {!desktop && (layout === 1 ? (
        <button aria-expanded={panel === "settings"} onClick={() => toggle("settings")}><SlidersHorizontal /> Castling</button>
      ) : (
        <button aria-expanded={panel === "clear"} onClick={() => toggle("clear")}><Trash2 /> Clear <ChevronDown /></button>
      ))}
    </div>
  );
  const controls = (
    <div className={s.utilities}>
      <button className={s.icon} aria-label="Flip board" title="Flip board" onClick={() => flip(!flipped)}><ArrowUpDown /></button>
      <button className={s.icon} aria-label="Restore sample" title="Restore sample" onClick={() => { reset(); setPanel(null); }}><RotateCcw /></button>
    </div>
  );
  return (
    <div className={s.editor} data-layout={layout}>
      <div className={s.topBar}>
        <div className={s.turn} role="group" aria-label="Side to move">
          {(["w", "b"] as const).map(side => (
            <button key={side} aria-pressed={draft.turn === side} onClick={() => setDraft({ ...draft, turn: side })}>
              <i data-side={side} />{side === "w" ? "White" : "Black"}
            </button>
          ))}
        </div>
        {controls}
      </div>
      {!desktop && layout === 1 && tools}
      <DragStage className={s.stage} drop={(to, code, from) => {
        model.placePiece(to, code, from);
        choose("move");
      }}>
        {layout !== 2 && tray(top)}
        <div className={s.rim}>
          <Board draft={draft} flipped={flipped} selected={selected} onPlace={place} draggable={tool !== "delete"} />
        </div>
        {layout !== 2 ? tray(bottom) : (
          <div className={s.dock}>
            <div role="group" aria-label="Tray colour" className={s.colours}>
              {(["w", "b"] as const).map(side => (
                <button key={side} aria-label={side === "w" ? "White tray" : "Black tray"}
                  onClick={() => { choose("move"); setColor(side); }} aria-pressed={color === side}>
                  <i data-side={side} />
                </button>
              ))}
            </div>
            {tray(color)}
          </div>
        )}
      </DragStage>
      {(desktop || layout !== 1) && tools}
      {desktop || layout === 1 ? (
        <>
          <div className={s.quickClear}>
            {(["White", "Black", "All"] as const).map(side => (
              <button key={side} onClick={() => clear(side)}>Clear {side.toLowerCase()}</button>
            ))}
          </div>
          {desktop && <fieldset className={s.castling}>
            <legend>Castling rights</legend>
            {rights}
          </fieldset>}
          <div className={s.readout}>
            <div><strong>Position FEN</strong>
              <button aria-label="Copy FEN" onClick={copyPosition}>
                {copied === "Copied" ? <Check /> : <Clipboard />} Copy
              </button>
            </div>
            <code>{fen}</code>
            <small role="status">{copied}</small>
          </div>
        </>
      ) : (
        <div className={s.bottomBar}>
          <button onClick={() => toggle("settings")} aria-expanded={panel === "settings"}>
            <SlidersHorizontal /> Castling
          </button>
          <button onClick={() => { setCopied(""); toggle("fen"); }} aria-expanded={panel === "fen"}>
            Position FEN <ChevronDown />
          </button>
        </div>
      )}
      {panel && (
        <div className={s.drawer}>
          <div>
            <strong>{panel === "clear" ? "Clear pieces" : panel === "settings" ? "Castling rights" : "Position FEN"}</strong>
            <button className={s.icon} aria-label="Close options" onClick={() => setPanel(null)}><X /></button>
          </div>
          {panel === "clear" && <div className={s.clearOptions}>
            {(["White", "Black", "All"] as const).map(side => (
              <button key={side} onClick={() => { clear(side); setPanel(null); }}>{side}</button>
            ))}
          </div>}
          {panel === "settings" && rights}
          {panel === "fen" && <>
            <code>{fen}</code>
            <button className={s.copy} onClick={copyPosition}>
              {copied === "Copied" ? <Check /> : <Clipboard />} Copy FEN
            </button>
            <small role="status">{copied}</small>
          </>}
        </div>
      )}
    </div>
  );
}

export default function EditorPreviews({ model, desktop = false }: { model: EditorModel; desktop?: boolean }) {
  return (
    <Comparisons section={desktop ? 2 : 1} ideas={ideas}>
      {layout => <Editor model={model} layout={layout} desktop={desktop} />}
    </Comparisons>
  );
}
