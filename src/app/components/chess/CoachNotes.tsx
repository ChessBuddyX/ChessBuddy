import {
  AlertCircle, ArrowRight, BookOpen, Brain, ChevronDown,
  Lightbulb, LoaderCircle, RefreshCw, Sparkles,
} from "lucide-react";
import type { MoveExplanation } from "@/backend/ai/validation/moveExplanation-validation";
import type { ChessMoveData } from "@/types/chess/game";
import css from "./CoachNotes.module.css";

interface CoachNotesProps {
  move: ChessMoveData | null;
  opening?: string;
  classification?: string;
  explanation: MoveExplanation | null;
  error: string | null;
  explaining: boolean;
  ready: boolean;
  onExplain: () => void;
  onRegenerate: () => void;
}

export default function CoachNotes({
  move, opening, classification, explanation, error, explaining, ready,
  onExplain, onRegenerate,
}: CoachNotesProps) {
  const side = move?.color === "w" ? "White" : "Black";
  const number = move?.before.split(" ")[5];

  return (
    <div className={css.panel} aria-busy={explaining}>
      <header className={css.header}>
        <span className={css.icon}><Brain size={22} aria-hidden /></span>
        <div>
          <h3>AI Move Coach</h3>
          <p title={opening}>
            {move ? [opening, side].filter(Boolean).join(" · ") : "Starting position"}
          </p>
        </div>
        {move && (
          <strong className={css.move}>
            {number && number + (move.color === "w" ? ". " : "...")}{move.san}
          </strong>
        )}
      </header>

      {error && <p className={css.error} role="alert"><AlertCircle size={16} />{error}</p>}

      {explanation ? (
        <>
          <section className={css.insight}>
            <h4 className={css.label}><Sparkles size={14} aria-hidden /> Move insight</h4>
            {classification && <strong>{classification}</strong>}
            <p>{explanation.verdict}</p>
          </section>

          <section className={css.lessons}>
            <h4 className={css.label}>Key learning points</h4>
            <ol>
              {explanation.points.map((point, index) => (
                <li key={point.category + index}>
                  <span aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h5>{point.title}</h5>
                    <p>{point.explanation}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <details className={css.details}>
            <summary>
              <BookOpen size={16} aria-hidden /> More position details
              <ChevronDown size={16} aria-hidden />
            </summary>
            <div>
              <h5>Long-term impact</h5>
              <p>{explanation.longTermImpact}</p>
              <h5>Opponent’s response</h5>
              <p>{explanation.opponentResponse}</p>
              <h5><Lightbulb size={15} aria-hidden /> Learning takeaway</h5>
              <p>{explanation.takeaway}</p>
            </div>
          </details>
        </>
      ) : !move ? (
        <p className={css.hint}>Select a move from Game History first.</p>
      ) : !ready && !explaining && !error ? (
        <p className={css.hint}>Waiting for engine analysis…</p>
      ) : null}

      <button
        type="button"
        className={css.action}
        disabled={explaining || (!explanation && !ready)}
        onClick={explanation ? onRegenerate : onExplain}
      >
        {explaining ? (
          <><LoaderCircle size={16} className="motion-safe:animate-spin" /> Analyzing position…</>
        ) : explanation ? (
          <><RefreshCw size={15} /> Regenerate explanation</>
        ) : (
          <>Explain selected move <ArrowRight size={16} /></>
        )}
      </button>
    </div>
  );
}
