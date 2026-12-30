"use client";

import OriginMenu from "@/app/components/OriginMenu";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { useAccess } from "@/app/AccessSession";
import { apiFetch } from "@/app/clientRequests";
import { FREE_CHOICES, TRIAL_DAYS, TRIAL_ENDED_MESSAGE } from "@/types/access";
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
  const [logout, setLogout] = useState<"idle" | "pending" | "failed">("idle");
  const progress = useBuddyProgress(true);
  const access = useAccess();

  async function logOut() {
    setLogout("pending");
    try {
      const response = await apiFetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout failed");
      window.location.replace("/login");
    } catch {
      setLogout("failed");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 pt-3 pb-6 text-sm sm:px-8">
      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <h1 className="text-xl font-bold sm:text-2xl">Settings</h1>
        <button type="button" onClick={logOut} disabled={logout === "pending"}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-surface px-4 font-semibold text-foreground shadow-(--neo-small) transition-colors hover:text-primary active:shadow-(--neo-inset) disabled:cursor-wait disabled:opacity-60">
          <LogOut size={17} aria-hidden="true" />
          {logout === "pending" ? "Logging out…" : "Log out"}
        </button>
      </div>
      {logout === "failed" && <p role="alert" className="text-right text-red-400">Couldn’t log out. Please try again.</p>}
      <div className="flex max-w-sm rounded-2xl p-1.5 shadow-(--neo-inset)" role="group" aria-label="Settings sections">
        {["Themes", "Buddies"].map(name => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}
            className="min-h-11 flex-1 cursor-pointer rounded-xl font-semibold text-muted aria-pressed:bg-(--neo-base) aria-pressed:text-primary aria-pressed:shadow-(--neo-small)">
            {name}
          </button>
        ))}
      </div>
      {access?.inTrial && <p className="text-sm text-muted">
        <strong>Free trial · {access.activeDays} of {TRIAL_DAYS} active days</strong>{" "}
        {access.activeDays === TRIAL_DAYS
          ? "Today is your last trial day. Full access ends at midnight UTC."
          : "Each UTC date with activity on your Activity Map counts once."}
      </p>}
      {access?.limited && <p className="text-sm text-muted">
        {TRIAL_ENDED_MESSAGE} You can use ToT and the first three themes and piece options.
      </p>}
      {tab === "Buddies" ? <BuddySettings {...progress} /> : <ThemeSettings {...progress} />}
    </div>
  );
}

const buddies = [
  { name: "ToT", story: "Your original chess clock companion, ready to think through every move with you." },
  ...heroes,
];

function BuddySettings({ completed, isMember, failed, retry }: ReturnType<typeof useBuddyProgress>) {
  const limited = useAccess()?.limited !== false;
  const saved = useBuddy();
  const active = availableBuddy(buddies.find(b => b.name === saved)?.name ?? "ToT", completed, isMember);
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
        const locked = (limited && name !== "ToT") || availableBuddy(name, completed, isMember) !== name;
        return <button key={name} disabled={locked} aria-label={name} aria-pressed={active === name}
          aria-describedby={name.replaceAll(" ", "-")} onClick={() => selectBuddy(name)}
          className={panel + " flex cursor-pointer flex-col items-center gap-2 text-center shadow-(--neo-small) aria-pressed:ring-2 aria-pressed:ring-primary disabled:cursor-not-allowed"}>
          <span className={"grid size-32 place-items-center " + (locked ? "grayscale" : "")}><Buddy name={name} mood="idle" /></span>
          <strong className="text-base">{name}</strong>
          <span id={name.replaceAll(" ", "-")} className="flex flex-1 flex-col gap-3">
            <span className="text-muted">{story}</span>
            <span className="mt-auto font-semibold text-primary">{locked
              ? limited ? "🔒 Locked" : completed === undefined && !failed ? "Checking achievement…" : "Locked · Earn The Eternal Pawn achievement"
              : active === name ? "Selected" : "Select"}</span>
          </span>
        </button>;
      })}
    </div>
    </>
  );
}

function ThemeSettings({ completed, isMember, failed, retry }: ReturnType<typeof useBuddyProgress>) {
  const { ready, theme, pieceTheme, setTheme, setChapterTheme, setPieceTheme } = useTheme();
  const limited = useAccess()?.limited !== false;
  const rewards = chapterThemes.map(option => {
    const chapter = chapters.find(c => c.number === option.chapter)!;
    return { option, chapter, locked: limited || (!isMember && (completed ?? 0) < chapter.last) };
  });
  const chapterNames = rewards.map(r => r.option.name);
  const reward = (name: string) => rewards.find(r => r.option.name === name);
  const unlocked = (name: string) => rewards.find(r => r.option.name === name && !r.locked)?.option;
  const describe = (name: string) => {
    const item = reward(name);
    return item?.locked && !limited ? `${name} · Level ${item.chapter.last}` : name;
  };
  return (
    <>
      <section className={panel + " grid gap-4 sm:grid-cols-2"} aria-label="Appearance">
        <div className="grid min-w-0 gap-2 font-semibold">
          Theme
          <OriginMenu label="Theme" disabled={!ready} value={theme.name}
            options={[...themes.map(item => item.name), ...chapterNames]}
            format={describe} group={name => reward(name) ? "Chapter themes" : "Standard themes"}
            isLocked={name => reward(name)?.locked ?? (limited && themes.findIndex(item => item.name === name) >= FREE_CHOICES)}
            onSelect={name => {
              const standard = themes.find(option => option.name === name);
              if (standard) setTheme(standard);
              else setChapterTheme(unlocked(name));
            }} />
        </div>
        <div className="grid min-w-0 gap-2 font-semibold">
          Chess pieces
          <OriginMenu label="Chess pieces" disabled={!ready} value={pieceTheme?.name ?? ""}
            options={["", ...sets.map(set => set.name), ...chapterNames]}
            format={name => name ? describe(name) : "Standard pieces"}
            group={name => !name ? "" : reward(name) ? "Chapter pieces" : "Piece sets"}
            isLocked={name => reward(name)?.locked ?? (limited && sets.findIndex(set => set.name === name) + 1 >= FREE_CHOICES)}
            onSelect={name => setPieceTheme(sets.find(set => set.name === name) ?? unlocked(name))} />
        </div>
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
        {!limited && <p className="mt-1 text-sm text-muted">
          {isMember ? "Your membership includes all chapter themes and pieces." : "Finish a chapter to unlock its board theme and pieces."}{" "}
          Mix any two sets or select a checked option to restore your defaults on this device.
        </p>}
        {failed ? (
          <p role="alert" className="mt-4">Couldn’t check chapter rewards. <button className="text-gold underline"
            onClick={retry}>Try again</button></p>
        ) : !isMember && completed === undefined ? (
          <p role="status" className="mt-4 text-muted">Checking chapter rewards…</p>
        ) : (
          <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-4">
            {rewards.map(({ chapter, locked }) => <ChapterReward key={chapter.number} chapter={chapter} locked={locked} />)}
          </div>
        )}
      </section>
    </>
  );
}
