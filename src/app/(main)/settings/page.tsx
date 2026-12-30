"use client";

import { buddyNames } from "@/app/buddyChat";
import { NewTag, NotificationBadge } from "@/app/components/NotificationBadge";
import { useCollectionVisit, useSettingsCount } from "@/app/components/AchievementNotices";
import { useState, type ReactNode } from "react";
import { allowed } from "@/lib/developer";
import { themes, chapterThemes } from "@/app/themes";
import { chapters } from "@/app/components/puzzles/village";
import { ChapterPreview } from "@/app/components/chess/ChapterReward";
import { useTheme } from "@/app/useTheme";
import { sets, Piece } from "@/app/components/chess/PieceArt";
import { availableBuddy, selectBuddy, useBuddy, useBuddyProgress } from "@/app/components/useBuddy";
import { heroes } from "@/app/test/WarriorArt";
import { Buddy } from "@/app/components/ToTChat";
import { setToTSize, useToTSize } from "@/app/components/useToTSize";
import buddy from "@/app/components/ToTChat.module.css";

const panel = "min-w-0 rounded-xl bg-surface p-4 sm:p-5 xl:p-6";

export default function SettingsPage() {
  const [tab, setTab] = useState("Appearance");
  const progress = useBuddyProgress(true);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 text-sm sm:px-8">
      <h1 className="text-xl font-bold sm:text-2xl">Settings</h1>
      <div className="flex max-w-sm rounded-2xl p-1.5 shadow-(--neo-inset)" role="group" aria-label="Settings sections">
        {(["Appearance", "Buddies"] as const).map(name => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}
            className="relative min-h-11 flex-1 cursor-pointer rounded-xl font-semibold text-muted aria-pressed:bg-(--neo-base) aria-pressed:text-primary aria-pressed:shadow-(--neo-small)">
            {name}<Marker name={name} />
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

function BuddySettings({ completed, failed, retry, preferences }: ReturnType<typeof useBuddyProgress>) {
  const fresh = useCollectionVisit(completed !== undefined ? "Buddies" : undefined);
  const saved = useBuddy();
  const active = availableBuddy(buddies.find(b => b.name === saved)?.name ?? "ToT", completed, preferences);
  const size = useToTSize();
  return (
    <>
    <section className={panel + " grid max-w-2xl items-center gap-6 sm:grid-cols-[9rem_1fr]"} aria-label="Buddy preview">
      <div className="grid h-36 place-items-center rounded-2xl shadow-(--neo-inset)">
        <div className={buddy.preview}>{active && <Buddy name={active} mood="idle" />}</div>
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
        const locked = availableBuddy(name, completed, preferences) !== name;
        return <button key={name} disabled={locked} aria-label={name} aria-pressed={active === name}
          aria-describedby={name.replaceAll(" ", "-")} onClick={() => selectBuddy(name)}
          className={panel + " relative flex cursor-pointer flex-col items-center gap-2 text-center shadow-(--neo-small) aria-pressed:ring-2 aria-pressed:ring-primary disabled:cursor-not-allowed"}>
          <span className={"grid size-32 place-items-center " + (locked ? "grayscale" : "")}><Buddy name={name} mood="idle" /></span>
          {!locked && fresh.ids.has("buddy-" + buddyNames.findIndex(n => n === name)) && <NewTag />}
          <strong className="text-base">{name}</strong>
          <span id={name.replaceAll(" ", "-")} className="flex flex-1 flex-col gap-3">
            <span className="text-muted">{story}</span>
            <span className="mt-auto font-semibold text-primary">{locked
              ? completed === undefined && !failed ? "Checking achievement…" : preferences?.overrides ? "Locked" : "Earn The Eternal Pawn achievement"
              : active === name ? "Equipped" : "Select"}</span>
          </span>
        </button>;
      })}
    </div>
    </>
  );
}

const sections = ["Themes", "Chess pieces", "Chessboards"] as const;
type Section = typeof sections[number];

function Marker({ name }: { name: Section | "Appearance" | "Buddies" }) {
  return <NotificationBadge count={useSettingsCount(name)} />;
}

function Tile({ name, active, choose, locked, fresh, children }: {
  name: string; active: boolean; choose: () => void; locked?: number; fresh?: boolean; children: ReactNode;
}) {
  return <button type="button" disabled={!!locked} onClick={choose} aria-pressed={active}
    className="relative flex min-w-0 cursor-pointer flex-col gap-3 rounded-xl border border-border bg-surface p-3 text-left hover:border-primary aria-pressed:ring-2 aria-pressed:ring-primary disabled:cursor-not-allowed">
    {fresh && !locked && <NewTag />}
    <span className="grid w-full flex-1 items-center overflow-hidden rounded-lg">{children}</span>
    <span className="flex w-full flex-wrap items-center justify-between gap-1">
      <strong>{name}</strong>
      <span className={locked ? "text-xs text-muted" : "text-xs font-semibold text-primary"}>
        {locked ? "Locked · Level " + locked : active ? "Equipped" : "Equip"}
      </span>
    </span>
  </button>;
}

