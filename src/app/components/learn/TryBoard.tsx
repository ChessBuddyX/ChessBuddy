"use client";

import { Chess, type Move } from "chess.js";
import { useEffect, useEffectEvent, useState } from "react";
import { Lightbulb, RotateCcw, Shuffle, Undo2 } from "lucide-react";
import type { Setup, Technique } from "@/lib/techniques";
import { replay, resultFor, startingFen, tryId, type Attempt } from "@/lib/techniqueGame";
import ChessBoard, { type PromotionPiece } from "../chess/ChessBoard";
import TechniqueNotes from "./TechniqueNotes";
import { nextPosition } from "./nextPosition";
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
  const [setup, setSetup] = useState<Setup | null>(drill.group === "checkmates" ? null : "lesson");
  const [depth, setDepth] = useState(20);

  useEffect(() => {
    if (drill.group !== "checkmates") return;
    // Only consume a position once the board is mounted, including in Strict Mode.
    const frame = requestAnimationFrame(() => setSetup(nextPosition(drill)));
    return () => cancelAnimationFrame(frame);
  }, [drill]);

  if (setup === null) return <p role="status">Choosing a position…</p>;
  return (
    <div className={s.try}>
      <div className={s.settings}>
        {drill.group === "checkmates" ? (
          <div className={s.shuffle}>
            <span aria-live="polite">Position {Number(setup) + 1} of {drill.positions.length}</span>
            <button onClick={() => setSetup(nextPosition(drill))}><Shuffle size={16}/>New position</button>
          </div>
        ) : (
          <label>Starting position
            <select value={setup} onChange={event => setSetup(event.target.value as Setup)}>
              <option value="lesson">Lesson position</option>
              <option value="challenge">Mirrored position</option>
            </select>
          </label>
        )}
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

function Game({ drill, save, saving, failed, depth, setup }: Props & { depth: number; setup: Setup }) {
  const fen = startingFen(drill, setup);
  const [game, setGame] = useState(() => new Chess(fen));
  const [hint, setHint] = useState<Move | "searching" | null>(null);
  const [reset, setReset] = useState(0);
  const [message, setMessage] = useState("");
  const white = fen.split(" ")[1] === "w";
  const playerTurn = game.turn() === (white ? "w" : "b");
  const history = game.history({ verbose: true });
  const moves = history.map(move => move.lan);
  const result = resultFor(game, drill);
  const defending = drill.goal === "Draw";

  function play(move: string | { from: string; to: string; promotion?: PromotionPiece }) {
    if (result) return false;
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
  const status = result ? (result.passed ? "Goal reached" : "Goal missed")
    : playerTurn ? "Your move" : "Stockfish to move";
  return (
    <div className={board.workspace}>
      <div className={board.board}>
        <ChessBoard
          key={reset}
          position={game.fen()}
          lastMove={history.at(-1)}
          captureHistory={false}
          enableToT solved={result?.passed}
          boardOrientation={white ? "white" : "black"}
          allowPremoves isDraggable={!result}
          onPieceDrop={(from, to, promotion) => playerTurn && play({ from, to, promotion })}
          bestMove={hint && hint !== "searching" ? hint.lan : undefined}
        />
      </div>
      <section className={board.guide} aria-label="Practice game">
        <div className={board.status} aria-live="polite">
          <span className={board.turn}><i data-white={white}/>{white ? "White" : "Black"} · {status}</span>
          <h2>{result ? result.reason : defending ? "Hold the draw" : "Deliver checkmate"}</h2>
          {result ? (
            <p>{result.passed
              ? saving ? "Saving result…" : failed ? "Retry saving to keep this result." : "Practice complete. You can retry or review the guided line."
              : game.isStalemate() ? "The king isn’t in check and the opponent has no legal move. Undo and leave an escape square until you can give mate."
              : defending ? "The opponent won. Undo a turn or try the defense again." : "You needed a win. Undo a turn or restart the position."}</p>
          ) : (
            <p>{defending ? "Draw or win against Stockfish. Watch the pawn race and the king’s route."
              : drill.group === "endgames" ? "Promote safely, then play on until mate. A draw does not count as a win."
              : "Play against Stockfish. Watch for stalemate before you take away the last escape square."}</p>
          )}
          {message && <p>{message}</p>}
          {hint && hint !== "searching" && <p className={board.hint}>Suggested move · {hint.san} ({hint.from} → {hint.to})</p>}
        </div>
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
        <div>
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
          {!result && <button disabled={!playerTurn} onClick={() => setHint(hint ? null : "searching")}>
            <Lightbulb size={16}/>{hint === "searching" ? "Cancel hint" : hint ? "Hide hint" : "Hint"}
          </button>}
          <button disabled={!moves.length} onClick={() => rewind(moves.length - (playerTurn ? 2 : 1))}>
            <Undo2 size={16}/>Undo
          </button>
          <button onClick={() => rewind(0)}><RotateCcw size={16}/>Restart</button>
        </div>
        <TechniqueNotes drill={drill}/>
      </section>
    </div>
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
