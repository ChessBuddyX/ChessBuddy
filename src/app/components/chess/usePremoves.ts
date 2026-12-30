import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import type { Color, Square } from "chess.js";
import { fenStringToPositionObject } from "react-chessboard";
import { premoveTargets, previewPremoves, validatePremove, type Premove } from "@/lib/premoves";

type Queue = { before: string; side: Color; moves: Premove[] };

export function usePremoves(
  position: string,
  side: Color | undefined,
  delay: number,
  play?: (from: string, to: string, promotion?: "q") => boolean,
) {
  const [queue, setQueue] = useState<Queue | null>(null);
  const waiting = !!side && position.split(" ")[1] !== side;
  const after = useMemo(() => {
    if (!queue || side !== queue.side || waiting) return null;
    return validatePremove(queue.before, position, side, queue.moves[0]);
  }, [position, queue, side, waiting]);

  // Changing sides, disabling play or navigating away from the queued
  // position invalidates the whole line, including any scheduled move.
  if (queue && (side !== queue.side || (waiting ? position !== queue.before : !after))) {
    setQueue(null);
  }

  const cancel = useCallback(() => setQueue(null), []);
  const execute = useEffectEvent((scheduled: Queue) => {
    if (scheduled !== queue || !after) return;
    const [move, ...rest] = scheduled.moves;
    const accepted = play?.(move.from, move.to, move.promotion);
    setQueue(accepted && rest.length ? { ...scheduled, before: after, moves: rest } : null);
  });

  useEffect(() => {
    if (!queue || !after) return;
    const timer = window.setTimeout(() => execute(queue), delay);
    return () => window.clearTimeout(timer);
  }, [queue, after, delay]);

  useEffect(() => {
    if (!queue) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") cancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [queue, cancel]);

  const pieces = useMemo(() => {
    if (!waiting && !queue) return null;
    const actual = fenStringToPositionObject(position, 8, 8);
    return queue ? previewPremoves(actual, queue.moves, position.split(" ")[3]) : actual;
  }, [position, queue, waiting]);

  const enqueue = useCallback((from: Square, to: Square) => {
    const piece = pieces?.[from]?.pieceType;
    if (!waiting || !side || !piece || piece[0] !== side) return false;
    if (!premoveTargets(position, pieces, from).some(move => move.to === to)) return false;
    const promotion = piece[1] === "P" && (to[1] === "1" || to[1] === "8") ? "q" : undefined;
    const move: Premove = { from, to, piece, promotion };
    setQueue({ before: position, side, moves: [...(queue?.moves ?? []), move] });
    return true;
  }, [pieces, position, queue, side, waiting]);

  return { waiting, executing: !!after, moves: queue?.moves, pieces, enqueue, cancel };
}
