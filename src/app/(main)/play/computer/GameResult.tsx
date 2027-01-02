import { apiFetch } from "@/app/clientRequests";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { downloadPgn } from "@/app/components/chess/downloadPgn";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { EarnedBadges } from "@/app/components/BotMastery";
import { achievementsChanged } from "@/app/components/AchievementNotices";
import { LegendaryUnlock } from "@/app/components/LegendaryCard";
import type { Mastery } from "@/lib/botMastery";
import { Check, Save, X } from "lucide-react";
import type { BotRecord, outcome } from "@/lib/bots";
import styles from "./GameResult.module.css";

type Props = {
  result: ReturnType<typeof outcome>;
  record: BotRecord;
  opponentName: string;
  leave: () => void;
  rematch: () => void;
};

export default function GameResult({ result, record, opponentName, leave, rematch }: Props) {
  const { guest, prompt } = useGuest();
  function exportGame() {
    const game = new Chess();
    for (const { lan } of record.moves) game.move(lan);
    game.setHeader("White", record.side === "white" ? "Player" : opponentName);
    game.setHeader("Black", record.side === "black" ? "Player" : opponentName);
    game.setHeader("Result", result.result);
    downloadPgn(game.pgn());
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(true);
  const [status, setStatus] = useState<"unsaved" | "saving" | "saved" | "failed">("unsaved");
  const saving = status === "saving";
  const winner = result.result === "1-0" ? "White Won" : result.result === "0-1" ? "Black Won" : "Draw";
  const reason = record.ending === "timeout" ? "On time" : "By " + result.reason;
  const [stats, setStats] = useState<Mastery[number]>();
  const [revealed, setRevealed] = useState(false);

  // Keep the confirmation visible before returning to the custom bot editor.
  useEffect(() => {
    if (!record.customId || status !== "saved") return;
    const timer = window.setTimeout(leave, 1100);
    return () => window.clearTimeout(timer);
  }, [record.customId, status, leave]);

  function close() {
    if (saving) return;
    if (record.customId) leave();
    else setOpen(false);
  }

  async function saveGame() {
    if (guest) return prompt("save");
    if (saving || status === "saved") return;
    setStatus("saving");
    // Run the first glide alongside the request so fast saves don't flash past it.
    const glide = window.matchMedia("(prefers-reduced-motion: no-preference)").matches
      ? new Promise<void>(resolve => window.setTimeout(resolve, 1100))
      : undefined;
    try {
      const response = await apiFetch("/api/games", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botGame: record }), keepalive: record.moves.length < 1000 });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!data.success || typeof data.id !== "string" || !data.id) throw new Error();
      await glide;
      setStatus("saved");
      if (record.customId) return;
      const mastery = data.mastery?.[record.bot];
      if (mastery?.unlocked.includes(record.id)) achievementsChanged();
      setStats(mastery);
    } catch {
      setStatus("failed");
    }
  }

  useLayoutEffect(() => {
    const popup = dialog.current;
    if (!open || !popup) return;
    const board = popup.closest("[data-match-board]");
    function center() {
      if (!board || !popup) return;
      const rect = board.getBoundingClientRect();
      const x = (rect.left + rect.right - popup.offsetWidth) / 2;
      const y = (rect.top + rect.bottom - popup.offsetHeight) / 2;
      popup.style.left = Math.max(12, Math.min(x, innerWidth - popup.offsetWidth - 12)) + "px";
      popup.style.top = Math.max(12, Math.min(y, innerHeight - popup.offsetHeight - 12)) + "px";
    }
    popup.showModal();
    center();
    const observer = new ResizeObserver(center);
    observer.observe(popup);
    if (board) observer.observe(board);
    window.addEventListener("resize", center);
    window.addEventListener("scroll", center);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", center);
      window.removeEventListener("scroll", center);
      popup.close();
    };
  }, [open]);

  const button = "flex min-h-11 items-center justify-center gap-2 rounded-xl bg-surface-elevated px-2 text-sm font-semibold hover:brightness-125 disabled:opacity-50";
  return <>
    <button className="rounded-lg border border-border px-2 py-1.5 text-xs text-gold" onClick={() => setOpen(true)}>
      {status === "failed" ? "Save failed" : "Result"}
    </button>
    <dialog ref={dialog} aria-labelledby="game-outcome" aria-describedby="game-reason"
      onCancel={event => { event.preventDefault(); close(); }}
      className="fixed inset-auto m-0 max-h-[calc(100dvh-24px)] w-[min(22rem,calc(100vw-3rem))] rounded-2xl border border-border bg-surface p-5 text-center text-foreground shadow-2xl backdrop:bg-black/40">
      <button aria-label={record.customId && status !== "saved" ? "Return to Custom bots without saving" : "Close result"}
        className="absolute right-2 top-2 rounded-lg p-2 text-muted hover:text-foreground" disabled={saving} onClick={close}>
        <X size={19} />
      </button>
      <h2 id="game-outcome" className="mt-1 text-3xl font-bold tracking-tight">{winner}</h2>
      <p id="game-reason" className="mb-6 mt-1 text-sm font-semibold text-muted">{reason}</p>
      {stats?.unlocked.includes(record.id) && <div className="mb-4 flex flex-col items-center text-sm font-semibold">
        Bot mastery unlocked
        <EarnedBadges stats={stats} game={record.id} />
      </div>}
      {status === "failed" && <p role="alert" className="mb-2 text-sm text-red-400">Couldn’t save your game.</p>}
      <button className={styles.save} data-state={status} disabled={saving || status === "saved"}
        onClick={saveGame} aria-busy={saving} aria-live="polite">
        <span key={status}>
          {status === "saved" ? <><Check size={20} strokeWidth={3} /> Saved to My Games</>
            : saving ? "Saving game…"
            : <><Save size={18}/> {guest ? "Log in to save game" : status === "failed" ? "Retry save" : "Save Game"}</>}
        </span>
      </button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button className={button} disabled={saving} onClick={leave}>{record.customId ? "Back to Custom bots" : "New Game"}</button>
        <button className={button} disabled={saving || (!!record.customId && status === "saved")} onClick={rematch}>Rematch</button>
      </div>
      <button className="mt-2 px-3 py-2 text-xs font-semibold text-muted hover:text-foreground" onClick={exportGame}>Download PGN</button>
    </dialog>
    {!revealed && stats?.legendaryGame === record.id &&
      <LegendaryUnlock index={record.bot} close={() => setRevealed(true)} />}
  </>;
}