function Swatch({ option, board }: { option: typeof themes[number] | typeof chapterThemes[number]; board: boolean }) {
  const squares = <span aria-hidden className="grid grid-cols-6">
    {Array.from({ length: board ? 18 : 12 }, (_, i) => <span key={i} className="aspect-square" style={{
      backgroundColor: option.board[(i + Math.floor(i / 6)) % 2],
      backgroundImage: "texture" in option ? option.texture : undefined,
    }} />)}
  </span>;
  return board ? squares : <span data-theme={option.name} className="grid gap-2 bg-background p-3">
    <span className="flex items-center gap-2 rounded-lg bg-surface p-2">
      <span className="size-4 rounded-full bg-primary" /><span className="h-2 w-1/3 rounded-full bg-foreground" />
      <span className="ml-auto size-4 rounded-full bg-gold" />
    </span>
    {squares}
  </span>;
}

function ThemeSettings({ completed, failed, retry, preferences }: ReturnType<typeof useBuddyProgress>) {
  const { ready, theme, pieceTheme, standardTheme, boardTheme, setBoardTheme, setTheme, setChapterTheme, setPieceTheme } = useTheme();
  const [section, open] = useState<Section>();
  const fresh = useCollectionVisit(ready && completed !== undefined ? section : undefined);
  const board = section === "Chessboards";
  const pieces = section === "Chess pieces";
  const kind = board ? "board" : pieces ? "piece" : "theme";
  const equipped = board ? boardTheme : pieces ? pieceTheme : theme;
  const [preview, choosePreview] = useState<string>(chapterThemes[0].name);
  return <>
    <div role="group" aria-label="Appearance" className="grid gap-3 sm:grid-cols-3">
      {sections.map((name, i) => <button key={name} aria-pressed={section === name} onClick={() => open(name)}
        className="relative flex cursor-pointer flex-col gap-1 rounded-xl bg-surface px-5 py-4 text-left shadow-(--neo-small) aria-pressed:ring-2 aria-pressed:ring-primary">
        <strong>{name}</strong><Marker name={name} />
        <span className="text-xs text-muted">{[theme.name, pieceTheme?.name ?? "Standard pieces", boardTheme?.name ?? "Default board"][i]}</span>
      </button>)}
    </div>
    {failed && <p role="alert">Could not check rewards. <button className="underline" onClick={retry}>Try again</button></p>}
    {!section && <p className="text-muted">Choose a collection to preview and equip your rewards.</p>}
    {section && ready && <>
      <h2 className="font-semibold">{section}</h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4">
        {chapterThemes.map(option => {
          const last = chapters.find(c => c.number === option.chapter)!.last;
          const id = kind + "-" + option.chapter;
          const unlocked = allowed(preferences, id, (completed ?? 0) >= last);
          return <Tile key={id} name={option.name} active={equipped === option} fresh={fresh.ids.has(id)}
            locked={unlocked ? undefined : last}
            choose={() => board ? setBoardTheme(option) : pieces ? setPieceTheme(option) : setChapterTheme(option)}>
            {pieces ? <ChapterPreview theme={option} /> : <Swatch option={option} board={board} />}
          </Tile>;
        })}
        {board ? <Tile name="Default board" active={!boardTheme} choose={() => setBoardTheme()}>
          <Swatch option={standardTheme} board />
        </Tile> : pieces ? [undefined, ...sets].map(set =>
          <Tile key={set?.name ?? "default"} name={set?.name ?? "Standard pieces"} active={pieceTheme === set} choose={() => setPieceTheme(set)}>
            <span className="grid grid-cols-4">
              {["N", "Q", "k", "r"].map((code, i) => <span key={code} className="grid aspect-square place-items-center text-3xl"
                style={{ backgroundColor: theme.board[i % 2], color: i < 2 ? "white" : "black" }}>
                {set ? <Piece code={code} set={set} /> : String.fromCodePoint([9816, 9813, 9818, 9820][i])}
              </span>)}
            </span>
          </Tile>) : themes.map(option =>
          <Tile key={option.name} name={option.name} active={theme === option} choose={() => setTheme(option)}>
            <Swatch option={option} board={false} />
          </Tile>)}
      </div>
    </>}
      {preferences?.flags?.includes("Early access themes") && <section className={panel + " grid gap-3"}>
        <label className="grid gap-2">Early access theme preview
          <select value={preview} onChange={event => choosePreview(event.target.value)}>
            {chapterThemes.map(t => <option key={t.name}>{t.name}</option>)}
          </select>
        </label>
        <div data-theme={preview} className="rounded-xl bg-background p-5 text-foreground">
          <strong className="text-primary">{preview}</strong>
          <p className="mt-2 rounded-lg bg-surface p-3 text-muted">Preview only. Your equipped theme and unlocks stay the same.</p>
        </div>
      </section>}
  </>;
}
