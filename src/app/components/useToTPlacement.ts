"use client";

import { playerStorage } from "@/app/playerStorage";
import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";

type Point = { x: number; y: number };
type Drag = {
  id: number;
  start: Point;
  origin: Point;
  moved: boolean;
};

const margin = 12;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

// Fractions of the available travel keep both the launcher and the larger
// popover inside the viewport as the window changes size.
function placement(button: HTMLButtonElement, left: number, top: number): Point {
  const { clientWidth, clientHeight } = document.documentElement;
  return {
    x: clamp((left - margin) / Math.max(1, clientWidth - button.offsetWidth - 2 * margin)),
    y: clamp((top - margin) / Math.max(1, clientHeight - button.offsetHeight - 2 * margin)),
  };
}

function readPosition(key: string): Point | null {
  try {
    const point = JSON.parse(playerStorage.getItem(key) ?? "null");
    if (Number.isFinite(point?.x) && Number.isFinite(point?.y)) {
      return { x: clamp(point.x), y: clamp(point.y) };
    }
  } catch {
    // Storage may be disabled or contain invalid data.
  }
  return null;
}

export function useToTPlacement() {
  const [point, setPoint] = useState<Point | null>(null);
  const storageKey = useRef("");
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  useLayoutEffect(() => {
    const desktop = window.matchMedia("(min-width: 40rem)");
    function restore() {
      drag.current = null;
      storageKey.current = desktop.matches ? "tot-position-desktop" : "tot-position-mobile";
      setPoint(readPosition(storageKey.current));
    }
    restore();
    desktop.addEventListener("change", restore);
    return () => desktop.removeEventListener("change", restore);
  }, []);

  function save(next: Point | null) {
    setPoint(next);
    try {
      if (next) playerStorage.setItem(storageKey.current, JSON.stringify(next));
      else playerStorage.removeItem(storageKey.current);
    } catch {
      // Still allow dragging for the current session.
    }
  }

  function move(event: PointerEvent<HTMLButtonElement>, finish: boolean) {
    const active = drag.current;
    if (!active || event.pointerId !== active.id) return;
    if (finish) drag.current = null;
    const dx = event.clientX - active.start.x;
    const dy = event.clientY - active.start.y;
    if (!active.moved && Math.hypot(dx, dy) < 5) return;
    active.moved = true;
    suppressClick.current = true;
    const next = placement(event.currentTarget, active.origin.x + dx, active.origin.y + dy);
    if (finish) save(next);
    else setPoint(next);
  }

  const style = point ? {
    "--tot-x": point.x,
    "--tot-y": point.y,
    "--tot-margin": margin + "px",
  } as CSSProperties : undefined;

  const launcher = {
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick.current = false;
      const button = event.currentTarget;
      button.setPointerCapture(event.pointerId);
      const { left, top } = button.getBoundingClientRect();
      drag.current = {
        id: event.pointerId,
        start: { x: event.clientX, y: event.clientY },
        origin: { x: left, y: top },
        moved: false,
      };
    },
    onPointerMove: event => move(event, false),
    onPointerUp: event => move(event, true),
    onLostPointerCapture(event) {
      if (drag.current?.id !== event.pointerId) return;
      drag.current = null;
      setPoint(readPosition(storageKey.current));
    },
    onClick(event) {
      if (suppressClick.current && event.detail > 0) event.preventDefault();
      suppressClick.current = false;
    },
    onKeyDown(event) {
      const { left, top } = event.currentTarget.getBoundingClientRect();
      const step = event.shiftKey ? 48 : 12;
      switch (event.key) {
        case "ArrowLeft": save(placement(event.currentTarget, left - step, top)); break;
        case "ArrowRight": save(placement(event.currentTarget, left + step, top)); break;
        case "ArrowUp": save(placement(event.currentTarget, left, top - step)); break;
        case "ArrowDown": save(placement(event.currentTarget, left, top + step)); break;
        case "Home": save(null); break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
    },
  } satisfies React.ButtonHTMLAttributes<HTMLButtonElement>;

  return { launcher, style };
}
