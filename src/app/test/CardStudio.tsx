"use client";

import { useState, type ReactNode } from "react";

import {
  BookOpen, ChevronLeft, ChevronRight, Crosshair,
  Lightbulb, Palette, Swords,
} from "lucide-react";
import type { OpeningSummary } from "@/backend/lib/openings/openingCatalog";
import type { BestAgainstRecommendation } from "@/backend/lib/openings/openingInsights";
import OpeningMiniBoard from "../components/opening/OpeningMiniBoard";
import OpeningTraitRadar from "../components/opening/OpeningTraitRadar";
import { themes } from "../themes";
import { useTheme } from "../useTheme";
import {
  axes, labels, BestAgainstCard, Footer, OpeningCard, Replay, Ring, SideBadge, TraitBars,
} from "../components/opening/CatalogCards";
import card from "../components/opening/CatalogCards.module.css";
import css from "./page.module.css";

type Opening = OpeningSummary & { trapCount: number };
type Side = Opening["primarySide"];
function Picker({ label, options, index, choose }: {
  label: string; options: string[]; index: number; choose: (i: number) => void;
}) {
  return <div className={css.picker}>
    <button aria-label={`Previous ${label}`} onClick={() => choose((index + options.length - 1) % options.length)}>
      <ChevronLeft size={17} />
    </button>
    <select aria-label={`Choose ${label}`} value={index} onChange={e => choose(Number(e.target.value))}>
      {options.map((text, i) => <option value={i} key={text}>{text}</option>)}
    </select>
    <button aria-label={`Next ${label}`} onClick={() => choose((index + 1) % options.length)}>
      <ChevronRight size={17} />
    </button>
  </div>;
}

function Concept({ title, letter, children }: { title: string; letter: string; children: ReactNode }) {
  return <div className={css.concept}>
    <div className={css.caption}><span>{letter}</span>{title}</div>
    {children}
  </div>;
}

function Openings({ opening }: { opening: Opening }) {
  const { name, slug, traits, ecoRange, firstMoves, lineCount, primarySide: side, trapCount, description } = opening;
  const dominant = axes.reduce((best, axis) => traits[axis] > traits[best] ? axis : best);
  const badge = <div className={card.meta}><SideBadge side={side} /><span>{ecoRange}</span></div>;
  const board = <OpeningMiniBoard className={card.board} pgn={firstMoves} orientation={side} />;
  const radar = <OpeningTraitRadar traits={traits} accent={side === "white" ? "gold" : "purple"} className={css.radar} />;
  const counts = <div className={card.counts}>
    <span><BookOpen size={14} />{lineCount} {lineCount === 1 ? "line" : "lines"}</span>
    <span><Swords size={14} />{trapCount} {trapCount === 1 ? "trap" : "traps"}</span>
  </div>;
  const strongest = <b>{labels[dominant]} · {traits[dominant]}%</b>;
  const study = <Footer href={`/openings/${slug}`}>Study this opening</Footer>;

  return <div className={css.grid}>
    <Concept letter="A" title="Compact profile">
      <article className={card.card}>
        <div className={css.identity}>
          {board}
          <div className={card.stack}>{badge}<h3>{name}</h3><code>{firstMoves}</code></div>
        </div>
        <div className={card.row}>{counts}{strongest}</div>
        <p>{description}</p>
        <div className={css.profile}>{radar}<TraitBars traits={traits} /></div>
        {study}
      </article>
    </Concept>
    <Concept letter="B" title="Move replay">
      <OpeningCard opening={opening} trapCount={trapCount} />
    </Concept>
    <Concept letter="C" title="Style dashboard">
      <article className={card.card}>
        <div className={card.row}>{badge}{strongest}</div>
        <h3>{name}</h3>
        <div className={css.pair}>{board}{radar}</div>
        <div className={card.row}><code>{firstMoves}</code>{counts}</div>
        <p>{description}</p>
        <div className={css.dials}>
          {axes.map(axis => <Ring key={axis} label={labels[axis]} value={traits[axis]} />)}
        </div>
        {study}
      </article>
    </Concept>
  </div>;
}

