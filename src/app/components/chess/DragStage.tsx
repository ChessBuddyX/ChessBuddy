import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Square } from "chess.js";
import { defaultPieces } from "react-chessboard";
import { useTheme } from "../../useTheme";
import { useAdaptivePieces } from "../chess/AdaptivePieces";
import { piecesFor } from "./ChapterPieces";
import s from "./DragStage.module.css";

type Drag = {
  id: number;
  code: string;
  from?: Square;
  x: number;
  y: number;
  active: boolean;
};

// Keep pointer updates local so the boards only change on a successful drop.
export default function DragStage({ children, drop, className, orientation }: {
  orientation: "white" | "black";
  className: string;
  children: ReactNode;
  drop: (to: Square, code: string, from?: Square) => void;
}) {
  const host = useRef<HTMLElement | null>(null);
  const pending = useRef<Drag | null>(null);
  const skipClick = useRef(false);
  const [ghost, setGhost] = useState<{ host: HTMLElement; code: string; x: number; y: number; target?: DOMRect } | null>(null);

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    skipClick.current = false;
    const source = (event.target as Element).closest<HTMLButtonElement>("[data-drag-piece]");
    if (!source?.dataset.dragPiece) return;
    host.current = source.closest("dialog") ?? document.body;
    source.setPointerCapture(event.pointerId);
    pending.current = {
      id: event.pointerId, code: source.dataset.dragPiece, from: source.dataset.square as Square | undefined,
      x: event.clientX, y: event.clientY, active: false,
    };
  }

  function destination(event: PointerEvent<HTMLDivElement>) {
    const button = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-square]");
    return button && event.currentTarget.contains(button) ? button : undefined;
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = pending.current;
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    drag.active = true;
    setGhost({ host: host.current ?? document.body, code: drag.code, x: event.clientX, y: event.clientY, target: destination(event)?.getBoundingClientRect() });
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const drag = pending.current;
    if (!drag || event.pointerId !== drag.id) return;
    pending.current = null;
    setGhost(null);
    if (!drag.active) return;
    skipClick.current = true;
    if (event.type !== "pointerup") return;
    const to = destination(event)?.dataset.square as Square | undefined;
    if (to && to !== drag.from) drop(to, drag.code, drag.from);
  }

  const { pieceTheme, boardState } = useTheme();
  const army = useAdaptivePieces(pieceTheme ? piecesFor(pieceTheme, orientation) : defaultPieces);
  const Icon = ghost && army[(ghost.code === ghost.code.toUpperCase() ? "w" : "b") + ghost.code.toUpperCase()];
  return (
    <div className={className} data-board-state={boardState} onPointerDown={start} onPointerMove={move} onPointerUp={finish}
      onPointerCancel={finish} onLostPointerCapture={finish}
      onClickCapture={event => {
        if (skipClick.current && event.detail > 0) event.stopPropagation();
        skipClick.current = false;
      }}>
      {children}
      {ghost && Icon && createPortal(
        <div aria-hidden className={s.dragLayer} style={{ zoom: 1 / (Number(ghost.host.style.zoom) || 1) }}>
          {ghost.target && <span style={{
            left: ghost.target.left, top: ghost.target.top,
            width: ghost.target.width, height: ghost.target.height,
          }} />}
          <div style={{ left: ghost.x, top: ghost.y }}><Icon /></div>
        </div>, ghost.host)}
    </div>
  );
}
