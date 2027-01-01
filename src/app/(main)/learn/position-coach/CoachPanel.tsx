import { Chess, type Move, type Square } from "chess.js";
import { ArrowRight, ChevronRight, CircleAlert, Crosshair, Lightbulb, LoaderCircle, Shield, Sparkles } from "lucide-react";
import { useMemo } from "react";
import type { CandidateMove } from "@/app/hooks/chess/useMoveClassification";
import HoverPhrases from "@/app/components/HoverPhrases";
import { pieceNames } from "@/app/components/review/pieceActivity";
import { pieceAdvice, practicalChance, sideName, type ActivePiece, type PositionFacts, type planFor } from "./positionPlan";
import { useCoachAnalysis } from "./useCoachAnalysis";
import s from "./PositionCoach.module.css";

export type Plan = ReturnType<typeof planFor>;
export type Preview = { line: Move[]; index: number };
export type Layer = "squares" | "attackers" | "defenders";
type Analysis = ReturnType<typeof useCoachAnalysis>;

function scoreText(move: CandidateMove) {
  if (move.mate !== null) return (move.mate > 0 ? "M" : "−M") + Math.abs(move.mate);
  const score = move.score / 100;
  return (score > 0 ? "+" : "") + score.toFixed(2);
}

function Continuation({ line, preview, show }: {
  line: Move[]; preview?: Preview; show: (preview?: Preview) => void;
}) {
  return (
    <div className={s.line} role="group" aria-label="Preview moves">
      {line.map((move, index) => {
        const active = preview?.line === line && preview.index === index;
        return <button key={index} aria-pressed={active} onClick={() => show(active ? undefined : { line, index })}>
          {(move.color === "w" || !index) && <small>{move.before.split(" ")[5]}{move.color === "w" ? "." : "..."}</small>}
          {move.san}
        </button>;
      })}
    </div>
  );
}

function PracticalChance({ first, preview, show }: {
  first: Move; preview?: Preview; show: (preview?: Preview) => void;
}) {
  const { moves, depth } = useCoachAnalysis(new Chess(first.after).isGameOver() ? undefined : first.after, 9, 8);
  const chance = useMemo(() => {
    if (!moves) return;
    const example = practicalChance(first.after, moves);
    if (example) return { ...example, line: [first, ...example.line] };
  }, [moves, first]);
  if (!chance) return null;
  const [, mistake, answer] = chance.line;
  const benefit = chance.losesMate ? " to force mate." : answer.san.endsWith("+") ? " to put their king in check."
    : answer.captured ? " to take the " + pieceNames[answer.captured].toLowerCase() + "."
      : ". Their evaluation drops by " + chance.loss.toFixed(2) + " compared with " + chance.best + ".";
  return (
    <section className={s.idea}>
      <div className={s.row}><h3><Crosshair size={16}/>If they slip</h3><small>Reply search · Depth {depth}</small></div>
      <p><HoverPhrases text={"After " + first.san + ", " + chance.best + " is a stronger reply. If they play " +
        mistake.san + ", answer with " + answer.san + benefit}/></p>
      <Continuation line={chance.line} preview={preview} show={show}/>
    </section>
  );
}

export function PlanPanel({ facts, analysis, plan, index, choose, preview, show }: {
  facts: PositionFacts; analysis: Analysis; plan?: Plan; index: number; choose: (index: number) => void;
  preview?: Preview; show: (preview?: Preview) => void;
}) {
  const { moves, retry } = analysis;
  if (!moves || !plan) return moves === null ? (
    <div role="alert" className={s.message}>
      <CircleAlert size={21}/>Stockfish couldn’t finish this search. You can still inspect threats and pieces.
      <button onClick={retry}>Retry analysis</button>
    </div>
  ) : <div role="status" className={s.message}><LoaderCircle className="animate-spin" size={22}/>Checking candidate moves…</div>;
  return (
    <>
      <div className={s.row}>
        <span className={s.kicker}>{plan.priority}</span>
        <small>Stockfish · Depth {analysis.depth} · {sideName(facts.us)}’s view</small>
      </div>
      <h2>{plan.title}</h2>
      <div className={s.options} role="group" aria-label="Compare candidate moves">
        {moves.map((move, i) => (
          <button key={move.uci} onClick={() => choose(i)} aria-pressed={index === i}
            title={(i === 0 ? "Top choice" : "Alternative") + " · Positive scores favour " + sideName(facts.us)}>
            {new Chess(facts.fen).move(move.uci).san}<small>{scoreText(move)}</small>
          </button>
        ))}
      </div>
      <p><HoverPhrases text={[plan.reason, plan.next].filter(Boolean).join(" ")}/></p>
      {plan.line.length > 1 && <section className={s.variation}>
        <div className={s.row}><h3>Example line</h3><small>Select a move to preview</small></div>
        <Continuation line={plan.line} preview={preview} show={show}/>
      </section>}
      {plan.later && <section className={s.idea}>
        <h3><Lightbulb size={16}/>Long-term plan</h3>
        <p><HoverPhrases text={plan.later}/></p>
      </section>}
      <PracticalChance first={plan.line[0]} preview={preview} show={show}/>
    </>
  );
}

