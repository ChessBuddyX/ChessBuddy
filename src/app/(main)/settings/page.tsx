"use client";

import OriginMenu from "@/app/components/OriginMenu";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { useAccess } from "@/app/AccessSession";
import { apiFetch } from "@/app/clientRequests";
import { FREE_CHOICES, TRIAL_DAYS, TRIAL_ENDED_MESSAGE } from "@/types/access";
import { ChapterReward } from "@/app/components/chess/ChapterReward";
import { buddyNames } from "@/app/buddyChat";
import { NewTag, NotificationBadge } from "@/app/components/NotificationBadge";
import { BoardSettings, mobilePalettes, useBoardPreferences } from "@/app/components/chess/BoardSettings";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import { Locked, useGuest } from "@/app/components/guest/GuestProvider";
import { useCollectionVisit, useSettingsCount } from "@/app/components/AchievementNotices";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { allowed } from "@/lib/developer";
import { palettes, themes, imageBoards, chapterThemes } from "@/app/themes";
import { chapters } from "@/app/components/puzzles/village";
import { usePathname } from "next/navigation";
import { useTheme } from "@/app/useTheme";
import { sets, kinds, Piece } from "@/app/components/chess/PieceArt";
import { availableBuddy, selectBuddy, useBuddy, useBuddyProgress } from "@/app/components/useBuddy";
import { heroes } from "@/app/warriors/WarriorArt";
import { Buddy } from "@/app/components/ToTChat";
import { setToTSize, useToTSize } from "@/app/components/useToTSize";
import buddy from "@/app/components/ToTChat.module.css";

const PiecePreview = lazy(() => import("./PiecePreview"));
const panel = "min-w-0 rounded-xl bg-surface p-4 sm:p-5 xl:p-6";

export default function SettingsPage() {
  const [tab, setTab] = useState("Themes");
  const [logout, setLogout] = useState<"idle" | "pending" | "failed">("idle");
  const progress = useBuddyProgress(true);
  const access = useAccess();
  const { guest, prompt } = useGuest();
  const path = usePathname();
  const gallery = guest || (path === "/settings/appearance" && access?.limited === false);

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
        {!guest && <button type="button" onClick={logOut} disabled={logout === "pending"}
          className="relative inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-surface px-2.5 text-xs font-semibold text-foreground shadow-(--neo-small) transition-colors max-sm:after:absolute max-sm:after:-inset-y-1 max-sm:after:inset-x-0 hover:text-primary active:shadow-(--neo-inset) disabled:cursor-wait disabled:opacity-60 sm:min-h-11 sm:gap-2 sm:rounded-xl sm:px-4 sm:text-sm">
          <LogOut size={17} className="max-sm:size-3.5" aria-hidden="true" />
          {logout === "pending" ? "Logging out…" : "Log out"}
        </button>}
      </div>
      {logout === "failed" && <p role="alert" className="text-right text-red-400">Couldn’t log out. Please try again.</p>}
      {guest && <p className="rounded-xl bg-surface p-4 text-muted">Guest settings reset when you reload the page. <button className="font-semibold text-primary" onClick={() => prompt("account")}>Log in or sign up</button></p>}
      {guest && <GuestBoardSettings />}
      <div className="flex max-w-sm rounded-2xl p-1.5 shadow-(--neo-inset)" role="group" aria-label="Settings sections">
        {(["Themes", "Buddies"] as const).map(name => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}
            className="relative min-h-11 flex-1 cursor-pointer rounded-xl font-semibold text-muted aria-pressed:bg-(--neo-base) aria-pressed:text-primary aria-pressed:shadow-(--neo-small)">
            {name}<Marker name={name === "Themes" ? "Appearance" : name} />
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
      {tab === "Buddies" ? <BuddySettings {...progress} /> : gallery ? (
        <Suspense fallback={<p role="status">Loading appearance...</p>}>
          <AppearanceGallery {...progress} />
        </Suspense>
      ) : <ThemeSettings {...progress} />}
    </div>
  );
}

function GuestBoardSettings() {
  const mobile = useMediaQuery("(width < 64rem)");
  const [prefs, update] = useBoardPreferences(mobile);
  const { language, setLanguage } = useGuest();
  return <section className={panel}>
    <div className="flex items-center justify-between gap-4">
      <h2 className="font-semibold">Board and play</h2>
      <BoardSettings value={prefs} update={update} mobile={mobile}/>
    </div>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {([["sound", "Board sounds"], ["motion", "Animate moves"], ["legal", "Legal move indicators"], ["coordinates", "Coordinates"]] as const).map(([key,label]) =>
        <label className="flex items-center gap-2" key={key}>
          <input type="checkbox" checked={prefs[key]} className="size-4 accent-primary" onChange={() => update({ ...prefs, [key]: !prefs[key] })}/>{label}
        </label>)}
      <label>Guest language
        <select value={language} onChange={e => setLanguage(e.target.value === "es" ? "es" : "en")} className="ml-2 rounded-lg bg-background p-2">
          <option value="en">English</option><option value="es">Español</option>
        </select>
      </label>
    </div>
    <p className="mt-3 text-xs text-muted">Flip the board in analysis or a local match. Guest language applies to the dashboard and login prompts.</p>
  </section>;
}