function Responses({ rec, side }: { rec: BestAgainstRecommendation; side: Side }) {
  const [why, setWhy] = useState(false);
  const { opponentOpening, recommendedName, difficulty, pgn, tags, effectiveness, summary, whyUnexpected, playingStyle } = rec;
  const badge = <div className={card.meta}><SideBadge side={side} /><span>{difficulty}</span></div>;
  const target = <small className={card.target}>Against {opponentOpening}</small>;
  const board = <OpeningMiniBoard className={card.board} pgn={pgn} orientation={side} />;
  const score = <Ring value={effectiveness} label="Effective" />;
  const chips = <div className={card.tags}>{tags.map(tag => <span key={tag}>{tag}</span>)}</div>;
  const style = <small className={card.style}><Crosshair size={15} /> {playingStyle}</small>;
  const insight = <div className={card.insight}>
    <strong><Lightbulb size={15} />Why it works</strong>
    <p>{whyUnexpected}</p>
  </div>;
  const explore = <Footer href={`/openings/${rec.recommendedSlug ?? rec.targetSlug}?tab=best-against`}>Explore response</Footer>;

  return <div className={css.grid}>
    <Concept letter="A" title="Matchup summary">
      <BestAgainstCard rec={rec} side={side} />
    </Concept>
    <Concept letter="B" title="Guided sequence">
      <article className={card.card}>
        <div className={card.row}>{badge}<b>{effectiveness}% effective</b></div>
        <div className={card.stack}>{target}<h3>{recommendedName}</h3></div>
        <Replay pgn={pgn} side={side} key={rec.id} />
        {chips}
        <p>{summary}</p>
        {insight}
        {style}
        {explore}
      </article>
    </Concept>
    <Concept letter="C" title="Strategy notes">
      <article className={card.card}>
        <div className={css.focus}>
          {score}
          <div className={card.stack}>{target}<h3>{recommendedName}</h3></div>
        </div>
        <div className={css.identity}>{board}<div className={card.stack}>{badge}<code>{pgn}</code></div></div>
        {style}
        {chips}
        <div className={css.switch} role="group" aria-label="Strategy notes">
          <button aria-pressed={!why} onClick={() => setWhy(false)}>Main idea</button>
          <button aria-pressed={why} onClick={() => setWhy(true)}>Why it works</button>
        </div>
        <p aria-live="polite">{why ? whyUnexpected : summary}</p>
        {explore}
      </article>
    </Concept>
  </div>;
}

export default function CardStudio({ openings, responses }: { openings: Opening[]; responses: BestAgainstRecommendation[] }) {
  const { theme } = useTheme();
  const [palette, setPalette] = useState<string>();
  const [openingIndex, chooseOpening] = useState(0);
  const [responseIndex, chooseResponse] = useState(0);
  const rec = responses[responseIndex];
  const target = openings.find(o => o.slug === rec.targetSlug);
  const side = target?.primarySide === "white" ? "black" : "white";

  return <main className={css.page} data-theme={palette ?? theme.name}>
    <div className={css.container}>
      <header className={css.row}>
        <div>
          <b className={css.eyebrow}>OPENINGS / DESIGN PREVIEW</b>
          <h1>Catalog cards</h1>
          <p>Compare three layouts with the same opening or response.</p>
        </div>
        <label><Palette size={16} />
          <select aria-label="Preview palette" value={palette ?? theme.name} onChange={e => setPalette(e.target.value)}>
            {themes.map(t => <option key={t.name}>{t.name}</option>)}
          </select>
        </label>
      </header>
      <section>
        <div className={css.heading}>
          <h2><BookOpen size={22} />Opening <small>{openings.length}</small></h2>
          <Picker label="opening" options={openings.map(o => o.name)} index={openingIndex} choose={chooseOpening} />
        </div>
        <Openings opening={openings[openingIndex]} />
      </section>
      <section>
        <div className={css.heading}>
          <h2><Swords size={22} />Best Against <small>{responses.length}</small></h2>
          <Picker label="response" options={responses.map(r => r.recommendedName + " · vs " + r.opponentOpening)}
            index={responseIndex} choose={chooseResponse} />
        </div>
        <Responses key={rec.id} rec={rec} side={side} />
      </section>
    </div>
  </main>;
}
