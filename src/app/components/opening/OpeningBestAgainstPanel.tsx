"use client";

import OriginMenu from "@/app/components/OriginMenu";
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
      <div className={css.row}>
        <strong>Against {openingName}</strong>
        <OriginMenu<typeof tag> label="Filter counters by tag" value={tag} className="min-w-0 max-w-[48%]"
          options={["all", ...ALL_RECOMMENDATION_TAGS.filter(t => recommendations.some(r => r.tags.includes(t)))]}
          format={t => t === "all" ? `All (${recommendations.length})` : `${t} (${recommendations.filter(r => r.tags.includes(t)).length})`}
          onSelect={t => { setTag(t); setIndex(0); }} />
      </div>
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
