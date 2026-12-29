"use client";

import { useState } from "react";
import { themes, chapterThemes } from "@/app/themes";
import { chapters } from "@/app/components/puzzles/village";
import { ChapterReward } from "@/app/components/chess/ChapterReward";
import { useTheme } from "@/app/useTheme";
import { sets, kinds, Piece } from "@/app/components/chess/PieceArt";
import { availableBuddy, selectBuddy, useBuddy, useBuddyProgress } from "@/app/components/useBuddy";
import { heroes } from "@/app/test/WarriorArt";
import { Buddy } from "@/app/components/ToTChat";
import { setToTSize, useToTSize } from "@/app/components/useToTSize";
import buddy from "@/app/components/ToTChat.module.css";

const panel = "min-w-0 rounded-xl bg-surface p-4 sm:p-5 xl:p-6";

export default function SettingsPage() {
  const [tab, setTab] = useState("Themes");
  const progress = useBuddyProgress(true);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 text-sm sm:px-8">
      <h1 className="text-xl font-bold sm:text-2xl">Settings</h1>
      <div className="flex max-w-sm rounded-2xl p-1.5 shadow-(--neo-inset)" role="group" aria-label="Settings sections">
        {["Themes", "Buddies"].map(name => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}
            className="min-h-11 flex-1 cursor-pointer rounded-xl font-semibold text-muted aria-pressed:bg-(--neo-base) aria-pressed:text-primary aria-pressed:shadow-(--neo-small)">
            {name}
          </button>
        ))}
      </div>
      {tab === "Buddies" ? <BuddySettings {...progress} /> : <ThemeSettings {...progress} />}
    </div>
  );
}

const buddies = [
  { name: "ToT", story: "Your original chess clock companion, ready to think through every move with you." },
  ...heroes,
];

