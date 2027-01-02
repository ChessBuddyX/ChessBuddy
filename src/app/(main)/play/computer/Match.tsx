"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { useBoardPreferences } from "@/app/components/chess/BoardSettings";
import useChessEngine from "@/app/hooks/chess/useChessEngine";
import GameResult from "./GameResult";
import { DEFAULT_POSITION } from "chess.js";
import { ChevronLeft, ChevronRight, ChevronsRight } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import { playBotEndSound, playBotTimeWarning } from "@/app/hooks/chess/useMoveSound";
import { bots, minutes } from "@/lib/bots";
import { LiveGame, type MatchSetup } from "./liveGame";
import LeaveGuard from "./LeaveGuard";
import { opponent } from "./opponent";
import ForestPortrait from "../custom/ForestPortrait";
import { expressionFor } from "./reactions";
import Portrait from "./Portrait";
import BotReaction from "./BotReaction";

const control = "flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm hover:bg-purple/10 disabled:opacity-40";
const primary = "rounded-lg bg-gold px-4 py-3 text-center text-sm font-bold text-primary-foreground";

function time(ms: number) {
  const seconds = Math.ceil(Math.max(ms, 0) / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function Clock({ ms, deadline }: { ms: number; deadline?: number }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [deadline]);
  const left = deadline && now ? Math.min(ms, deadline - now) : ms;
  return <span className={"ml-auto rounded-lg px-2 py-1 font-mono text-base sm:px-3 sm:text-lg font-bold " +
    (deadline ? left < 10000 ? "bg-red-500 text-white" : "bg-gold text-primary-foreground" : "bg-surface text-muted")}>
    {time(left)}
  </span>;
}

export default function Match({ setup, source, leave, rematch }: {
  source?: string;
  setup: MatchSetup & { started: number }; leave: () => void; rematch: () => void;
}) {
  const [prefs] = useBoardPreferences(false);
  const [game] = useState(() => new LiveGame(setup, setup.started));
  useLayoutEffect(() => {
    // Next.js preserves hidden routes. Keep replay available only for this visit.
    function clearFinishedMatch() {
      if (game.snapshot().result) leave();
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) clearFinishedMatch();
    }
    window.addEventListener("pageshow", restored);
    return () => {
      window.removeEventListener("pageshow", restored);
      clearFinishedMatch();
    };
  }, [game, leave]);
  const [view, update] = useState(() => game.snapshot());
  const [cursor, seek] = useState<number | null>(null);
  const engine = useRef<ReturnType<typeof opponent> | null>(null);
  const warned = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const bot = setup.custom ?? bots[setup.bot];
  const human = setup.side === "white" ? "w" : "b";
  const { moves, turn, result, record, deadline, paused } = view;
  const ply = cursor ?? moves.length;
  const live = ply === moves.length;
  const last = moves[ply - 1];
  const { guest } = useGuest();
  const [hintFen, hint] = useState("");
  const canHint = guest && live && !result && !paused && turn === human;
  const { bestLine } = useChessEngine({ fen: view.fen, turn, enabled: canHint && hintFen === view.fen, maxDepth: 10, multiPV: 1 });
  const playerMoves = Math.floor((moves.length + (human === "w" ? 1 : 0)) / 2);

  const act = useCallback((action: Parameters<LiveGame["act"]>[0]) => {
    if (!game.act(action, Date.now())) return false;
    const next = game.snapshot();
    if (prefs.sound && next.result) playBotEndSound(next.record?.ending === "board");
    update(next);
    if (next.result || next.paused) seek(null);
    return true;
  }, [game, prefs.sound]);

  useEffect(() => {
    if (result) return;
    engine.current = opponent(setup);
    return () => engine.current?.dispose();
  }, [setup, result]);

  useEffect(() => {
    if (result || paused || turn === human) return;
    return engine.current?.reply(view.fen, moves, lan => act({ lan, human: false }), () => act("engineError"),
      deadline === null ? undefined : Math.max(0, deadline - Date.now()));
  }, [act, human, turn, moves, view.fen, result, paused, deadline]);

  useEffect(() => {
    if (result || paused || turn !== human || deadline === null || warned.current) return;
    const timer = window.setTimeout(() => {
      if (Date.now() >= deadline) return;
      warned.current = true;
      if (prefs.sound) playBotTimeWarning();
    }, Math.max(0, deadline - Date.now() - 10_000));
    return () => window.clearTimeout(timer);
  }, [deadline, human, paused, prefs.sound, result, turn]);

  useEffect(() => {
    if (result || paused || deadline === null) return;
    const timer = window.setTimeout(() => act("timeout"), Math.max(0, deadline - Date.now()) + 1);
    return () => window.clearTimeout(timer);
  }, [act, deadline, result, paused]);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    if (live) {
      el.scrollTop = el.scrollHeight;
      return;
    }
    const selected = el.querySelector<HTMLButtonElement>('button[aria-current="true"]');
    const delta = selected ? selected.getBoundingClientRect().top - el.getBoundingClientRect().top : 0;
    if (!selected) el.scrollTop = 0;
    else if (delta < 0) el.scrollTop += delta;
    else if (delta + selected.offsetHeight > el.clientHeight) el.scrollTop += delta + selected.offsetHeight - el.clientHeight;
  }, [ply, live]);

  function player(color: "w" | "b") {
    const me = color === human;
    return <div className="flex h-11 items-center gap-1.5 text-sm sm:h-14 sm:gap-2 sm:text-base">
      {me ? <span className="grid size-8 sm:size-10 place-items-center rounded-full bg-purple/15 font-serif text-2xl">{human === "w" ? "♔" : "♚"}</span>
        : setup.custom ? <ForestPortrait avatar={setup.custom.avatar} className="size-8 shrink-0 sm:size-10"
            source={source} mood={expressionFor(view.reaction)} />
        : <Portrait index={setup.bot} className="size-8 sm:size-10" />}
      <strong className="min-w-0 truncate">{me ? "You" : bot.name}</strong>
      {!me && <span className="text-sm text-muted">{bot.rating}</span>}
      {deadline === null ? <span className="ml-auto text-xs text-muted">No Timer</span> :
        <Clock ms={view.clocks[color]} deadline={!result && !paused && color === turn ? deadline : undefined} />}
      {me && canHint && <button className="rounded-lg border border-border px-2 py-1 text-xs text-primary" onClick={() => hint(hintFen === view.fen ? "" : view.fen)}>{hintFen === view.fen ? "Hide hint" : "Hint"}</button>}
      {me && result && record && <GameResult record={record} opponentName={bot.name} result={result} leave={leave} rematch={rematch} />}
      {me && !result && <LeaveGuard game={game} resign={proceed => {
        if (act("resign") && proceed) {
          leave();
          proceed();
        }
      }} />}
    </div>;
  }

  return <div className="mx-auto grid max-w-5xl items-start gap-3 px-3 pt-3 pb-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_clamp(18rem,26vw,21.5rem)] lg:gap-6 lg:pt-6 lg:pb-16">
    <div data-match-board className="mx-auto w-full min-w-0 max-w-[min(640px,calc(100dvh-175px))] max-sm:max-w-full lg:mr-0 lg:max-w-[min(580px,calc(100dvh-205px))]">
      {player(human === "w" ? "b" : "w")}
      <ChessBoard position={last?.fen ?? DEFAULT_POSITION} boardOrientation={setup.side}
        bestMove={bestLine.split(" ")[0]} captureHistory={false} enableToT={false} showAccuracy={false}
        lastMove={last ? { from: last.lan.slice(0,2), to: last.lan.slice(2,4) } : null}
        allowPremoves isDraggable={live && !result && !paused}
        onPieceDrop={(from, to, promotion) => live && act({ lan: from + to + (promotion ?? ""), human: true })} />
      {player(human)}
    </div>
    <section className="max-lg:contents lg:mt-12 lg:min-w-0 lg:rounded-xl lg:border lg:border-border lg:bg-surface lg:p-4">
      <div className="max-lg:-order-1 lg:mb-3"><BotReaction index={setup.bot} custom={setup.custom} reaction={view.reaction} turn={playerMoves} source={source} /></div>
      <div className="min-w-0 space-y-3 max-lg:rounded-xl max-lg:border max-lg:border-border max-lg:bg-surface max-lg:p-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-semibold capitalize">{setup.format === "untimed" ? "No Timer" : setup.format + " · " + minutes[setup.format] + " min"}</h1>
          <span role="status" className="min-w-0 wrap-anywhere text-right text-sm text-gold">{result ? result.result : paused ? "Paused" : !live ? "Replay" :
            (turn === human ? "Your turn" : bot.name + " is thinking…") + (view.check ? " · Check" : "")}</span>
        </div>
        {paused && <div className="grid gap-2 text-sm">
          <p role="alert">Stockfish stopped responding.</p>
          <button className={primary} onClick={() => act("retry")}>Retry engine</button>
        </div>}
        <div className="flex items-center justify-between border-t border-border pt-3">
          {!live && !result ?
            <button className="text-xs font-semibold text-gold" onClick={() => seek(null)}>Return to live game</button> :
            <h2 className="text-sm font-semibold">Move history</h2>}
        </div>
        <div className="overflow-hidden rounded-lg border border-border">
          <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] wrap-anywhere bg-background/60 py-2 text-center text-xs font-semibold">
            <span className="text-muted">#</span>
            <span>White · {human === "w" ? "You" : bot.name}</span>
            <span>Black · {human === "b" ? "You" : bot.name}</span>
          </div>
          <div ref={list} role="region" aria-label="Move history" tabIndex={0}
            className="h-44 overflow-y-auto overscroll-contain pb-4 text-sm lg:h-[clamp(11rem,calc(100dvh-516px),17rem)]">
            {!moves.length && <p className="p-3 text-center text-xs text-muted">White moves first</p>}
            {Array.from({ length: Math.ceil(moves.length / 2) }, (_, row) =>
              <div key={row} className="grid grid-cols-[2rem_1fr_1fr] items-center text-center even:bg-background/30">
                <span className="text-xs text-muted">{row + 1}.</span>
                {moves.slice(row * 2, row * 2 + 2).map((m, col) => {
                  const step = row * 2 + col + 1;
                  return <button key={step} className="rounded-md px-1 py-2 hover:bg-purple/10 aria-current:bg-purple/20 aria-current:text-purple"
                    aria-current={ply === step} title={deadline === null ? m.san : time(m.ms)}
                    onClick={() => seek(step === moves.length ? null : step)}>{m.san}</button>;
                })}
              </div>)}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button className={control} aria-label="Previous move" disabled={!ply} onClick={() => seek(ply-1)}><ChevronLeft size={15}/></button>
          <button className={control} aria-label="Next move" disabled={live} onClick={() => seek(ply+1 === moves.length ? null : ply+1)}><ChevronRight size={15}/></button>
          <button className={control} aria-label="Latest position" disabled={live} onClick={() => seek(null)}><ChevronsRight size={15}/></button>
        </div>
      </div>
    </section>
  </div>;
}
