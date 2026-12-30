"use client";

import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import ChessBoard from "@/app/components/chess/ChessBoard";
import { downloadPgn } from "@/app/components/chess/downloadPgn";
import useChessEngine from "@/app/hooks/chess/useChessEngine";

const button = "rounded-xl border border-border bg-surface px-4 py-3 text-sm hover:border-primary disabled:opacity-50";
const clock = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
};

export default function LocalPlay() {
  const [minutes, setMinutes] = useState(0);
  const [round, reset] = useState(0);
  return <div className="mx-auto max-w-5xl px-4 py-6">
    <h1 className="mb-4 text-2xl font-bold">Local match</h1>
    <LocalBoard key={round} minutes={minutes} choose={setMinutes} reset={() => reset(round + 1)}/>
  </div>;
}

function LocalBoard({ minutes, choose, reset }: { minutes: number; choose: (n: number) => void; reset: () => void }) {
  const [game] = useState(() => new Chess());
  const [position, setPosition] = useState(game.fen());
  const [flipped, flip] = useState(false);
  const [hint, showHint] = useState(false);
  const [time, setTime] = useState({ w: 0, b: 0, start: 0 });
  const [now, tick] = useState(0);
  const turn = game.turn();
  const remaining = (side: "w" | "b") => minutes * 60000 - time[side] -
    (turn === side && time.start ? now - time.start : 0);
  const expired = !!minutes && remaining(turn) <= 0;
  const done = expired || game.isGameOver();
  const { bestLine } = useChessEngine({ fen: position, turn, enabled: hint && !done, multiPV: 1, maxDepth: 10 });
  useEffect(() => {
    if (!minutes || !time.start || done) return;
    const timer = setInterval(() => tick(performance.now()), 150);
    return () => clearInterval(timer);
  }, [done, minutes, time.start]);
  const last = game.history({verbose:true}).at(-1);
  const result = !done ? "*" : game.isDraw() ? "1/2-1/2" : turn === "w" ? "0-1" : "1-0";
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
    <div className="mx-auto w-full max-w-[min(36rem,75dvh)]">
      <ChessBoard position={position} boardOrientation={flipped ? "black" : "white"} lastMove={last}
        isDraggable={!done} bestMove={bestLine.split(" ")[0]} onPieceDrop={(from, to, promotion) => {
          const start = performance.now();
          const elapsed = time.start ? start - time.start : 0;
          if (done || (minutes && time[turn] + elapsed >= minutes * 60000)) return false;
          try { game.move({ from, to, promotion }); } catch { return false; }
          setTime({ ...time, [turn]: time[turn] + elapsed, start });
          tick(start);
          setPosition(game.fen());
          showHint(false);
          return true;
        }}/>
    </div>
    <div className="flex flex-col gap-3">
      <label>Time per player
        <select className="ml-2 rounded-lg bg-surface p-2" value={minutes} disabled={!!last} onChange={e => choose(Number(e.target.value))}>
          {[0,1,5,10,15].map(n => <option key={n} value={n}>{n ? n + " min" : "Unlimited"}</option>)}
        </select>
      </label>
      {!!minutes && <p className="font-mono">White {clock(remaining("w"))} · Black {clock(remaining("b"))}</p>}
      <p role="status" className="font-semibold text-primary">{done ? (expired ? "Time expired" : game.isCheckmate() ? "Checkmate" : "Draw") + " · " + result :
        (turn === "w" ? "White" : "Black") + " to move"}</p>
      <button className={button} onClick={() => flip(!flipped)}>Flip board</button>
      <button className={button} disabled={done} onClick={() => showHint(!hint)}>{hint ? "Hide hint" : "Hint"}</button>
      <button className={button} onClick={() => { game.setHeader("Result", result); downloadPgn(game.pgn()); }}>Download PGN</button>
      <button className={button} onClick={reset}>{done ? "Rematch" : "New game"}</button>
    </div>
  </div>;
}
