import { playerStorage } from "@/app/playerStorage";
import { useState, type ReactNode } from "react";
import {
  Check, ChevronLeft, ChevronRight,
  LockKeyhole, Minus, Pencil, Plus, RotateCcw, X,
} from "lucide-react";
import { Buddy } from "@/app/components/ToTChat";
import { useTheme } from "@/app/useTheme";
import { availableBuddy, selectBuddy, useBuddy } from "@/app/components/useBuddy";
import { setToTSize, useToTSize } from "@/app/components/useToTSize";
import { Piece, sets } from "@/app/components/chess/PieceArt";
import { levels } from "@/app/components/puzzles/village";
import { heroes } from "@/app/warriors/WarriorArt";
import { ChessProfiles, type Site } from "./ChessProfiles";
import s from "./ProfileFlip.module.css";

const pictures = [
  ["Knight", "N", "Regency", "#8662d6"], ["Queen", "Q", "Imperial", "#c26987"],
  ["Rook", "r", "Kyoto", "#62b9b6"], ["Bishop", "B", "Luna", "#387faf"],
  ["King", "k", "Vienna", "#e7b047"], ["Pawn", "P", "Deco", "#62986b"],
  ["Moon knight", "n", "Halo", "#a695da"], ["Tower", "R", "Eclipse", "#c16140"],
  ["Empress", "q", "Art Nouveau", "#7eb8e3"],
] as const;
const buddies = ["ToT", ...heroes.map(hero => hero.name)];

function Picture({ index }: { index: number }) {
  const [, code, style, background] = pictures[index];
  return <span className={s.picture} style={{ backgroundColor: background }}>
    <Piece code={code} set={sets.find(set => set.name === style)!} />
  </span>;
}

function BuddyPicker({ completed, demo }: { completed: number; demo: boolean }) {
  const saved = useBuddy();
  const savedSize = useToTSize();
  const [sample, setSample] = useState("Ember Fox");
  const [sampleSize, setSampleSize] = useState(100);
  const { preferences } = useTheme();
  const selected = demo ? sample : availableBuddy(buddies.includes(saved) ? saved : "ToT", completed, preferences) || "ToT";
  const size = demo ? sampleSize : savedSize;
  const resize = demo ? setSampleSize : setToTSize;
  const [pending, preview] = useState<string>();
  const candidate = pending ?? selected;
  const [sizing, showSize] = useState<"hover" | "open" | null>(null);
  const locked = (name: string) => availableBuddy(name, completed, demo ? undefined : preferences) !== name;
  function cycle(step: number) {
    preview(buddies[(buddies.indexOf(candidate) + step + buddies.length) % buddies.length]);
  }
  return <div className={s.picker}>
    <div className={s.sizeEditor}
      onPointerEnter={e => { if (e.pointerType === "mouse" && !sizing) showSize("hover"); }}
      onPointerLeave={() => { if (sizing === "hover") showSize(null); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) showSize(null); }}
      onKeyDown={e => {
        if (e.key === "Escape") {
          e.currentTarget.querySelector("button")?.focus();
          showSize(null);
        }
      }}>
      <button className={s.icon} aria-label="Edit buddy size" aria-expanded={!!sizing}
        onClick={() => showSize(sizing === "open" ? null : "open")}>
        <Pencil size={15} aria-hidden="true" />
      </button>
      {sizing && <div className={s.sizeControls}>
        <button disabled={size <= 100} onClick={() => resize(size - 5)} aria-label="Decrease buddy size"><Minus size={15} /></button>
        <input type="range" aria-label="Buddy size" min={Math.min(size, 100)} max={200} step={5} value={size}
          aria-valuetext={size + "%"} onChange={e => resize(e.target.valueAsNumber)} />
        <button disabled={size >= 200} onClick={() => resize(size + 5)} aria-label="Increase buddy size"><Plus size={15} /></button>
        <button aria-label="Reset to 100%" onClick={() => resize(100)}><RotateCcw size={14} /></button>
      </div>}
    </div>
    <div className={s.carousel}>
      <button className={s.icon} onClick={() => cycle(-1)} aria-label="Previous buddy"><ChevronLeft size={17} /></button>
      <div className={s.stage} data-locked={locked(candidate)}>
        <div style={{ width: size * .56, height: size * .56 }}><Buddy name={candidate} mood="idle" /></div>
        {locked(candidate) && <LockKeyhole size={17} />}
      </div>
      <button className={s.icon} onClick={() => cycle(1)} aria-label="Next buddy"><ChevronRight size={17} /></button>
    </div>
    <div className={s.selection} aria-live="polite">
      <strong>{candidate}</strong>
      {locked(candidate) ? <small><LockKeyhole size={13} />{preferences?.overrides ? "Locked" : "Finish level " + levels.length}</small>
        : candidate === selected ? <small><Check size={14} />Selected</small>
        : <button className={s.textButton} onClick={() => {
          if (demo) setSample(candidate);
          else selectBuddy(candidate);
          preview(undefined);
        }}>Use this buddy</button>}
    </div>
  </div>;
}

export default function ProfileFlip({ username, completed, identity, progress }: {
  username?: string; completed: number; identity: ReactNode; progress: ReactNode;
}) {
  const storageKey = username ? "chessbuddy.profile." + username + "." : undefined;
  const [back, flip] = useState(false);
  const [picture, setPicture] = useState(() => {
    if (!storageKey) return 0;
    try {
      const index = Number(playerStorage.getItem(storageKey + "picture"));
      return pictures[index] ? index : 0;
    } catch { return 0; }
  });
  function choosePicture(index: number) {
    setPicture(index);
    showPictures(false);
    if (storageKey) {
      try { playerStorage.setItem(storageKey + "picture", String(index)); }
      catch { /* Keep the selection for this visit. */ }
    }
  }
  const [picking, showPictures] = useState(false);
  const [editing, edit] = useState<Site>();

  return <aside aria-label={username ? "Player profile" : "Sample player profile"} className={s.shell} data-back={back}>
    <button type="button" className={s.flip} aria-label={back ? "Flip to profile" : "Flip to buddy"}
      onClick={() => flip(value => !value)} />
    <div className={s.deck}>
      <div className={s.front} inert={back}>
        {!editing && (picking ? <div className={s.pictures}>
          <div className={s.row}>
            <strong>Profile picture</strong>
            <button className={s.icon} aria-label="Cancel picture selection" onClick={() => showPictures(false)}><X size={15} /></button>
          </div>
          <div className={s.gallery}>
            {pictures.map(([name], index) => <button key={name} aria-label={name} aria-pressed={index === picture}
              onClick={() => choosePicture(index)}><Picture index={index} /></button>)}
          </div>
          {identity}
        </div> : <>
          <button className={s.change} aria-label="Change profile picture" onClick={() => showPictures(true)}>
            <Picture index={picture} /><span><Pencil size={15} /></span>
          </button>
          {identity}
        </>)}
        <div hidden={picking} className={s.profiles}>
          <ChessProfiles editing={editing} edit={edit} storageKey={storageKey && storageKey + "accounts"} />
        </div>
      </div>
      <div className={s.back} inert={!back}>
        <BuddyPicker completed={completed} demo={!username} />
        {identity}
        {progress}
      </div>
    </div>
  </aside>;
}
