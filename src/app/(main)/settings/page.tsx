"use client";

import { useEffect, useState } from "react";
import { themes, chapterThemes } from "@/app/themes";
import { chapters } from "@/app/components/puzzles/village";
import { ChapterReward } from "@/app/components/chess/ChapterReward";
import { useTheme } from "@/app/useTheme";

const panel = "min-w-0 rounded-xl bg-surface p-4 sm:p-5 xl:p-6";

export default function SettingsPage() {
  const [completed, setCompleted] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/puzzles/progress?view=themes", { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("Unable to load progress");
        return response.json();
      })
      .then(data => { if (!controller.signal.aborted) setCompleted(data.completedLevels); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [retry]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 text-sm sm:px-8">
      <h1 className="text-xl font-bold sm:text-2xl">Settings</h1>
      {failed ? <p role="alert">Couldn’t load your themes. <button className="text-gold underline"
        onClick={() => { setFailed(false); setRetry(value => value + 1); }}>Try again</button></p>
        : completed === undefined ? <p role="status">Loading settings…</p> : <ThemeSettings completed={completed} />}
    </div>
  );
}

function ThemeSettings({ completed }: { completed: number }) {
  const { theme, pieceTheme, setTheme, setChapterTheme, setPieceTheme } = useTheme();
  const rewards = chapterThemes.map(option => {
    const chapter = chapters.find(c => c.number === option.chapter)!;
    return { option, last: chapter.last, locked: completed < chapter.last };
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
          <select className="w-full min-w-0" value={theme.name} onChange={event => {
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
          <select className="w-full min-w-0" value={pieceTheme?.name ?? ""}
            onChange={event => setPieceTheme(unlocked(event.target.value))}>
            <option value="">Standard pieces</option>
            {options}
          </select>
        </label>
      </section>
      <section className={panel} aria-labelledby="chapter-themes">
        <h2 id="chapter-themes" className="font-semibold">Chapter themes &amp; pieces</h2>
        <p className="mt-1 text-sm text-muted">Finish a chapter to unlock its board theme and pieces. Mix any two sets or select a checked option to restore your defaults on this device.</p>
        <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-4">
          {chapters.map(chapter => <ChapterReward key={chapter.number} chapter={chapter} locked={completed < chapter.last} />)}
        </div>
      </section>
    </>
  );
}
