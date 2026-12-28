"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Timer, Zap, Clock3, Swords, Infinity as Unlimited } from "lucide-react";
import { bots, minutes, type Format, type Setup, type Side } from "@/lib/bots";
import Portrait from "./Portrait";
import Match from "./Match";

const formats = [
  { key: "rapid", icon: Timer }, { key: "blitz", icon: Zap }, { key: "bullet", icon: Clock3 },
  { key: "untimed", icon: Unlimited },
] as const;
const choice = "rounded-lg border border-border bg-surface p-1.5 text-xs sm:p-2 hover:border-purple/70 aria-pressed:border-gold aria-pressed:bg-gold/10 aria-pressed:text-gold";

export default function Computer() {
  const [bot, choose] = useState(0);
  const [format, setFormat] = useState<Format>("rapid");
  const [side, setSide] = useState<Side | "random">("white");
  const [match, setMatch] = useState<(Setup & { id: string; started: number }) | null>(null);
  const leave = useCallback(() => setMatch(null), []);
  function start() {
    window.scrollTo({ top: 0, behavior: "instant" });
    setMatch({ bot, format, id: crypto.randomUUID(), started: Date.now(),
      side: side === "random" ? Math.random() < .5 ? "white" : "black" : side });
  }
  if (match) return <Match key={match.id} setup={match} leave={leave} rematch={start} />;
  return <div className="mx-auto max-w-4xl px-3 py-3 sm:px-8 sm:py-7">
    <Link className="inline-flex items-center gap-2 text-sm text-muted hover:text-gold lg:hidden" href="/play"><ArrowLeft size={16} /> Play</Link>
    <h1 className="mt-1 text-xl sm:text-3xl font-bold tracking-tight lg:mt-0">Play Computer</h1>
    <p className="mb-3 mt-1 text-xs sm:mb-5 sm:text-sm text-muted">Choose your opponent. Ratings are estimates.</p>
    <div className="grid gap-1.5 sm:grid-cols-5 sm:gap-3">
      {bots.map((item, i) => <button key={item.name} aria-pressed={bot === i} onClick={() => choose(i)}
        className={choice + " flex items-center gap-2 px-3 text-left sm:flex-col sm:py-3 sm:text-center"}>
        <Portrait index={i} className="size-8 shrink-0 sm:h-auto sm:w-full sm:max-w-28 sm:aspect-square" />
        <span className="flex-1 sm:flex-auto"><strong className="block text-sm sm:text-base">{item.name}</strong>
          <span className="text-[11px] text-muted sm:text-xs">{item.style}</span></span>
        <span className="rounded-full px-3 py-1 font-bold tabular-nums" style={{ backgroundColor: item.color + "21", color: item.color }}>{item.rating}</span>
      </button>)}
    </div>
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
    <button onClick={start} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gold p-3 text-sm font-bold text-primary-foreground hover:brightness-110">
      <Swords size={19} /> Play against {bots[bot].name}
    </button>
  </div>;
}
