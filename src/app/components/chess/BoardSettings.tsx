"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";

import { boardKey, palettes } from "../../themes";
import { playerKey, playerStorage } from "../../playerStorage";
import { useTheme } from "../../useTheme";

const analysisOptions = [
  ["evalBar", "Show evaluation bar"],
  ["bestArrow", "Show best move arrow"],
  ["engineLines", "Show engine lines"],
  ["threatArrow", "Show threat arrow"],
] as const;

export const defaults = {
  palette: "Walnut" as keyof typeof palettes,
  symbols: false,
  coordinates: true,
  motion: true,
  sound: true,
  legal: true,
  dock: true,
  left: false,
  width: 420,
  lineCount: 3 as 1 | 3 | 5,
  evalBar: true,
  bestArrow: true,
  engineLines: true,
  threatArrow: true,
};

export type Preferences = typeof defaults;
export const mobileDefaults: Preferences = { ...defaults, palette: "Violet" };
export const mobilePalettes = { ...palettes, Violet: ["#f3e6d2", "#9576a4"] };

export function withAnalysisDefaults(prefs: Preferences): Preferences {
  const result = { ...prefs };
  for (const key of ["sound", "legal"] as const) if (typeof result[key] !== "boolean") result[key] = true;
  if (![1, 3, 5].includes(result.lineCount)) result.lineCount = defaults.lineCount;
  for (const [key] of analysisOptions) {
    if (typeof result[key] !== "boolean") result[key] = defaults[key];
  }
  return result;
}

function readPreferences() {
  try { return playerStorage.getItem(boardKey); }
  catch { return null; }
}

function subscribePreferences(notify: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key === null || event.key === playerKey(boardKey)) notify();
  };
  window.addEventListener("storage", sync);
  window.addEventListener(boardKey, notify);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(boardKey, notify);
  };
}

export function parsePreferences(raw: string | null) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed?.palette === "string" && Object.hasOwn(palettes, parsed.palette) &&
        Number.isFinite(parsed.width) && parsed.width >= 360 && parsed.width <= 520 &&
        ["symbols", "coordinates", "motion", "dock", "left"].every(key => typeof parsed[key] === "boolean")) {
      return withAnalysisDefaults(parsed);
    }
  } catch { /* Ignore malformed storage. */ }
  return null;
}

export function useBoardPreferences(mobile: boolean) {
  const raw = useSyncExternalStore(subscribePreferences, readPreferences, () => null);
  const restored = useMemo(() => parsePreferences(raw), [raw]);
  const [temporary, setTemporary] = useState<Preferences>();
  function update(value: Preferences) {
    try {
      playerStorage.setItem(boardKey, JSON.stringify(value));
      setTemporary(undefined);
      window.dispatchEvent(new Event(boardKey));
    } catch {
      setTemporary(value);
    }
  }
  return [temporary ?? restored ?? (mobile ? mobileDefaults : defaults), update] as const;
}

