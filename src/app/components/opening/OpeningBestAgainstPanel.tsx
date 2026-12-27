"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import {
  ALL_RECOMMENDATION_TAGS,
  type BestAgainstRecommendation,
  type RecommendationTag,
} from "@/backend/lib/openings/openingInsights";
import OpeningMiniBoard from "./OpeningMiniBoard";
import css from "./OpeningPanels.module.css";

interface OpeningBestAgainstPanelProps {
  openingName: string;
  orientation: "white" | "black";
  recommendations: BestAgainstRecommendation[];
  onPracticeLine: (rec: BestAgainstRecommendation) => void;
}

export default function OpeningBestAgainstPanel({
  openingName, orientation, recommendations, onPracticeLine,
}: OpeningBestAgainstPanelProps) {
  const [tag, setTag] = useState<RecommendationTag | "all">("all");
  const [index, setIndex] = useState(0);
  const filtered = recommendations.filter(r => tag === "all" || r.tags.includes(tag));
  const rec = filtered[index];

  return (
    <div className={css.panel}>
      <label className={css.row}>
        <strong>Against {openingName}</strong>
        <select aria-label="Filter counters by tag" value={tag} onChange={event => {
          setTag(event.target.value as typeof tag);
          setIndex(0);
        }}>
          <option value="all">All ({recommendations.length})</option>
          {ALL_RECOMMENDATION_TAGS.map(t => {
            const count = recommendations.filter(r => r.tags.includes(t)).length;
            return count ? <option key={t} value={t}>{t} ({count})</option> : null;
          })}
        </select>
      </label>
      {rec ? <>
        <div className={css.row}>
          <h3 aria-live="polite">{rec.recommendedName}</h3>
          <div className={css.pager}>
            <button aria-label="Previous counter" disabled={filtered.length < 2}
              onClick={() => setIndex((index + filtered.length - 1) % filtered.length)}><ChevronLeft size={17} /></button>
            {index + 1} / {filtered.length}
            <button aria-label="Next counter" disabled={filtered.length < 2}
              onClick={() => setIndex((index + 1) % filtered.length)}><ChevronRight size={17} /></button>
          </div>
        </div>
        <OpeningMiniBoard className={css.board} orientation={orientation} pgn={rec.pgn} />
        <div className={css.row}><small>{rec.difficulty}</small><b>{rec.effectiveness}% effective</b></div>
        <code className={css.well}>{rec.pgn}</code>
        <button className={css.practice} onClick={() => onPracticeLine(rec)}>
          <Play size={15} /> Practice on board
        </button>
        <div className={css.stack}>
          <strong>{rec.tags.join(" · ")}</strong>
          <small>{rec.playingStyle}</small>
          <p>{rec.summary}</p>
          <p><b>Why it works</b> · {rec.whyUnexpected}</p>
        </div>
      </> : <p>No counters available for this selection.</p>}
    </div>
  );
}
