import { useLayoutEffect, useState, type ReactNode } from "react";
import { Check, ChessKnight, Plus, X } from "lucide-react";
import { validatePosition } from "./chess/analysisPosition";
import styles from "./ToTChat.module.css";

// A review can have a second board inside a dialog. Never take the board
// behind it, a hidden responsive copy, or a diagram from the course list.
function currentBoard(modal: HTMLDialogElement | null) {
  const boards = (modal ?? document).querySelectorAll<HTMLElement>("[data-buddy-fen]");
  let area = 0;
  let fen: string | undefined;
  for (const board of boards) {
    if (board.closest("dialog:not([open]), [aria-hidden=true]") || board.checkVisibility?.({ visibilityProperty: true }) === false) continue;
    const rect = board.getBoundingClientRect();
    const width = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(0, rect.left));
    const height = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(0, rect.top));
    if (width * height > area) {
      area = width * height;
      fen = board.dataset.buddyFen;
    }
  }
  return fen;
}

export function positionLabel(fen: string) {
  const [, side, , , , move] = fen.split(" ");
  return "Move " + move + " · " + (side === "w" ? "White" : "Black") + " to move";
}

export default function ChatPosition({ modal, open, fen, onChange, onSend, busy, children }: {
  modal: HTMLDialogElement | null; open: boolean; fen?: string; busy: boolean; children: ReactNode;
  onChange: (value?: string) => void; onSend: (value?: string) => void;
}) {
  const [available, setAvailable] = useState(false);
  const [manual, setManual] = useState<string>();
  const [error, setError] = useState("");
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => setAvailable(!!currentBoard(modal));
    update();
    const observer = new MutationObserver(records => {
      if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
        node instanceof Element && (node.matches("[data-buddy-fen]") || node.querySelector("[data-buddy-fen]"))))) update();
    });
    observer.observe(modal ?? document.body, { childList: true, subtree: true });
    window.addEventListener("resize", update);
    document.addEventListener("scroll", update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", update, true);
    };
  }, [modal, open]);

  function attach(value?: string, send = false) {
    if (!value) return setError("Open a board or enter a FEN.");
    try {
      const valid = validatePosition(value);
      if (send) onSend(valid);
      else onChange(valid);
      setManual(undefined);
      setError("");
    } catch {
      setError("Check the position and side to move.");
    }
  }

  return <form onSubmit={e => {
    e.preventDefault();
    if (manual !== undefined) attach(manual, true);
    else onSend(fen);
  }}>
    <div className={styles.position}>
      {fen ? <div className={styles.attached} role="status">
        <ChessKnight size={16}/> {positionLabel(fen)}
        <button type="button" aria-label="Remove position" disabled={busy} onClick={() => onChange()}><X size={15}/></button>
      </div> : manual !== undefined ? <div>
        <input aria-label="Position FEN" placeholder="Enter a FEN" autoFocus maxLength={128} value={manual}
          readOnly={busy} onKeyDown={e => {
            if (e.key === "Enter") { e.preventDefault(); attach(manual); }
          }}
          onChange={e => { setManual(e.target.value); setError(""); }}/>
        <button type="button" aria-label="Attach FEN" disabled={busy || !manual.trim()} onClick={() => attach(manual)}><Check size={17}/></button>
        <button type="button" aria-label="Cancel FEN" onClick={() => { setManual(undefined); setError(""); }}><X size={16}/></button>
      </div> : <div>
        {available && <button type="button" disabled={busy} title="Attach the current board to your question"
          onClick={() => attach(currentBoard(modal))}><ChessKnight size={15}/> Attach current board</button>}
        <button type="button" disabled={busy} onClick={() => { setManual(""); setError(""); }}><Plus size={14}/> Add FEN</button>
      </div>}
      {error && <p role="alert">{error}</p>}
    </div>
    {children}
  </form>;
}
