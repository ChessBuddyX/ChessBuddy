import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Chess } from "chess.js";
import { Flag, RefreshCw, Swords } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import { useConfirmation } from "@/app/components/ActionDialog";
import { opponent } from "@/app/(main)/play/computer/opponent";
import type { Ply } from "@/app/(main)/play/computer/liveGame";
import { bots } from "@/lib/bots";
import { forestPortrait } from "@/lib/forest/cast";
import { situation, speak } from "@/lib/forest/dialogue";
import type { Character } from "./ForestLab";
import s from "./forest.module.css";

export default function ForestMatch({ bot, source, opening, rematch, exit }: {
  bot: Character; source: string; opening: ReturnType<typeof speak>; rematch: () => void; exit: () => void;
}) {
  // Share the normal opponent's Stockfish profiles. This preview never creates
  // a game record, requests speech or awards progress on a production bot.
  const [engine] = useState(() => opponent({ bot: bot.profile, id: "forest-preview", format: "untimed", side: "white" }));
  const [board] = useState(() => new Chess());
  const [moves, setMoves] = useState<Ply[]>([]);
  const [line, setLine] = useState(opening);
  const [failed, setFailed] = useState(false);
  const [resigned, resign] = useState(false);
  const { requestConfirmation, confirmation } = useConfirmation();
  const last = moves.at(-1);
  const fen = last?.fen ?? board.fen();
  const ended = resigned || board.isGameOver();
  const thinking = !ended && board.turn() === "b";

  const move = useCallback((lan: string, human: boolean) => {
    if (resigned || board.isGameOver() || human !== (board.turn() === "w")) return false;
    const escaped = board.inCheck();
    let played;
    try { played = board.move(lan); }
    catch { return false; }
    const cue = situation(board, played, escaped);
    if (cue) setLine(speak(bot.id, cue, played));
    const ply = { lan: played.lan, san: played.san, fen: played.after, ms: 0 };
    setMoves(previous => [...previous, ply]);
    return true;
  }, [board, bot.id, resigned]);

  useEffect(() => () => engine.dispose(), [engine]);
  useEffect(() => {
    if (!thinking || failed) return;
    return engine.reply(fen, moves, lan => {
      if (!move(lan, false)) setFailed(true);
    }, () => setFailed(true));
  }, [engine, fen, moves, thinking, failed, move]);

  const status = resigned ? bot.name + " wins by resignation"
    : board.isCheckmate() ? (board.turn() === "b" ? "You win" : bot.name + " wins") + " by checkmate"
    : board.isDraw() ? "Draw" : failed ? "Couldn’t load the engine"
    : thinking ? bot.name + " is thinking…" : board.inCheck() ? "Your king is in check" : "Your move · White";

  return <section className={s.match} aria-label={"Practice against " + bot.name}>
    <div className={s.board}>
      <ChessBoard position={fen} captureHistory={false} isDraggable={!ended && !thinking}
        lastMove={last ? { from: last.lan.slice(0, 2), to: last.lan.slice(2, 4) } : null}
        onPieceDrop={(from, to, promotion) => move(from + to + (promotion ?? ""), true)} />
    </div>
    <div className={s.companion}>
      <div className={s.portrait}>
        <Image unoptimized width={288} height={288} key={line.text} alt={bot.name + " · " + line.mood}
          src={forestPortrait(bot, source, line.mood)} />
      </div>
      <div>
        <h1>{bot.name} <small>{bots[bot.profile].rating}</small></h1>
        <blockquote aria-live="polite">“{line.text}”</blockquote>
      </div>
    </div>
    <div className={s.status} role="status">
      <span>{status}</span>{last && <b>{Math.ceil(moves.length / 2)}{moves.length % 2 ? ". " : "… "}{last.san}</b>}
    </div>
    <div className={s.actions}>
      {ended ? <>
        <button className={s.primary} onClick={rematch}><RefreshCw size={16}/> Rematch</button>
        <button onClick={exit}><Swords size={16}/> Other opponents</button>
      </> : <>
        {failed && <button onClick={() => setFailed(false)}><RefreshCw size={16}/> Retry</button>}
        <button onClick={() => requestConfirmation({
          title: "Resign this game?", message: "This practice game ends here. You can play another straight away.",
          icon: Flag, danger: true, action: "Resign", cancelLabel: "Keep playing",
          onConfirm: () => { resign(true); setLine(speak(bot.id, "win")); },
        })}><Flag size={15}/> Resign</button>
      </>}
    </div>
    {confirmation}
  </section>;
}
