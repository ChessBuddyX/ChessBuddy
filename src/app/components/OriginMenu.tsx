"use client";

import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, LockKeyhole } from "lucide-react";

export default function OriginMenu<T extends string | number>({
  label, value, options, format = String, renderOption, onSelect, isLocked, group, disabled,
  maxHeight = 234, className = "min-w-0 max-w-full",
}: {
  label: string;
  value: T;
  options: readonly T[];
  format?: (option: T) => string;
  renderOption?: (option: T) => ReactNode;
  group?: (option: T) => string;
  disabled?: boolean;
  onSelect: (option: T) => void;
  isLocked?: (option: T) => boolean;
  maxHeight?: number;
  className?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [keepRows, setKeepRows] = useState(false);

  function show() {
    if (renderOption) setKeepRows(true);
    setOpen(true);
  }

  // Keep rich rows through the exit transition, then release any animated artwork.
  useEffect(() => {
    if (open || !keepRows) return;
    let cancelled = false;
    const transitions = panel.current?.getAnimations?.() ?? [];
    void Promise.allSettled(transitions.map(item => item.finished)).then(() => {
      if (!cancelled) setKeepRows(false);
    });
    return () => { cancelled = true; };
  }, [open, keepRows]);

  function dismiss() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (!open || disabled) return;
    const menu = panel.current!;
    const button = trigger.current!;
    // The top layer keeps the menu clear of clipping panels and modal dialogs.
    menu.showPopover?.();
    function position() {
      const bounds = button.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return close();
      const width = Math.min(Math.max(bounds.width, 148), document.documentElement.clientWidth - 16);
      const left = Math.max(8, Math.min(bounds.left, document.documentElement.clientWidth - width - 8));
      menu.style.width = width + "px";
      menu.style.left = left + "px";
      const below = window.innerHeight - bounds.bottom - 16;
      const above = bounds.top - 16;
      const up = below < Math.min(maxHeight, menu.scrollHeight + 2) && above > below;
      menu.style.maxHeight = Math.min(maxHeight, Math.max(0, up ? above : below)) + "px";
      menu.style.top = up ? "auto" : bounds.bottom + 6 + "px";
      menu.style.bottom = up ? window.innerHeight - bounds.top + 6 + "px" : "auto";
      menu.style.transformOrigin = `${bounds.left - left + bounds.width / 2}px ${up ? "bottom" : "top"}`;
    }
    position();
    const selected = menu.querySelector<HTMLButtonElement>('button:enabled[aria-checked="true"]')
      ?? menu.querySelector<HTMLButtonElement>("button:enabled");
    selected?.focus({ preventScroll: true });
    if (selected) menu.scrollTop = selected.offsetTop - (menu.clientHeight - selected.offsetHeight) / 2;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function close() { setOpen(false); }
    document.addEventListener("pointerdown", outside);
    function scroll(event: Event) {
      if (!menu.contains(event.target as Node)) position();
    }
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", close);
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      if (menu.isConnected) menu.hidePopover?.();
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("popstate", close);
    };
  }, [open, disabled, maxHeight]);

  return <div ref={root} className={className}
    onBlur={event => {
      // Touch browsers can blur the current item before dispatching a tap.
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}
    onKeyDown={event => {
      if (event.key === "Tab") {
        setOpen(false);
      } else if (event.key === "Escape" && open) {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        if (!open) return show();
        const items = Array.from(panel.current!.querySelectorAll<HTMLButtonElement>("button:enabled"));
        if (!items.length) return;
        const index = items.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "Home" ? 0 : event.key === "End" || (index < 0 && event.key === "ArrowUp") ? items.length - 1
          : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next].focus();
      }
    }}>
    <button ref={trigger} type="button" aria-label={label + ", " + format(value)}
      aria-haspopup="menu" aria-expanded={open} aria-controls={id}
      disabled={disabled}
      onClick={() => open ? setOpen(false) : show()}
      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated px-3 text-sm font-semibold aria-expanded:border-gold">
      {renderOption ? renderOption(value) : <span className="truncate">{format(value)}</span>}
      <ChevronDown size={16} aria-hidden className={`shrink-0 motion-safe:transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
    <div id={id} ref={panel} role="menu" aria-label={label} inert={!open} data-open={open} popover="manual"
      style={{ maxHeight }}
      className="origin-menu fixed inset-auto z-50 m-0 overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface-elevated p-1 text-foreground shadow-xl">
      {(!renderOption || keepRows) && options.map((option, index) => <Fragment key={option}>
        {group && group(option) && (!index || group(options[index - 1]) !== group(option)) &&
          <div className="px-2 pt-3 pb-1 text-xs font-bold text-muted">{group(option)}</div>}
        <button type="button" role="menuitemradio" value={option}
        aria-checked={value === option} disabled={isLocked?.(option)} tabIndex={-1}
        onClick={() => { dismiss(); onSelect(option); }}
        className="flex min-h-11 w-full items-center justify-between gap-1 rounded-lg px-2 text-left text-sm enabled:hover:bg-gold/10 disabled:text-muted aria-checked:bg-gold/15 aria-checked:font-semibold aria-checked:text-gold">
        {renderOption ? renderOption(option) : <span className="min-w-0 wrap-anywhere">{format(option)}</span>}
        {isLocked?.(option) && <LockKeyhole size={15} aria-label="Locked" className="shrink-0" />}
        {value === option && <Check size={15} aria-hidden className="shrink-0" />}
      </button></Fragment>)}
    </div>
  </div>;
}
