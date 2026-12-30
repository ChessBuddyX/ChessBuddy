"use client";

import { apiFetch } from "@/app/clientRequests";
import { useEffect, useState } from "react";
import { Award, ChevronDown, Crown, Gem, Medal, Trophy } from "lucide-react";
import { allowed, type Overlay } from "@/lib/developer";
import { bots } from "@/lib/bots";
import { medals, type Mastery } from "@/lib/botMastery";
import { LegendaryCard, LegendaryUnlock } from "./LegendaryCard";
import { NewTag } from "./NotificationBadge";

const icons = [Medal, Award, Trophy, Gem, Crown];

export function useMastery(enabled = true) {
  const [data, setData] = useState<Mastery | null>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    apiFetch("/api/games/mastery", { signal: controller.signal, cache: "no-store" })
      .then(async res => {
        if (!res.ok) throw new Error();
        const rows = await res.json();
        if (!Array.isArray(rows)) throw new Error();
        setData(rows);
      })
      .catch(() => { if (!controller.signal.aborted) setData(null); });
    return () => controller.abort();
  }, [enabled]);
  return data;
}

export function EarnedBadges({ stats, game }: { stats?: Mastery[number]; game?: string }) {
  if (!stats?.unlocked.some(id => id && (!game || id === game))) return null;
  return <span className="mt-1 flex flex-wrap items-center gap-1 sm:justify-center">
    {medals.map(({ name, goal, color }, i) => {
      const Icon = icons[i];
      const id = stats.unlocked[i];
      if (!id || (game && game !== id)) return null;
      return <span key={name} title={name + " · " + goal} style={{ color, backgroundColor: color + "18" }}
        className="inline-flex items-center gap-1 rounded-full p-1 text-xs font-bold">
        <Icon size={15} aria-hidden /><span className={game ? "pr-1" : "sr-only"}>{name}</span>
      </span>;
    })}
  </span>;
}

export function MasteryPanel({ index, stats }: { index: number; stats?: Mastery[number] }) {
  const count = stats?.unlocked.filter(Boolean).length ?? 0;
  return <details className="group mt-3 rounded-xl border border-border bg-surface text-xs">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 [&::-webkit-details-marker]:hidden">
      <Trophy className="text-gold" size={16} />
      <strong>{bots[index].name} mastery</strong>
      <span className="ml-auto flex gap-1 max-[360px]:invisible max-[360px]:w-0" aria-hidden>
        {medals.map(({ name, color }, i) => <span key={name} className="h-1.5 w-3 rounded-full bg-white/15 sm:w-7"
          style={{backgroundColor: stats?.unlocked[i] ? color : undefined}} />)}
      </span>
      <span>{stats ? count + "/5" : "—"}</span>
      <ChevronDown size={16} className="transition group-open:rotate-180" />
    </summary>
    <div className="mx-3 grid divide-y divide-border border-t border-border py-1 md:grid-cols-5 md:divide-x md:divide-y-0 md:py-3">
      {medals.map(({ name, goal, target, color }, i) => {
        const Icon = icons[i];
        const earned = !!stats?.unlocked[i];
        return <div key={name} className="grid grid-cols-[1rem_1fr_auto] items-center gap-x-2 py-2 md:flex md:flex-col md:gap-1 md:px-2 md:py-0 md:text-center">
          <Icon size={16} className="row-span-2" style={{ color: earned ? color : "var(--muted)" }} />
          <strong style={{ color: earned ? color : undefined }}>{name}</strong>
          <span className="col-start-2 row-start-2 flex-1 text-muted">{goal}</span>
          <span className="row-span-2 tabular-nums" style={{ color: earned ? color : undefined }}>{earned ? "✓ Earned" : stats ? stats.progress[i] + "/" + target : "—"}</span>
        </div>;
      })}
    </div>
    <p className="px-3 pb-3 text-center text-muted">{stats?.legendaryGame ? "Legendary card earned" : "Earn all five badges to unlock the Legendary card"}</p>
  </details>;
}

export function BotCollection({ awards, preferences, fresh }: {
  awards: Record<string, boolean>; preferences?: Overlay; fresh: ReadonlySet<string>;
}) {
  const data = useMastery();
  const [preview, show] = useState<number | null>(null);
  const legendary = bots.map(({ id }, i) => allowed(preferences, "legendary-" + i, !!data?.[i]?.legendaryGame || (!preferences?.mastery && (id + "-Legendary") in awards)));
  const badges = bots.flatMap((bot, i) => medals.flatMap((medal, j) => {
    const key = bot.id + "-" + medal.name;
    if (!allowed(preferences, bot.id + "-" + j, !!data?.[i]?.unlocked[j] || (!preferences?.mastery && key in awards))) return [];
    const Icon = icons[j];
    return <li key={key} title={medal.goal}
      className="relative flex items-center gap-2 rounded-xl border border-border bg-surface py-3 pl-3 pr-5">
      <Icon size={22} style={{ color: medal.color }} aria-hidden />
      <span className="text-xs text-muted"><strong className="block text-sm text-foreground">{bot.name}</strong>{medal.name}</span>
      {fresh.has(bot.id + "-" + j) && <NewTag />}
    </li>;
  }));
  return <>
  {legendary.some(Boolean) && <section className="space-y-3">
    <h2 className="text-lg font-semibold">Legendary bot cards</h2>
    <div className="flex flex-wrap gap-3">
      {legendary.map((owned, i) => owned && <button key={bots[i].id} className="relative w-[calc(50%-0.375rem)] max-w-40 cursor-pointer transition motion-safe:hover:-translate-y-1"
        onClick={() => show(i)} aria-label={(fresh.has("legendary-" + i) ? "New achievement. " : "") + "Replay " + bots[i].name + " unlock"}>
        <LegendaryCard index={i} />
        {fresh.has("legendary-" + i) && <NewTag />}
      </button>)}
    </div>
    {preview !== null && <LegendaryUnlock index={preview} close={() => show(null)} />}
  </section>}
  {badges.length > 0 && <section className="space-y-3">
    <h2 className="text-lg font-semibold">Bot mastery badges</h2>
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{badges}</ul>
  </section>}
  </>;
}