export function ThreatPanel({ facts, selected, select, plan }: {
  facts: PositionFacts; selected?: Square; select: (square?: Square) => void; plan?: Plan;
}) {
  const danger = facts.mateThreat;
  const groups = [
    { title: "Your pieces under attack", icon: Shield, pieces: facts.ours.exposed, empty: "None of your pieces are directly attacked." },
    { title: "Targets for " + sideName(facts.us), icon: Crosshair, pieces: facts.theirs.exposed, empty: "No direct attacks yet. Look for a move that creates one." },
  ];
  return <>
    <h2>{facts.inCheck ? "Get out of check" : danger ? "Stop mate on " + danger.to : "Pressure on the board"}</h2>
    {danger && <button className={s.target} aria-pressed={!selected} onClick={() => select()}>
      <CircleAlert size={18}/><span>Ignoring the threat allows {danger.san}.<small>Show the mating threat</small></span>
    </button>}
    {groups.map(({ title, icon: Icon, pieces, empty }) => (
      <section className={s.idea} key={title}>
        <h3><Icon size={16}/>{title}</h3>
        {!pieces.length && <p>{empty}</p>}
        {pieces.map(man => (
          <button key={man.square} className={s.target} aria-pressed={selected === man.square}
            onClick={() => select(man.square)}>
            <strong>{man.square}</strong>
            <span>{pieceNames[man.type]} · {man.defenders.length ? "Guarded" : "Unguarded"}
              <small>Attacked from {man.attackers.join(", ")}{man.defenders.length ? " · Guarded by " + man.defenders.join(", ") : ""}</small>
            </span>
            <ChevronRight size={16}/>
          </button>
        ))}
      </section>
    ))}
    {plan && <p><HoverPhrases text={"Consider " + plan.line[0].san + ". " + plan.reason}/></p>}
    <small>Arrows show pressure. A pin or a check can prevent a capture.</small>
  </>;
}

export function PiecePanel({ facts, man, select, layer, onLayer }: {
  facts: PositionFacts; man: ActivePiece; select: (square: Square) => void; layer: Layer; onLayer: (layer: Layer) => void;
}) {
  return <>
    <h2>Key pieces</h2>
    <p>Compare the most influential piece on each side, or select any piece on the board.</p>
    <div className={s.options}>
      {[facts.ours.key, facts.theirs.key].map(key => (
        <button key={key.square} aria-pressed={key.square === man.square} onClick={() => select(key.square)}>
          <small>{key.side === facts.us ? "Yours" : "Theirs"}</small>
          {pieceNames[key.type]} · {key.square}
        </button>
      ))}
    </div>
    <section className={s.idea}>
      <h3><Sparkles size={16}/>{sideName(man.side)} {pieceNames[man.type].toLowerCase()} on {man.square}</h3>
      <p><HoverPhrases text={pieceAdvice(man, man.side === facts.us)}/></p>
      {(["squares", "attackers", "defenders"] as const).map(id => (
        <button key={id} className={s.target} aria-pressed={layer === id} onClick={() => onLayer(id)}>
          <strong>{man[id].length}</strong>
          <span>{{ squares: "Controlled squares", attackers: "Attackers", defenders: "Defenders" }[id]}
            {layer === id && <small>{man[id].join(", ") || "None"}</small>}
          </span>
          <ArrowRight size={15}/>
        </button>
      ))}
    </section>
    <small>Influence combines material, square control, support and pressure on the enemy king.</small>
  </>;
}