const buddies = [
  { name: "ToT", story: "Your original chess clock companion, ready to think through every move with you." },
  ...heroes,
];

function BuddySettings({ hasFullAccess, completed, failed, retry, preferences }: ReturnType<typeof useBuddyProgress>) {
  const fresh = useCollectionVisit(completed !== undefined ? "Buddies" : undefined);
  const saved = useBuddy();
  const { guest } = useGuest();
  const limited = useAccess()?.limited !== false && !guest;
  const active = availableBuddy(buddies.find(b => b.name === saved)?.name ?? "ToT", completed, hasFullAccess, preferences);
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
        const locked = (limited && name !== "ToT") || availableBuddy(name, completed, hasFullAccess, preferences) !== name;
        if (guest && locked) return <Locked key={name} feature="achievements" title={name}>
          <div className="mx-auto grid size-52 place-items-center p-6"><Buddy name={name} mood="idle" /></div>
        </Locked>;
        return <button key={name} disabled={locked} aria-label={name} aria-pressed={active === name}
          aria-describedby={name.replaceAll(" ", "-")} onClick={() => selectBuddy(name)}
          className={panel + " relative flex cursor-pointer flex-col items-center gap-2 text-center shadow-(--neo-small) aria-pressed:ring-2 aria-pressed:ring-primary disabled:cursor-not-allowed"}>
          <span className={"grid size-32 place-items-center " + (locked ? "grayscale" : "")}><Buddy name={name} mood="idle" /></span>
          {!locked && fresh.ids.has("buddy-" + buddyNames.findIndex(n => n === name)) && <NewTag />}
          <strong className="text-base">{name}</strong>
          <span id={name.replaceAll(" ", "-")} className="flex flex-1 flex-col gap-3">
            <span className="text-muted">{story}</span>
            <span className="mt-auto font-semibold text-primary">{locked
              ? preferences?.overrides ? "Locked" : limited ? "🔒 Locked" : completed === undefined && !failed ? "Checking achievement…" : "Locked · Earn The Eternal Pawn achievement"
              : active === name ? "Selected" : "Select"}</span>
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
  const { guest } = useGuest();
  if (guest && locked) return <Locked feature="achievements" title={name + " · Level " + locked}>
    <div className="grid h-full items-center p-3">{children}</div>
  </Locked>;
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

function PieceOptions() {
  const { adaptiveTint, setAdaptiveTint } = useTheme();
  return <button type="button" role="switch" aria-label="Adaptive Piece Tint" aria-describedby="piece-tint-description"
    aria-checked={adaptiveTint} onClick={() => setAdaptiveTint(!adaptiveTint)}
    className="group flex cursor-pointer flex-col gap-2 rounded-xl bg-surface p-3 text-left shadow-(--neo-small) sm:p-4">
    <span className="flex w-full flex-wrap-reverse items-center justify-between gap-2">
      <strong>Adaptive Piece Tint</strong>
      <span className="flex h-6 w-11 shrink-0 items-center rounded-full bg-muted/40 p-1 group-aria-checked:bg-primary">
        <span className="size-4 rounded-full bg-foreground transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-primary-foreground" />
      </span>
    </span>
    <span id="piece-tint-description" className="text-xs text-muted">
      Give pieces a soft, moving porcelain sheen using the colors of your board.
    </span>
  </button>;
}

function AppearanceGallery({ hasFullAccess, completed, failed, retry, preferences }: ReturnType<typeof useBuddyProgress>) {
  const { ready, themePending, boardPending, matchBoard, boardColors, theme, pieceTheme, standardTheme, boardTheme, setBoardTheme, setTheme, setChapterTheme, setPieceTheme } = useTheme();
  const path = usePathname();
  const [section, open] = useState<Section | undefined>(path === "/settings/appearance" ? "Chess pieces" : undefined);
  const mobile = useMediaQuery("(width < 64rem)");
  const [{ palette }] = useBoardPreferences(mobile);
  const previewBoard = { colors: matchBoard ? boardColors : (mobile ? mobilePalettes : palettes)[palette], texture: boardTheme?.texture };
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
        <span className="text-xs text-muted" style={{ visibility: !ready || (i === 0 ? themePending : boardPending) ? "hidden" : "visible" }}>
          {[theme.name, pieceTheme?.name ?? "Standard pieces", boardTheme?.name ?? "Default board"][i]}
        </span>
      </button>)}
    </div>
    {failed && <p role="alert">Could not check rewards. <button className="underline" onClick={retry}>Try again</button></p>}
    {!section && <p className="text-muted">Choose a collection to preview and equip your rewards.</p>}
    {section && ready && <>
      <h2 className="font-semibold">{section}</h2>
      {pieces && <PieceOptions />}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4">
        {chapterThemes.map(option => {
          const last = chapters.find(c => c.number === option.chapter)!.last;
          const id = kind + "-" + option.chapter;
          const unlocked = allowed(preferences, id, hasFullAccess || (completed ?? 0) >= last);
          return <Tile key={id} name={option.name} active={equipped === option} fresh={fresh.ids.has(id)}
            locked={unlocked ? undefined : last}
            choose={() => board ? setBoardTheme(option) : pieces ? setPieceTheme(option) : setChapterTheme(option)}>
            {pieces ? <PiecePreview set={option} {...previewBoard} /> : <Swatch option={option} board={board} />}
          </Tile>;
        })}
        {board && imageBoards.map(option => <Tile key={option.name} name={option.name}
          active={boardTheme === option} choose={() => setBoardTheme(option)}>
          <span aria-hidden className="block aspect-[2/1] w-full overflow-hidden">
            {/* Show the first six files and three ranks of the full board. */}
            <span className="block aspect-square w-[133.333333%]" style={option.surface} />
          </span>
        </Tile>)}
        {board ? <Tile name="Default board" active={!boardTheme} choose={() => setBoardTheme()}>
          <Swatch option={standardTheme} board />
        </Tile> : pieces ? [undefined, ...sets].map(set =>
          <Tile key={set?.name ?? "default"} name={set?.name ?? "Standard pieces"} active={pieceTheme === set} choose={() => setPieceTheme(set)}>
            <PiecePreview set={set} {...previewBoard} />
          </Tile>) : themes.map(option =>
          <Tile key={option.name} name={option.name} active={theme === option} choose={() => setTheme(option)}>
            <Swatch option={option} board={false} />
          </Tile>)}
      </div>
    </>}
      {board && <p className="text-xs text-muted">Board artwork by clarkerubber (<a className="underline" href="/images/board-demo/staunton/LICENSE">MIT</a>) and the lila authors and pirouetti (<a className="underline" href="/images/board-demo/lichess/AGPL-3.0.txt">AGPL-3.0+</a>, <a className="underline" href="/images/board-demo/lichess/boards/credits.txt">sources</a>).</p>}
      {pieces && <p className="text-xs text-muted">Staunton pieces by <a className="underline" href="/images/board-demo/staunton/LICENSE">clarkerubber</a>. Fantasy, Spatial and Celtic by <a className="underline" href="/images/board-demo/lichess/MIT.txt">Maurizio Monge</a>.</p>}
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

