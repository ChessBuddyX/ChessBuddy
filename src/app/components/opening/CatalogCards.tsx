"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import {
  ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Crosshair,
  Lightbulb, LockKeyhole, Swords,
} from "lucide-react";
import type { OpeningSummary, OpeningTraitScores } from "@/backend/lib/openings/openingCatalog";
import type { BestAgainstRecommendation } from "@/backend/lib/openings/openingInsights";
import OpeningMiniBoard from "./OpeningMiniBoard";
import css from "./CatalogCards.module.css";

type Side = OpeningSummary["primarySide"];
export const labels: Record<keyof OpeningTraitScores, string> = {
  positional: "Positional", tactical: "Tactical", aggressive: "Aggressive",
  defensive: "Defensive", basic: "Accessible", theory: "Theoretical",
};
export const axes = Object.keys(labels) as (keyof OpeningTraitScores)[];

export function SideBadge({ side }: { side: Side }) {
  return <span className={css.side} data-side={side}>{side}</span>;
}

export function Footer({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} prefetch={false} className={css.footer}>
    {children}<span><ArrowUpRight size={17} /></span>
  </Link>;
}

export function Ring({ value, label }: { value: number; label: string }) {
  return <div className={css.gauge}>
    <div className={css.ring} style={{ background: `conic-gradient(var(--accent) ${value}%, var(--track) 0)` }}>
      <strong>{value}%</strong>
    </div>
    <small>{label}</small>
  </div>;
}

export function Replay({ pgn, side }: { pgn: string; side: Side }) {
  const moves = useMemo(() => {
    const game = new Chess();
    game.loadPgn(pgn);
    return game.history().map((san, i) => i % 2 ? san : `${i / 2 + 1}. ${san}`);
  }, [pgn]);
  const [ply, setPly] = useState(moves.length);

  return <div className={css.replay}>
    <OpeningMiniBoard className={css.largeBoard} pgn={moves.slice(0, ply).join(" ")} orientation={side} />
    <div className={css.transport}>
      <div className={css.moves} role="group" aria-label="Jump to move">
        {moves.map((move, i) => <button type="button" key={i} aria-pressed={ply === i + 1} onClick={() => setPly(i + 1)}>
          {move}
        </button>)}
      </div>
      <div className={css.controls}>
        <button type="button" aria-label="Previous move" disabled={!ply} onClick={() => setPly(ply - 1)}><ChevronLeft size={15} /></button>
        <small aria-live="polite">{ply}/{moves.length}</small>
        <button type="button" aria-label="Next move" disabled={ply === moves.length} onClick={() => setPly(ply + 1)}><ChevronRight size={15} /></button>
      </div>
    </div>
  </div>;
}

export function TraitBars({ traits }: { traits: OpeningTraitScores }) {
  return <div className={css.bars}>
    {axes.map(axis => <div key={axis}>
      <div className={css.row}><small>{labels[axis]}</small><b>{traits[axis]}%</b></div>
      <div className={css.track}><span style={{ width: traits[axis] + "%" }} /></div>
    </div>)}
  </div>;
}

export function LockedOpening({ name, pending }: { name: string; pending: boolean }) {
  if (pending) return <article className={css.card} aria-busy="true">
    <h3>{name}</h3>
    <div className="flex-1 animate-pulse rounded-2xl bg-background/50 py-10" />
  </article>;
  return <article className={css.card} aria-label={name + ", locked"}>
    <h3>{name}</h3>
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-background/50 py-10 text-muted">
      <LockKeyhole size={24} />
      <strong>Opening locked</strong>
    </div>
  </article>;
}

export function OpeningCard({ opening, trapCount }: { opening: OpeningSummary; trapCount: number }) {
  const { name, slug, traits, ecoRange, firstMoves, lineCount, primarySide: side, description } = opening;
  const dominant = axes.reduce((best, axis) => traits[axis] > traits[best] ? axis : best);
  const badge = <div className={css.meta}><SideBadge side={side} /><span>{ecoRange}</span></div>;
  const counts = <div className={css.counts}>
    <span><BookOpen size={14} />{lineCount} {lineCount === 1 ? "line" : "lines"}</span>
    <span><Swords size={14} />{trapCount} {trapCount === 1 ? "trap" : "traps"}</span>
  </div>;
  const strongest = <b>{labels[dominant]} · {traits[dominant]}%</b>;
  return (
    <article className={`${css.card} ${css.opening}`} aria-label={name}>
      <div className={css.row}>{badge}{counts}</div>
      <h3>{name}</h3>
      <Replay pgn={firstMoves} side={side} key={slug} />
      <p>{description}</p>
      <div className={css.row}><small>Leading trait</small>{strongest}</div>
      <TraitBars traits={traits} />
      <Footer href={`/openings/${slug}`}>Study this opening</Footer>
    </article>
  );
}

export function BestAgainstCard({ rec, side }: { rec: BestAgainstRecommendation; side: Side }) {
  const { opponentOpening, recommendedName, difficulty, pgn, tags, effectiveness, summary, whyUnexpected, playingStyle } = rec;
  return (
    <article className={css.card} aria-label={recommendedName}>
      <div className={css.match}>
        <OpeningMiniBoard className={css.board} pgn={pgn} orientation={side} />
        <div className={css.stack}>
          <div className={css.meta}><SideBadge side={side} /><span>{difficulty}</span></div>
          <small className={css.target}>Against {opponentOpening}</small>
        </div>
        <Ring value={effectiveness} label="Effective" />
      </div>
      <h3>{recommendedName}</h3>
      <code className={css.notation}>{pgn}</code>
      <div className={css.tags}>{tags.map(tag => <span key={tag}>{tag}</span>)}</div>
      <p>{summary}</p>
      <div className={css.insight}>
        <strong><Lightbulb size={15} />Why it works</strong>
        <p>{whyUnexpected}</p>
      </div>
      <small className={css.style}><Crosshair size={15} /> {playingStyle}</small>
      <Footer href={`/openings/${rec.recommendedSlug ?? rec.targetSlug}?tab=best-against`}>Explore response</Footer>
    </article>
  );
}
