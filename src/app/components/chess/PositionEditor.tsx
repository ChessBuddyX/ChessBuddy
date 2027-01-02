"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { SQUARES, type Square } from "chess.js";
import { defaultPieces } from "react-chessboard";
import { useAdaptivePieces } from "../chess/AdaptivePieces";
import { piecesFor } from "./ChapterPieces";
import DragStage from "./DragStage";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { ArrowUpDown, Clipboard, ChevronDown, Trash2, SlidersHorizontal, Eraser, Import, MousePointer2, PencilRuler, RotateCcw, X } from "lucide-react";
import { parse } from "@echecs/pgn";
import { buildVariationTreeFromPgn } from "@/backend/lib/games/pgn/buildVariationTreeFromPgn";
import { createInitialState, type SavedGameData } from "@/app/hooks/chess/useChessGame";
import { useTheme } from "../../useTheme";
import { draftFen, possibleRights, readDraft, validatePosition } from "./analysisPosition";
import styles from "./PositionEditor.module.css";

type Props = {
  fen: string;
  orientation: "white" | "black";
  colors: readonly string[];
  hasMoves: boolean;
  showImportLabel?: boolean;
  load: (game: SavedGameData, names?: { white: string; black: string }) => void;
};

const pieces: Record<string, string> = {
  K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight", P: "pawn",
};
const side = (piece: string) => piece === piece.toUpperCase() ? "white" : "black";
const label = (piece: string) => side(piece) + " " + pieces[piece.toUpperCase()];

function Piece({ symbol, colors, orientation }: { orientation: Props["orientation"]; symbol: string; colors: readonly string[] }) {
  const { pieceTheme } = useTheme();
  const army = useAdaptivePieces(pieceTheme ? piecesFor(pieceTheme, orientation) : defaultPieces, colors);
  const Icon = army[side(symbol)[0] + symbol.toUpperCase()];
  return <Icon />;
}

export default function PositionEditor(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"edit" | "import" | null>(null);
  function open(next: "edit" | "import") {
    setMode(next);
    dialog.current?.showModal();
  }
  return (
    <>
      <button type="button" aria-label="Edit board" title="Edit board" className="cb-tool"
        onClick={() => open("edit")}><PencilRuler size={17} /></button>
      <button type="button" aria-label="Import FEN or PGN" title="Import FEN or PGN"
        className={props.showImportLabel ? undefined : styles.importButton} onClick={() => open("import")}>
        <Import size={17} />
        {props.showImportLabel && "Import FEN / PGN"}
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="position-title"
        onClose={() => setMode(null)}>
        {mode && <Editor {...props} initialMode={mode} close={() => dialog.current?.close()} />}
      </dialog>
    </>
  );
}