function ThemeSettings({ completed, hasFullAccess, failed, retry, preferences }: ReturnType<typeof useBuddyProgress>) {
  const { ready, theme, boardTheme, pieceTheme, setTheme, setChapterTheme, setPieceTheme } = useTheme();
  const limited = useAccess()?.limited !== false;
  const rewards = chapterThemes.map(option => {
    const chapter = chapters.find(c => c.number === option.chapter)!;
    const earned = hasFullAccess || (completed ?? 0) >= chapter.last;
    return {
      option, chapter, locked: limited || !earned,
      themeLocked: limited || !allowed(preferences, "theme-" + option.chapter, earned),
      pieceLocked: limited || !allowed(preferences, "piece-" + option.chapter, earned),
    };
  });
  const chapterNames = rewards.map(r => r.option.name);
  const reward = (name: string) => rewards.find(r => r.option.name === name);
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
            isLocked={name => reward(name)?.themeLocked ?? (limited && themes.findIndex(item => item.name === name) >= FREE_CHOICES)}
            onSelect={name => {
              const standard = themes.find(option => option.name === name);
              if (standard) setTheme(standard);
              else setChapterTheme(reward(name)?.option);
            }} />
        </div>
        <div className="grid min-w-0 gap-2 font-semibold">
          Chess pieces
          <OriginMenu label="Chess pieces" disabled={!ready} value={pieceTheme?.name ?? ""}
            options={["", ...sets.map(set => set.name), ...chapterNames]}
            format={name => name ? describe(name) : "Standard pieces"}
            group={name => !name ? "" : reward(name) ? "Chapter pieces" : "Piece sets"}
            isLocked={name => reward(name)?.pieceLocked ?? (limited && sets.findIndex(set => set.name === name) + 1 >= FREE_CHOICES)}
            onSelect={name => setPieceTheme(sets.find(set => set.name === name) ?? reward(name)?.option)} />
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
        <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
          <span className="text-muted">{boardTheme?.name ?? "Default board"}</span>
          {!limited && <Link href="/settings/appearance" className="font-semibold text-primary">Browse themes, pieces and chessboards</Link>}
        </div>
      </section>
      <section className={panel} aria-labelledby="chapter-themes">
        <h2 id="chapter-themes" className="font-semibold">Chapter themes &amp; pieces</h2>
        {!limited && <p className="mt-1 text-sm text-muted">
          {hasFullAccess ? "Your account includes all chapter themes and pieces." : "Finish a chapter to unlock its board theme and pieces."}{" "}
          Mix any two sets or select a checked option to restore your defaults on this device.
        </p>}
        {failed ? (
          <p role="alert" className="mt-4">Couldn’t check chapter rewards. <button className="text-gold underline"
            onClick={retry}>Try again</button></p>
        ) : !hasFullAccess && completed === undefined ? (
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