export function BoardSettings({
  value: saved,
  update: commit,
  mobile = false,
  analysis = false,
}: {
  value: Preferences;
  update: (prefs: Preferences) => void;
  mobile?: boolean;
  analysis?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const theme = useTheme();
  const [value, update] = useState(saved);
  const [matchBoard, setMatchBoard] = useState(theme.standardMatch);
  const [restoreBoard, setRestoreBoard] = useState(false);
  const [restorePieces, setRestorePieces] = useState(false);
  const boardTheme = restoreBoard ? undefined : theme.boardTheme;
  const pieceTheme = restorePieces ? undefined : theme.pieceTheme;

  function applySettings() {
    if (value !== saved) commit(value);
    if (!analysis) {
      if (restoreBoard) theme.setBoardTheme();
      if (restorePieces) theme.setPieceTheme();
      if (matchBoard !== theme.standardMatch) theme.setMatchBoard(matchBoard);
    }
    dialog.current?.close();
  }
  return (
    <>
      <button
        type="button"
        className="cb-tool"
        aria-label="Board settings"
        title="Board settings"
        onClick={() => {
          update(saved);
          setMatchBoard(theme.standardMatch);
          setRestoreBoard(false);
          setRestorePieces(false);
          dialog.current?.showModal();
        }}
      >
        <SlidersHorizontal size={17} />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="prefs-heading"
        className="m-auto max-h-[90dvh] w-[min(92vw,25rem)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface p-5 text-foreground backdrop:bg-black/65"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="prefs-heading" className="text-lg font-semibold">
            Customize
          </h2>
          <button
            type="button"
            aria-label="Close settings"
            className="cb-tool"
            onClick={() => dialog.current?.close()}
          >
            <X size={16} />
          </button>
        </div>
        {analysis && (
          <fieldset className="mb-4 border-b border-border pb-4 text-sm">
            <legend className="mb-2 font-semibold text-purple">Engine display</legend>
            <div className="mb-1 flex items-center justify-between">
              Engine lines
              <div role="group" aria-label="Number of engine lines" className="flex gap-1">
                {([1, 3, 5] as const).map(count => (
                  <button key={count} type="button" aria-pressed={value.lineCount === count}
                    className="size-10 cursor-pointer rounded-lg border border-border font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary"
                    onClick={() => update({ ...value, lineCount: count })}>
                    {count}
                  </button>
                ))}
              </div>
            </div>
            {analysisOptions.map(([key, label]) => (
              <label key={key} className="flex min-h-10 cursor-pointer items-center justify-between">
                {label}
                <input type="checkbox" className="size-5 accent-gold" checked={value[key]}
                  onChange={() => update({ ...value, [key]: !value[key] })} />
              </label>
            ))}
            <p className="text-xs leading-relaxed text-muted">
              Blue shows your best move. Red shows the opponent’s best move if you passed. It stays hidden in check.
            </p>
          </fieldset>
        )}
        {!analysis && <>
        {boardTheme && (
          <div className="mb-4 rounded-xl bg-background p-3 text-sm">
            <strong className="text-gold">{boardTheme.name} board</strong>
            <button type="button" className="mt-2 block font-medium underline" onClick={() => setRestoreBoard(true)}>
              Restore {theme.standardTheme.name} and my board settings
            </button>
          </div>
        )}
        {pieceTheme && (
          <div className="mb-4 rounded-xl bg-background p-3 text-sm">
            <strong className="text-gold">{pieceTheme.name} pieces</strong>
            <button type="button" className="mt-2 block font-medium underline" onClick={() => setRestorePieces(true)}>
              Restore my standard pieces
            </button>
          </div>
        )}
        <Link href="/settings" className="mb-3 block text-sm font-semibold text-purple"
          onClick={() => dialog.current?.close()}>Choose themes and pieces →</Link>
        </>}
        {!analysis && <fieldset hidden={!!boardTheme} className="mb-4 grid grid-cols-2 gap-2">
          <legend className="mb-2 text-sm text-muted">Board colours</legend>
          <label className="col-span-2 flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={matchBoard}
              onChange={(event) => setMatchBoard(event.target.checked)}
              className="accent-primary"
            />
            Match boards to the app theme
          </label>
          {Object.entries(mobile ? mobilePalettes : palettes).map(([name, [light, dark]]) => (
            <button
              type="button"
              key={name}
              aria-pressed={!matchBoard && name === value.palette}
              className="flex items-center gap-2 rounded-lg border border-border px-2 py-2 text-sm aria-pressed:border-gold"
              onClick={() => {
                setMatchBoard(false);
                update({ ...value, palette: name as Preferences["palette"] });
              }}
            >
              <span
                className="size-5 rounded"
                style={{
                  background: `conic-gradient(${dark} 25%,${light} 0 50%,${dark} 0 75%,${light} 0)`,
                }}
              />
              {name}
            </button>
          ))}
        </fieldset>}
        {(
          [
            ["symbols", "Use chess symbols for pieces"],
            ["coordinates", "Show coordinates"],
            ["motion", "Animate moves"],
            ["dock", "Dock coach below the board"],
            ["left", "Place panel on left (desktop)"],
          ] as const
        ).filter(([key]) => (!analysis || key === "left") &&
          (!mobile || (key !== "dock" && key !== "left"))).map(([key, label]) => (
          <label
            key={key}
            hidden={!!pieceTheme && key === "symbols"}
            className="flex min-h-11 items-center justify-between text-sm"
          >
            {label}
            <input
              type="checkbox"
              className="size-5 accent-gold"
              checked={value[key]}
              onChange={() => update({ ...value, [key]: !value[key] })}
            />
          </label>
        ))}
        <label className="hidden items-center justify-between gap-2 py-3 text-sm xl:flex">
          Panel width
          <input
            type="range"
            className="w-28 accent-gold"
            min="360"
            max="520"
            step="10"
            value={value.width}
            onChange={(e) =>
              update({ ...value, width: e.target.valueAsNumber })
            }
          />
          {value.width}px
        </label>
        <div className="mt-4 flex justify-between gap-2 text-sm">
          <button type="button" onClick={() => {
            if (!analysis) {
              setRestoreBoard(true);
              setRestorePieces(true);
              setMatchBoard(true);
            }
            const reset = mobile ? mobileDefaults : defaults;
            const next = { ...value, left: reset.left, width: reset.width };
            if (analysis) {
              next.lineCount = reset.lineCount;
              for (const [key] of analysisOptions) next[key] = reset[key];
            } else {
              for (const key of ["symbols", "coordinates", "motion", "dock"] as const) next[key] = reset[key];
              next.palette = reset.palette;
            }
            update(next);
          }}>
            Reset
          </button>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-lg bg-gold px-5 py-3 font-semibold text-primary-foreground"
            onClick={applySettings}
          >
            Done
          </button>
        </div>
      </dialog>
    </>
  );
}