function Editor({ fen, colors, orientation: initialOrientation, hasMoves, load, initialMode, close }: Props & {
  initialMode: "edit" | "import"; close: () => void;
}) {
  const { boardPalette: theme, boardSurface, matchBoard } = useTheme();
  const [mode, setMode] = useState(initialMode);
  const [draft, setDraft] = useState(() => readDraft(fen));
  const [tool, setTool] = useState("move");
  const [selected, select] = useState<Square | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const mobile = useMediaQuery("(width < 64rem)");
  const [orientation, orient] = useState(initialOrientation);
  const [panel, setPanel] = useState("");
  const [copied, setCopied] = useState("");
  const toggle = (key: string) => setPanel(panel === key ? "" : key);
  const currentFen = draftFen(draft, fen);
  const palette = matchBoard ? theme.board : colors;
  const content = useRef<HTMLDivElement>(null);

  // Measure the unscaled layout so opening a panel or showing a warning can
  // shrink the editor without changing its line wrapping.
  useLayoutEffect(() => {
    const element = content.current;
    if (!element) return;
    const dialog = element.closest("dialog")!;
    const fit = () => {
      const available = Math.min(window.innerHeight, window.visualViewport?.height ?? Infinity);
      dialog.style.zoom = String(Math.min(1, (available - 16) / (element.offsetHeight + 24)));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    window.visualViewport?.addEventListener("resize", fit);
    window.addEventListener("resize", fit);
    fit();
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener("resize", fit);
      window.removeEventListener("resize", fit);
      dialog.style.zoom = "";
    };
  }, []);

  function choose(next: string) {
    select(null);
    setTool(next);
  }

  function place(to: Square, piece?: string, from?: Square) {
    const squares = { ...draft.squares };
    if (from) delete squares[from];
    if (piece) {
      if (piece.toUpperCase() === "K") {
        const previous = SQUARES.find(square => squares[square] === piece);
        if (previous) delete squares[previous];
      }
      squares[to] = piece;
    } else delete squares[to];
    select(null);
    setError("");
    setDraft({ ...draft, squares });
  }

  function clickSquare(square: Square) {
    if (tool === "delete") place(square);
    else if (tool !== "move") place(square, tool);
    else if (selected) place(square, draft.squares[selected], selected);
    else if (draft.squares[square]) select(square);
  }

  function clear(color: string) {
    const squares = { ...draft.squares };
    for (const square of SQUARES) {
      const piece = squares[square];
      if (piece && (color === "all" || side(piece) === color)) delete squares[square];
    }
    setDraft({ ...draft, squares });
    choose("move");
    setError("");
  }

  function tray(color: "white" | "black") {
    return (
      <div className={styles.tray} role="group" aria-label={color + " pieces"}>
        {Object.keys(pieces).map(key => {
          const piece = color === "white" ? key : key.toLowerCase();
          return (
            <button key={piece} type="button" data-drag-piece={piece} aria-label={"Place " + label(piece)}
              title={"Place " + label(piece)} aria-pressed={tool === piece}
              onClick={() => choose(tool === piece ? "move" : piece)}>
              <Piece orientation={orientation} symbol={piece} colors={palette} />
            </button>
          );
        })}
      </div>
    );
  }

  function apply() {
    try {
      const source = text.trim();
      if (mode === "edit" || /^[prnbqkPRNBQK1-8]+\//.test(source)) {
        const next = validatePosition(mode === "edit" ? currentFen : source);
        if (next !== fen || (mode === "import" && hasMoves)) load(createInitialState(next));
      } else {
        if (!source) throw new Error("Paste a FEN or a PGN game first.");
        const errors: number[] = [];
        const games = parse(/(?:1-0|0-1|1\/2-1\/2|\*)$/.test(source) ? source : source + "\n*", {
          onError: issue => errors.push(issue.line),
        });
        if (errors.length) throw new Error(`Check the PGN notation near line ${errors[0]}.`);
        if (games.length !== 1) throw new Error("Import one PGN game at a time.");
        const pgn = games[0];
        if (pgn.meta.FEN) pgn.meta.FEN = validatePosition(pgn.meta.FEN);
        if (!pgn.moves.length && !pgn.meta.FEN) throw new Error("This PGN has no moves or starting position.");
        const game = buildVariationTreeFromPgn(pgn);
        const name = (value?: string) => value && value !== "?" ? value.slice(0, 50) : "";
        load(game, { white: name(game.metadata?.white), black: name(game.metadata?.black) });
      }
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the position.");
    }
  }

  return (
    <div ref={content}>
      <header>
        <h2 id="position-title">Position editor</h2>
        <button type="button" aria-label="Close editor" onClick={close}><X size={18} /></button>
      </header>
      <div className={styles.tabs}>
        {(["edit", "import"] as const).map(item => (
          <button key={item} type="button" aria-pressed={mode === item}
            onClick={() => { setMode(item); setError(""); }}>
            {item === "edit" ? "Edit board" : "Import FEN / PGN"}
          </button>
        ))}
      </div>
      {mode === "edit" ? (
        <div className={styles.layout}>
          <div className={styles.top}>
            <div className={styles.turn} role="group" aria-label="Side to move">
              {(["w", "b"] as const).map(turn => (
                <button type="button" key={turn} aria-pressed={draft.turn === turn}
                  onClick={() => { setDraft({ ...draft, turn }); setError(""); }}>
                  <i data-turn={turn} />{turn === "w" ? "White" : "Black"}
                </button>
              ))}
            </div>
            <button type="button" aria-label="Flip draft board" onClick={() => orient(orientation === "white" ? "black" : "white")}><ArrowUpDown size={16} /></button>
            <button type="button" title="Restore original position" aria-label="Restore original position"
              onClick={() => { setDraft(readDraft(fen)); choose("move"); orient(initialOrientation); setError(""); setPanel(""); }}><RotateCcw size={16} /></button>
          </div>
          <DragStage orientation={orientation} className={styles.position} drop={(to, piece, from) => {
            place(to, piece, from);
            choose("move");
          }}>
            {tray(orientation === "white" ? "black" : "white")}
            <div className={styles.board} style={boardSurface} data-buddy-fen={currentFen} aria-label="Position draft" role="group">
              {(orientation === "white" ? SQUARES : [...SQUARES].reverse()).map((square, index) => {
                const piece = draft.squares[square];
                const dark = (index + Math.floor(index / 8)) % 2;
                return (
                  <button key={square} type="button" aria-label={square + (piece ? " " + label(piece) : " empty")}
                    aria-pressed={selected === square} data-editor-square={square}
                    style={{ background: boardSurface ? "transparent" : palette[dark], color: palette[1 - dark] }}
                    onClick={() => clickSquare(square)}
                    data-square={square} data-drag-piece={tool !== "delete" ? piece : undefined}>
                    {piece && <Piece orientation={orientation} symbol={piece} colors={palette} />}
                    {index % 8 === 0 && <i>{square[1]}</i>}
                    {index >= 56 && <b>{square[0]}</b>}
                  </button>
                );
              })}
            </div>
            {tray(orientation)}
          </DragStage>
          <div className={styles.controls}>
            <div className={styles.row}>
              <button type="button" aria-pressed={tool === "move"} onClick={() => choose("move")}><MousePointer2 size={15} /> Move</button>
              <button type="button" aria-pressed={tool === "delete"} onClick={() => choose(tool === "delete" ? "move" : "delete")}><Eraser size={15} /> Delete</button>
              {mobile && <button aria-expanded={panel === "clear"} onClick={() => toggle("clear")}><Trash2 size={15} /> Clear <ChevronDown size={13} /></button>}
            </div>
            {(!mobile || panel === "clear") && <div className={styles.row}>
              {["white", "black", "all"].map(color => (
                <button key={color} type="button" onClick={() => { clear(color); setPanel(""); }}>Clear {color}</button>
              ))}
            </div>}
            {mobile && <div className={styles.options}>
              <button aria-expanded={panel === "rights"} onClick={() => toggle("rights")}><SlidersHorizontal size={15}/> Castling</button>
              <button aria-expanded={panel === "fen"} onClick={() => toggle("fen")}>Position FEN <ChevronDown size={14}/></button>
            </div>}
            {(!mobile || panel === "rights") && <fieldset>
              <legend>Castling rights</legend>
              <div className={styles.rights}>
                {[..."KQkq"].map(right => {
                  const allowed = possibleRights(draft.squares).includes(right);
                  return (
                    <label key={right}>
                      <input type="checkbox" disabled={!allowed} checked={allowed && draft.rights.includes(right)}
                        onChange={event => setDraft({ ...draft, rights: event.target.checked ?
                          draft.rights + right : draft.rights.replace(right, "") })} />
                      {side(right) === "white" ? "White" : "Black"} {right.toUpperCase() === "K" ? "O-O" : "O-O-O"}
                    </label>
                  );
                })}
              </div>
            </fieldset>}
            {(!mobile || panel === "fen") && <div>
              <div className={styles.options}>
                <label htmlFor="draft-fen">Position FEN</label>
                <button onClick={async () => {
                  try { await navigator.clipboard.writeText(currentFen); setCopied(currentFen); }
                  catch { setError("Select the FEN to copy it manually."); }
                }}><Clipboard size={15}/> {copied === currentFen ? "Copied" : "Copy"}</button>
              </div>
              <textarea id="draft-fen" readOnly value={currentFen} rows={3} onFocus={event => event.target.select()} />
            </div>}
          </div>
        </div>
      ) : (
        <div className={styles.controls}>
          <label>FEN or PGN
            <textarea rows={7} maxLength={1048576} value={text}
              placeholder="Paste a position or one game with variations here"
              onChange={event => { setText(event.target.value); setError(""); }} />
          </label>
          <input type="file" accept=".pgn,.fen,.txt" aria-label="Choose a FEN or PGN file"
            onChange={async event => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.size > 1048576) return setError("Choose a file up to 1 MB.");
              try { setText(await file.text()); setError(""); }
              catch { setError("Couldn’t read this file."); }
            }} />
        </div>
      )}
      <footer>
        {error ? <p role="alert">{error}</p> : hasMoves && (mode === "import" || currentFen !== fen) &&
          <p>Applying a new position or game replaces the current move history.</p>}
        <button type="button" onClick={close}>Cancel</button>
        <button type="button" onClick={apply}>{mode === "edit" ? "Apply position" : "Import"}</button>
      </footer>
    </div>
  );
}
