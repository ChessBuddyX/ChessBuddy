"use client";

import Link from "next/link";
import { useTheme } from "@/app/useTheme";
import { allowed } from "@/lib/developer";
import { useEffect, useState } from "react";
import { ArrowRight, Award } from "lucide-react";
import { achievementsHref, levelRewards, levels } from "./village";
import { CardDialog, ChapterBadge, VillageCard } from "./VillageCard";
import { MythicCard, PawnToken } from "./EternalPawn";
import { ChapterReward } from "../chess/ChapterReward";
import { boardReaction, useToTReaction } from "../useToTReaction";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import styles from "./VillageCard.module.css";

export default function LevelUnlock({ completed, rating, attempts = 0, hints, finalPosition, onDismiss }: {
  completed: number;
  rating: number;
  attempts?: number;
  hints?: number;
  finalPosition?: string;
  onDismiss: () => void;
}) {
  const next = levels[completed];
  const cleared = levels[completed - 1];
  const { preferences } = useTheme();
  const rewards = cleared ? levelRewards(cleared).filter(item => allowed(preferences, item.kind === "card"
    ? "house-" + completed : item.kind === "badge" ? "badge-" + cleared.chapter.number : "mythic", true)) : [];
  const enteringChapter = next && next.number === next.chapter.first;
  const mate = !!cleared && boardReaction(undefined, finalPosition) === "checkmate";
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [showMate, setShowMate] = useState(mate);
  useToTReaction(undefined, showMate && !reducedMotion ? finalPosition : undefined, !!cleared);
  useEffect(() => {
    if (!showMate || reducedMotion) return;
    const timer = setTimeout(() => setShowMate(false), 1050);
    return () => clearTimeout(timer);
  }, [showMate, reducedMotion]);
  const praise = !next ? "All 260 houses! Your pawn has become a queen."
    : attempts > 1 ? "You kept looking and found the winning line!"
    : attempts === 1 && !hints ? "First try at the last house. Beautiful finish!"
    : cleared && completed === cleared.chapter.last ? "A new badge, board and pieces are yours!"
    : "You lit every window in this village!";

  return (
    <CardDialog
      title={next ? `Level ${next.number} unlocked` : "Puzzle Village conquered"}
      onDismiss={onDismiss}
      wide={!!cleared}
    >
      {cleared && (
        <div className="mt-1 flex items-center justify-center gap-2 text-left">
          <div className="size-16 shrink-0" data-tot-reward="" />
          <div className="text-xs leading-relaxed sm:text-sm">
            <p className="font-semibold"><span className="text-gold">ToT · </span>{mate && "Checkmate! "}{praise}</p>
            <p className="text-muted">Level {completed} complete · <span className="max-sm:hidden">10 of 10 houses · </span>Rating {rating}</p>
          </div>
        </div>
      )}
      <div className={styles.unlock} data-chapter-end={!!cleared && enteringChapter}>
        {next && <VillageCard level={next} rarity="Unlocked" reveal />}
        {rewards.some(reward => reward.kind === "mythic") && <MythicCard animate />}
        <div className={styles.summary}>
          {next && (
            <div className="flex items-center justify-center gap-2">
              {enteringChapter && <div className="size-12 shrink-0"><PawnToken chapter={next.chapter} /></div>}
              <div className={enteringChapter ? "text-left" : undefined}>
                <h3>Chapter {next.chapter.number} · {next.chapter.title}</h3>
                {enteringChapter && <p><strong>{next.chapter.pawn}</strong></p>}
                <p>“{next.lore}”</p>
              </div>
            </div>
          )}
          {rewards.map(reward => {
            if (reward.kind === "card") return <VillageCard key="card" level={reward.level} rarity="Common" compact />;
            if (reward.kind === "badge") return <ChapterBadge key="badge" chapter={reward.chapter} compact />;
            return null;
          })}
          {cleared && completed === cleared.chapter.last && <ChapterReward chapter={cleared.chapter} compact />}
          <div className={styles.actions}>
            <button className={styles.action} type="button" onClick={onDismiss}>
              {next ? `Enter Level ${next.number}` : "Village"} <ArrowRight size={16} />
            </button>
            {cleared && <Link className={styles.collectionLink} href={achievementsHref} onClick={onDismiss}>
              <Award size={17} /> Achievements
            </Link>}
          </div>
        </div>
      </div>
    </CardDialog>
  );
}