function BuddySettings({ completed, failed, retry }: ReturnType<typeof useBuddyProgress>) {
  const saved = useBuddy();
  const active = availableBuddy(buddies.find(b => b.name === saved)?.name ?? "ToT", completed);
  const size = useToTSize();
  return (
    <>
    <section className={panel + " grid max-w-2xl items-center gap-6 sm:grid-cols-[9rem_1fr]"} aria-label="Buddy preview">
      <div className="grid h-36 place-items-center rounded-2xl shadow-(--neo-inset)">
        <div className={buddy.preview}><Buddy name={active} mood="idle" /></div>
      </div>
      <div>
        <div className="flex justify-between font-semibold">
          <label htmlFor="tot-size">Buddy size</label>
          <output htmlFor="tot-size" className="text-primary">{size}%</output>
        </div>
        <input id="tot-size" type="range" min="75" max="200" step="5" value={size}
          aria-valuetext={size + "%"} onChange={event => setToTSize(event.target.valueAsNumber)}
          className="h-11 w-full cursor-pointer accent-primary" />
        <p className="text-muted">Adjust the floating chess coach on this device.</p>
        <button onClick={() => setToTSize(100)} disabled={size === 100}
          className="mt-2 min-h-10 cursor-pointer font-semibold text-primary disabled:opacity-50">Reset to 100%</button>
      </div>
    </section>
    <h2 className="text-lg font-semibold">Choose your buddy</h2>
    {failed && <p role="alert">Couldn’t check achievements. <button className="text-gold underline" onClick={retry}>Try again</button></p>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {buddies.map(({ name, story }) => {
        const locked = availableBuddy(name, completed) !== name;
        return <button key={name} disabled={locked} aria-label={name} aria-pressed={active === name}
          aria-describedby={name.replaceAll(" ", "-")} onClick={() => selectBuddy(name)}
          className={panel + " flex cursor-pointer flex-col items-center gap-2 text-center shadow-(--neo-small) aria-pressed:ring-2 aria-pressed:ring-primary disabled:cursor-not-allowed"}>
          <span className={"grid size-32 place-items-center " + (locked ? "grayscale" : "")}><Buddy name={name} mood="idle" /></span>
          <strong className="text-base">{name}</strong>
          <span id={name.replaceAll(" ", "-")} className="flex flex-1 flex-col gap-3">
            <span className="text-muted">{story}</span>
            <span className="mt-auto font-semibold text-primary">{locked
              ? completed === undefined && !failed ? "Checking achievement…" : "Locked · Earn The Eternal Pawn achievement"
              : active === name ? "Selected" : "Select"}</span>
          </span>
        </button>;
      })}
    </div>
    </>
  );
}

function ThemeSettings({ completed, failed, retry }: ReturnType<typeof useBuddyProgress>) {
  const { ready, theme, pieceTheme, setTheme, setChapterTheme, setPieceTheme } = useTheme();
  const rewards = chapterThemes.map(option => {
    const chapter = chapters.find(c => c.number === option.chapter)!;
    return { option, last: chapter.last, locked: completed === undefined || completed < chapter.last };
  });
  const options = rewards.map(({ option, last, locked }) => (
    <option key={option.name} value={option.name} disabled={locked}>
      {option.name}{locked && ` · Level ${last}`}
    </option>
  ));
  const unlocked = (name: string) => rewards.find(r => r.option.name === name && !r.locked)?.option;
  return (
    <>
      <section className={panel + " grid gap-4 sm:grid-cols-2"} aria-label="Appearance">
        <label className="grid gap-2 font-semibold">
          Theme
          <select className="w-full min-w-0" disabled={!ready} value={theme.name} onChange={event => {
            const name = event.target.value;
            const standard = themes.find(option => option.name === name);
            if (standard) setTheme(standard);
            else setChapterTheme(unlocked(name));
          }}>
            <optgroup label="Standard themes">
              {themes.map(option => <option key={option.name} value={option.name}>{option.name}</option>)}
            </optgroup>
            <optgroup label="Chapter themes">{options}</optgroup>
          </select>
        </label>
        <label className="grid gap-2 font-semibold">
          Chess pieces
          <select className="w-full min-w-0" disabled={!ready} value={pieceTheme?.name ?? ""}
            onChange={event => setPieceTheme(sets.find(set => set.name === event.target.value) ?? unlocked(event.target.value))}>
            <option value="">Standard pieces</option>
            <optgroup label="Piece sets">
              {sets.map(set => <option key={set.name} value={set.name}>{set.name}</option>)}
            </optgroup>
            <optgroup label="Chapter pieces">{options}</optgroup>
          </select>
        </label>
        {pieceTheme && "Art" in pieceTheme && (
          <div className="grid grid-cols-6 overflow-hidden rounded-xl sm:col-span-2 sm:mx-auto sm:w-96" role="img" aria-label={pieceTheme.name + " pieces"}>
            {[...kinds, ...kinds.map(kind => kind.toLowerCase())].map((code, i) => (
              <span key={code} className="aspect-square" style={{ backgroundColor: theme.board[(i + Math.floor(i / kinds.length)) % 2] }}>
                <Piece set={pieceTheme} code={code} />
              </span>
            ))}
          </div>
        )}
      </section>
      <section className={panel} aria-labelledby="chapter-themes">
        <h2 id="chapter-themes" className="font-semibold">Chapter themes &amp; pieces</h2>
        <p className="mt-1 text-sm text-muted">Finish a chapter to unlock its board theme and pieces. Mix any two sets or select a checked option to restore your defaults on this device.</p>
        {failed ? (
          <p role="alert" className="mt-4">Couldn’t check chapter rewards. <button className="text-gold underline"
            onClick={retry}>Try again</button></p>
        ) : completed === undefined ? (
          <p role="status" className="mt-4 text-muted">Checking chapter rewards…</p>
        ) : (
          <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-4">
            {chapters.map(chapter => <ChapterReward key={chapter.number} chapter={chapter} locked={completed < chapter.last} />)}
          </div>
        )}
      </section>
    </>
  );
}
