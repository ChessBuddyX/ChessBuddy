"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Timer, Zap, Clock3, Swords, Infinity as Unlimited } from "lucide-react";
import { bots, minutes, type Format, type Setup, type Side } from "@/lib/bots";
import { useBoardPreferences } from "@/app/components/chess/BoardSettings";
import { playBotStartSound } from "@/app/hooks/chess/useMoveSound";
import Portrait from "./Portrait";
import Match from "./Match";
import { MasteryPanel, useMastery } from "@/app/components/BotMastery";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { Crown } from "lucide-react";
import { nextGreeting } from "./reactions";

const formats = [
  { key: "rapid", icon: Timer }, { key: "blitz", icon: Zap }, { key: "bullet", icon: Clock3 },
  { key: "untimed", icon: Unlimited },
] as const;
const choice = "rounded-lg border border-border bg-surface p-1.5 text-xs sm:p-2 hover:border-purple/70 aria-pressed:border-gold aria-pressed:bg-gold/10 aria-pressed:text-gold";

export function MatchOptions({ format, side, setFormat, setSide }: {
  format: Format; side: Side | "random"; setFormat: (value: Format) => void; setSide: (value: Side | "random") => void;
}) {
  return (
    <div className="mt-3 grid gap-3 sm:mt-5 md:grid-cols-[4fr_3fr] md:gap-6">
      <fieldset><legend className="mb-1.5 text-xs font-semibold sm:text-sm">Time per side</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {formats.map(({key, icon: Icon}) => <button key={key} aria-pressed={format === key}
            className={choice + " capitalize"} onClick={() => setFormat(key)}>
            <Icon className="mx-auto mb-0.5" size={15} />{key === "untimed" ? "No Timer" : key}
            <span className="block text-[10px] normal-case text-muted">{key === "untimed" ? "Unlimited" : minutes[key] + " min"}</span>
          </button>)}
        </div>
      </fieldset>
      <fieldset><legend className="mb-1.5 text-xs font-semibold sm:text-sm">Play as</legend>
        <div className="grid grid-cols-3 gap-2">
          {(["white", "random", "black"] as const).map((color,i) => <button key={color} aria-pressed={side === color}
            className={choice + " capitalize"} onClick={() => setSide(color)}>
            <span aria-hidden className="block font-serif text-lg leading-5 sm:leading-8">{["♔","◐","♚"][i]}</span>{color}
          </button>)}
        </div>
      </fieldset>
    </div>
  );
}

export default function Computer({ portraits }: { portraits: string[] }) {
  const [bot, choose] = useState(0);
  const [format, setFormat] = useState<Format>("rapid");
  const [side, setSide] = useState<Side | "random">("white");
  const [match, setMatch] = useState<(Setup & { id: string; started: number; opening: string }) | null>(null);
  const { guest } = useGuest();
  const [prefs] = useBoardPreferences(false);
  const mastery = useMastery(!match && !guest);
  // Cleanup from the previous board must not discard a newly started rematch.
  const leave = useCallback(() => setMatch(current => current === match ? null : current), [match]);
  function start() {
    window.scrollTo({ top: 0, behavior: "instant" });
    setMatch({ bot, format, id: crypto.randomUUID(), started: Date.now(), opening: nextGreeting(bot),
      side: side === "random" ? Math.random() < .5 ? "white" : "black" : side });
    if (prefs.sound) playBotStartSound();
  }
  if (guest) return null;
  if (match) return <Match key={match.id} setup={match} source={portraits[match.bot]} leave={leave} rematch={start} />;
  return <div className="mx-auto max-w-4xl px-3 py-3 sm:px-8 sm:py-7">
    <div className="flex items-center gap-2">
      <Link className="-ml-2 grid size-9 place-items-center rounded-lg text-muted hover:text-gold lg:hidden" href="/play" aria-label="Back to Play">
        <ArrowLeft size={20} />
      </Link>
      <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Play Computer</h1>
    </div>
    <div className="mb-3 mt-1 flex flex-wrap justify-between gap-2 text-xs sm:text-sm">
      <p className="text-muted">Choose your opponent. Ratings are estimates.</p>
      <Link href="/play/custom" className="font-semibold text-gold">Custom bots</Link>
    </div>
    <div className="grid gap-1.5 sm:grid-cols-5 sm:gap-3">
      {bots.map((item, i) => <button key={item.name} aria-pressed={bot === i} onClick={() => choose(i)}
        className={choice + " relative flex items-center gap-2 px-3 text-left sm:flex-col sm:gap-1.5 sm:py-2.5 sm:text-center"}>
        <Portrait index={i} className="size-8 shrink-0 sm:h-auto sm:w-4/5 sm:max-w-20 sm:aspect-square" />
        <span className="flex-1 sm:flex-auto"><strong className="block text-sm sm:text-[clamp(0.72rem,1.75vw,1rem)]">{item.name}</strong>
          <span className="text-[11px] text-muted sm:text-xs">{item.style}</span>
          </span>
        {mastery?.[i]?.legendaryGame && <Crown size={15} className="fill-gold text-gold sm:absolute sm:right-1.5 sm:top-1.5" aria-label="Mastered" />}
        <span className="rounded-full px-3 py-1 font-bold tabular-nums" style={{ backgroundColor: item.color + "21", color: item.color }}>{item.rating}</span>
      </button>)}
    </div>
    {mastery === null ? <p className="text-xs text-muted">Couldn’t load mastery.</p> : <MasteryPanel index={bot} stats={mastery?.[bot]} />}
    <MatchOptions format={format} side={side} setFormat={setFormat} setSide={setSide} />
    <button onClick={start} className="mx-auto mt-4 flex w-fit max-w-full items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3 text-sm font-bold text-primary-foreground hover:brightness-110">
      <Swords size={19} /> Play against {bots[bot].name}
    </button>
  </div>;
}
