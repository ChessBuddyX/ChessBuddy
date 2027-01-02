"use client";

import { Chess, type Move } from "chess.js";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { Lightbulb, RotateCcw, Shuffle, Undo2 } from "lucide-react";
import type { Technique } from "@/lib/techniques";
import { practicePosition, replay, resultFor, tryId, type Attempt } from "@/lib/techniqueGame";
import { preservingMove, type Outcome } from "@/lib/endgameTablebase";
import { explainEndgameMove } from "@/lib/endgameFeedback";
import ChessBoard, { type PromotionPiece } from "../chess/ChessBoard";
import PuzzleAnalysisLink from "../chess/PuzzleAnalysisLink";
import TechniqueNotes from "./TechniqueNotes";
import { nextPosition } from "./nextPosition";
import { useEndgameCoach } from "./useEndgameCoach";
import { usePlayback } from "./usePlayback";
import board from "./LessonBoard.module.css";
import s from "./TryBoard.module.css";

interface Props {
  drill: Technique;
  save: (attempt: Attempt) => void;
  saving: boolean;
  failed: boolean;
}

export default function TryBoard(props: Props) {
  const { drill } = props;
  const [setup, setSetup] = useState<number | null>(null);
  const [depth, setDepth] = useState(20);

  useEffect(() => {
    // Only consume a position once the board is mounted, including in Strict Mode.
    const frame = requestAnimationFrame(() => setSetup(nextPosition(drill)));
    return () => cancelAnimationFrame(frame);
  }, [drill]);

  if (setup === null) return <p role="status">Choosing a position…</p>;
  return (
    <div className={s.try}>
      <div className={s.settings}>
        <div className={s.shuffle}>
          <span aria-live="polite">Position {setup + 1} of {drill.positions.length}</span>
          <button onClick={() => setSetup(nextPosition(drill))}><Shuffle size={16}/>New position</button>
        </div>
        <label>Stockfish 19 · Depth
          <select value={depth} onChange={event => setDepth(Number(event.target.value))}>
            <option value="20">20 · Basic</option>
            <option value="21">21</option>
            <option value="22">22</option>
            <option value="23">23</option>
            <option value="24">24 · Standard</option>
          </select>
        </label>
      </div>
      <Game key={setup} {...props} depth={depth} setup={setup}/>
    </div>
  );
}

function Game({ drill, save, saving, failed, depth, setup }: Props & { depth: number; setup: number }) {
  const [position] = useState(() => practicePosition(drill, setup));
  const { fen } = position;
  const { playback } = usePlayback(!!position.initialFen);
  const waiting = playback !== "ready";
  const [game, setGame] = useState(() => new Chess(fen));
  const [hint, setHint] = useState<Move | "searching" | null>(null);
  const [reset, setReset] = useState(0);
  const [message, setMessage] = useState("");
  const white = fen.split(" ")[1] === "w";
  const playerTurn = game.turn() === (white ? "w" : "b");
  const history = useMemo(() => game.history({ verbose: true }), [game]);
  const moves = history.map(move => move.lan);
  const result = resultFor(game, drill);
  const defending = drill.goal === "Draw";
  const endgame = drill.group === "endgames";
  const coach = useEndgameCoach(game, history, endgame && !waiting);

  function toggleHint() {
    if (hint) return setHint(null);
    const move = coach.table && preservingMove(game.fen(), coach.table);
    setHint(move ?? "searching");
  }

  function play(move: string | { from: string; to: string; promotion?: PromotionPiece }) {
    if (result || waiting) return false;
    const next = replay(fen, moves);
    let played: Move;
    try {
      played = next.move(move);
    } catch {
      setMessage("Illegal move. Choose another square.");
      return false;
    }
    setMessage("");
    setHint(null);
    setGame(next);
    if (resultFor(next, drill)?.passed) {
      save({ id: tryId(drill), setup, moves: [...moves, played.lan] });
    }
    return true;
  }

  function rewind(count: number) {
    setGame(replay(fen, moves.slice(0, count)));
    setHint(null);
    setMessage("");
    setReset(value => value + 1);
  }

  const searching = !result && (!playerTurn || hint === "searching");
  const status = waiting ? "Opponent is playing…" : result ? (result.passed ? "Goal reached" : "Goal missed")
    : playerTurn ? "Your move" : "Stockfish to move";
  return (
    <div className={board.workspace} data-strategy="true">
      <div className={board.board}>
        <ChessBoard
          key={reset}
          position={playback === "opening" ? position.initialFen! : game.fen()}
          lastMove={playback === "opening" ? null : history.at(-1) ?? position.lastMove}
          captureHistory={false}
          enableToT solved={result?.passed}
          boardOrientation={white ? "white" : "black"}
          allowPremoves isDraggable={!result && !waiting}
          onPieceDrop={(from, to, promotion) => playerTurn && play({ from, to, promotion })}
          bestMove={hint && hint !== "searching" ? hint.lan : undefined}
        />
      </div>
      <section className={board.guide + " " + s.practiceGuide} aria-label="Practice game">
        <div className={board.status} aria-live="polite">
          {(result || coach.review?.mistake) && <PuzzleAnalysisLink position={position} className={board.analysis} newTab/>}
          <span className={board.turn}><i data-white={white}/>{white ? "White" : "Black"} · {status}</span>
          <h2>{result ? result.reason : defending ? "Hold the draw" : "Deliver checkmate"}</h2>
          {result ? (
            <p className={coach.review?.mistake && !result.passed ? s.mistakeAdvice : undefined}>{result.passed
              ? saving ? "Saving result…" : failed ? "Retry saving to keep this result." : "Practice complete. You can retry or review the guided line."
              : game.isStalemate() ? "The king isn’t in check and the opponent has no legal move. Undo and leave an escape square until you can give mate."
              : defending ? "The opponent won. Undo a turn or try the defense again." : "You needed a win. Undo a turn or restart the position."}</p>
          ) : (!endgame || !moves.length) && (
            <p>{defending ? "Draw or win against Stockfish. Try a repetition, stalemate or trade down to insufficient material."
              : drill.group === "endgames" ? "Play the position out to checkmate. A promotion alone doesn’t complete Try."
              : "Play against Stockfish. Watch for stalemate before you take away the last escape square."}</p>
          )}
          {message && <p>{message}</p>}
          {hint && hint !== "searching" && <p className={board.hint}>
            Suggested move · {hint.san} ({hint.from} → {hint.to})
            {endgame && <> · {explainEndgameMove(hint)}</>}
          </p>}
        </div>
        {endgame && !waiting && <EndgameFeedback coach={coach}/>}
        {searching && (
          <Search
            key={depth + ":" + reset + ":" + moves.length}
            fen={fen}
            moves={moves.join(" ")}
            depth={depth}
            onMove={move => {
              if (playerTurn) setHint(move);
              else play(move.lan);
            }}
          />
        )}
        <div className={s.stats}>
          <div className={s.counts}>
            <span>Your moves <b>{Math.ceil(moves.length / 2)}</b></span>
            <span title="Resets after a capture or pawn move">50-move rule <b>{Number(game.fen().split(" ")[4]) / 2}/50</b></span>
          </div>
          {history.length > 0 && <p className={s.history} aria-label="Recent moves">
            {history.length > 10 && "… "}
            {history.slice(-10).map(move => move.san).join("  ")}
          </p>}
        </div>
        <div className={board.controls}>
          {!result && <button disabled={!playerTurn || waiting} onClick={toggleHint}>
            <Lightbulb size={16}/>{hint === "searching" ? "Cancel hint" : hint ? "Hide hint" : "Hint"}
          </button>}
          <button disabled={!moves.length} onClick={() => rewind(moves.length - (playerTurn ? 2 : 1))}>
            <Undo2 size={16}/>Undo
          </button>
          <button onClick={() => rewind(0)}><RotateCcw size={16}/>Restart</button>
        </div>
        <TechniqueNotes drill={drill} practice/>
      </section>
    </div>
  );
}

