"use client";

import { useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";

import { palettes } from "../../themes";
import { useTheme } from "../../useTheme";

export const defaults = {
  palette: "Walnut" as keyof typeof palettes,
  symbols: false,
  coordinates: true,
  motion: true,
  dock: true,
  left: false,
  width: 420,
};

export type Preferences = typeof defaults;
export const mobileDefaults: Preferences = { ...defaults, palette: "Violet" };
export const mobilePalettes = { ...palettes, Violet: ["#f3e6d2", "#9576a4"] };

export function BoardSettings({
  value,
  update,
  mobile = false,
}: {
  value: Preferences;
  update: (prefs: Preferences) => void;
  mobile?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { matchBoard, setMatchBoard } = useTheme();
  const previousMatch = useRef(false);
  const [last, setLast] = useState<Preferences>(defaults);
  return (
    <>
      <button
        type="button"
        className="cb-tool"
        aria-label="Board settings"
        title="Board settings"
        onClick={() => {
          setLast(value);
          previousMatch.current = matchBoard;
          dialog.current?.showModal();
        }}
      >
        <SlidersHorizontal size={17} />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="prefs-heading"
        className="m-auto w-[min(92vw,25rem)] rounded-2xl border border-border bg-surface p-5 text-foreground backdrop:bg-black/65"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="prefs-heading" className="text-lg font-semibold">
            Board &amp; workspace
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
        <fieldset className="mb-4 grid grid-cols-2 gap-2">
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
        </fieldset>
        {(
          [
            ["symbols", "Use chess symbols for pieces"],
            ["coordinates", "Show coordinates"],
            ["motion", "Animate moves"],
            ["dock", "Dock coach below the board"],
            ["left", "Place panel on left (desktop)"],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            hidden={mobile && (key === "dock" || key === "left")}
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
            setMatchBoard(true);
            update(mobile ? mobileDefaults : defaults);
          }}>
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              update(last);
              setMatchBoard(previousMatch.current);
              dialog.current?.close();
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-lg bg-gold px-5 py-3 font-semibold text-primary-foreground"
            onClick={() => dialog.current?.close()}
          >
            Done
          </button>
        </div>
      </dialog>
    </>
  );
}
