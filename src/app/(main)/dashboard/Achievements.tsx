"use client";

import { allowed, type Overlay } from "@/lib/developer";
import { useState } from "react";
import { BotCollection } from "@/app/components/BotMastery";
import { useAchievementVisit } from "@/app/components/AchievementNotices";
import { NewTag } from "@/app/components/NotificationBadge";
import Link from "next/link";
import { ArrowRight, Award, GalleryVerticalEnd, Lock, MapPinned, RotateCcw } from "lucide-react";
import { CardDialog, ChapterBadge, VillageCard } from "@/app/components/puzzles/VillageCard";
import { MythicCard, PawnJourney } from "@/app/components/puzzles/EternalPawn";
import { ChapterReward } from "@/app/components/chess/ChapterReward";
import { chapters, levelRewards, levels, type Achievement } from "@/app/components/puzzles/village";

export default function Achievements({ completed, preferences }: { completed: number; preferences?: Overlay }) {
  const [selected, setSelected] = useState<Achievement | null>(null);
  const [replay, setReplay] = useState(0);
  const fresh = useAchievementVisit();
  const cleared = preferences?.completed ?? Math.max(completed, fresh.completed);
  const next = levels[cleared];
  const earned = levels.flatMap(level => levelRewards(level).filter(item =>
    allowed(preferences, item.kind === "card" ? "house-" + level.number : item.kind === "badge"
      ? "badge-" + item.chapter.number : "mythic", level.number <= cleared)));
  const cards = earned.filter(reward => reward.kind === "card").reverse();
  const badges = earned.filter(reward => reward.kind === "badge");
  const mythic = earned.find(reward => reward.kind === "mythic");
  const newMythic = fresh.ids.has("mythic");

  return (
    <div className="space-y-6">
    <BotCollection preferences={preferences} awards={fresh.bots} fresh={fresh.ids} />
    <section className="space-y-6" aria-labelledby="collection-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="collection-title" className="text-lg font-semibold">Village collection</h2>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <span className="flex items-center gap-1.5"><GalleryVerticalEnd size={17} className="text-purple" />{cards.length} / {levels.length} level cards</span>
            <span className="flex items-center gap-1.5"><Award size={17} className="text-gold" />{badges.length} / {chapters.length} chapter badges</span>
          </div>
        </div>
        <div className="ml-auto flex w-full flex-wrap items-center gap-4 text-sm sm:w-auto">
          <Link href="/settings" className="font-semibold text-purple">Themes &amp; pieces</Link>
          <Link href="/puzzles?tab=practice" className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground">
            <MapPinned size={15} /> {next ? "Continue practice" : "Revisit the village"}
          </Link>
        </div>
      </div>
      <div className={mythic ? "grid items-stretch gap-4 md:grid-cols-[minmax(0,1fr)_17rem]" : ""}>
        <section className="grid content-center gap-4 rounded-2xl border border-border bg-surface p-4 text-center sm:p-6">
          <h3 className="text-lg font-semibold">The Eternal Pawn</h3>
          <PawnJourney completed={cleared} />
          <p className="text-xs text-muted">{mythic
            ? "Open your Mythic card to replay the promotion."
            : "Carry the pawn through all five chapters to earn its Mythic card."}</p>
        </section>
        {mythic && (
          <button type="button" aria-haspopup="dialog" aria-label={(newMythic ? "New achievement. " : "") + "Replay The Eternal Pawn promotion"}
            onClick={() => setSelected(mythic)} className="relative w-full max-w-68 cursor-pointer justify-self-center rounded-2xl">
            <MythicCard />
            {newMythic && <NewTag />}
          </button>
        )}
      </div>
      <section className="space-y-4">
        <h3 className="font-semibold">Chapter badges</h3>
        <div className="grid grid-cols-3 gap-x-2 gap-y-4 rounded-2xl border border-border bg-surface px-2 py-5 sm:grid-cols-5 sm:gap-4">
          {chapters.map(chapter => {
            const badge = badges.find(b => b.chapter === chapter);
            const isNew = badge && fresh.ids.has("badge-" + chapter.number);
            return (
              <button key={chapter.number} type="button" aria-haspopup="dialog" disabled={!badge}
                aria-label={badge ? `${isNew ? "New " : ""}Chapter ${chapter.number} badge, conquered ${chapter.title}` : `${chapter.title} badge unlocks after Level ${chapter.last}`}
                className="flex flex-col items-center gap-1 rounded-xl text-center enabled:cursor-pointer disabled:text-muted"
                onClick={() => badge && setSelected(badge)}>
                <span className="relative w-full max-w-28"><ChapterBadge chapter={chapter} locked={!badge} />{isNew && <NewTag />}</span>
                <strong className="text-xs font-semibold text-balance sm:text-sm">{chapter.title}</strong>
                <span className={badge ? "text-xs text-gold" : "flex items-center gap-1 text-xs"}>
                  {badge ? "Conquered" : <><Lock size={11} /> Level {chapter.last}</>}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <div>
        <h3 className="font-semibold">Level cards</h3>
        {next && <p className="mt-2 text-sm text-muted">Next card · Clear all 10 houses of Level {next.number}, {next.name}.</p>}
      </div>
      {!cards.length && (
        <div className="mx-auto max-w-56 space-y-4 text-center">
          <VillageCard level={levels[0]} rarity="Unlocked" gallery />
          <p className="text-sm leading-relaxed text-muted">Earn a house card for each level and a badge for each chapter.</p>
        </div>
      )}
      {chapters.slice().reverse().map((chapter) => {
        const group = cards.filter(({ level }) => level.chapter === chapter);
        if (!group.length) return null;
        return (
          <section key={chapter.number} className="space-y-4">
            <h4 className="text-sm font-semibold text-muted">Chapter {chapter.number} · {chapter.title}</h4>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] sm:gap-4">
              {group.map(card => (
                <button key={card.level.number} type="button" className="relative cursor-pointer rounded-2xl"
                  aria-haspopup="dialog" onClick={() => setSelected(card)}>
                  <VillageCard level={card.level} rarity="Common" gallery />
                  {fresh.ids.has("house-" + card.level.number) && <NewTag />}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {selected && (
        <CardDialog title={selected.kind === "mythic" ? "Pawn promotion" : selected.kind === "badge"
          ? `Conquered ${selected.chapter.title}` : `Chapter ${selected.level.chapter.number} · ${selected.level.chapter.title}`}
          onDismiss={() => setSelected(null)}>
          <div className="mt-4 space-y-4">
            {selected.kind === "mythic" && <>
              <MythicCard key={replay} animate />
              <button type="button" onClick={() => setReplay(value => value + 1)}
                className="inline-flex cursor-pointer items-center gap-2 font-semibold text-gold motion-reduce:hidden">
                <RotateCcw size={15} /> Replay promotion
              </button>
            </>}
            {selected.kind === "badge" && <>
              <ChapterBadge chapter={selected.chapter} />
              <p className="text-sm leading-relaxed text-muted">{selected.chapter.achievement}</p>
              <ChapterReward chapter={selected.chapter} compact />
            </>}
            {selected.kind === "card" && <>
              <VillageCard level={selected.level} rarity="Common" />
              <p className="text-sm leading-relaxed text-muted">“{selected.level.lore}”</p>
            </>}
            {selected.kind !== "mythic" && (
              <Link className="inline-flex items-center justify-center gap-2 font-semibold text-gold"
                href={`/puzzles?tab=practice&level=${selected.kind === "card" ? selected.level.number : selected.chapter.first}`}
                onClick={() => setSelected(null)}>
                {selected.kind === "card" ? "Revisit level" : "Revisit chapter"} <ArrowRight size={16} />
              </Link>
            )}
          </div>
        </CardDialog>
      )}
    </section>
    </div>
  );
}