const outlook = { win: "Winning", draw: "Drawn", loss: "Losing" };
const labels: Record<Outcome, string> = { win: "Win", draw: "Draw", loss: "Loss" };

function EndgameFeedback({ coach }: { coach: ReturnType<typeof useEndgameCoach> }) {
  const { outcome, final, review, unavailable, retry } = coach;
  return (
    <section className={s.feedback} aria-label="Endgame feedback" aria-live="polite">
      <div className={s.outcome}>
        <span title="From your side with best play">{final ? "Game result" : "Tablebase · Your side"}</span>
        <strong data-outcome={outcome}>
          {outcome ? (final ? labels : outlook)[outcome] : unavailable ? "Unavailable" : "Checking…"}
        </strong>
      </div>
      {review && <>
        <div className={s.verdict} data-mistake={review.mistake}>
          <strong>{review.san} · {review.title}</strong>
          {review.mistake && <span>{labels[review.before]} → {labels[review.after]}</span>}
        </div>
        <p>{review.explanation}</p>
      </>}
      {unavailable && <p>Tablebase feedback is incomplete. <button onClick={retry}>Retry lookup</button></p>}
    </section>
  );
}

// Each search owns a worker. A takeback, settings change or navigation
// cancels it, including a search that hasn't finished loading the WASM yet.
function Search({ fen, moves, depth, onMove }: {
  fen: string; moves: string; depth: number; onMove: (move: Move) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [reached, setReached] = useState(0);
  const [error, setError] = useState(false);
  const reply = useEffectEvent(onMove);

  useEffect(() => {
    let worker: Worker | undefined;
    let active = true;
    function stop() {
      active = false;
      window.clearTimeout(timeout);
      worker?.terminate();
    }
    function fail() {
      if (!active) return;
      stop();
      setError(true);
    }
    const timeout = window.setTimeout(fail, 90000);
    try {
      const engine = new Worker("/stockfish-19-lite-single.js");
      worker = engine;
      engine.onerror = fail;
      engine.onmessage = ({ data }) => {
        if (!active) return;
        const line = String(data);
        if (line === "uciok") engine.postMessage("isready");
        if (line === "readyok") {
          engine.postMessage("position fen " + fen + (moves ? " moves " + moves : ""));
          engine.postMessage("go depth " + depth);
        }
        const info = line.match(/^info depth (\d+)/);
        if (info) setReached(Number(info[1]));
        if (!line.startsWith("bestmove ")) return;
        const move = line.split(/\s+/)[1];
        const game = replay(fen, moves ? moves.split(" ") : []);
        const legal = game.moves({ verbose: true }).find(item => item.lan === move);
        if (!legal) return fail();
        stop();
        reply(legal);
      };
      engine.postMessage("uci");
    } catch {
      window.setTimeout(fail, 0);
    }
    return stop;
  }, [fen, moves, depth, attempt]);

  if (error) return (
    <div className={s.error} role="alert">Stockfish couldn’t finish.
      <button onClick={() => { setError(false); setReached(0); setAttempt(attempt + 1); }}>Retry</button>
    </div>
  );
  return <div className={s.search}>Stockfish · {reached ? "Depth " + reached + " / " + depth : "Starting…"}</div>;
}
