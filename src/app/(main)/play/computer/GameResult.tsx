import { apiFetch } from "@/app/clientRequests";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { bots } from "@/lib/bots";
import { downloadPgn } from "@/app/components/chess/downloadPgn";
import { useGuest } from "@/app/components/guest/GuestProvider";
import Link from "next/link";
import { EarnedBadges } from "@/app/components/BotMastery";
import { achievementsChanged } from "@/app/components/AchievementNotices";
import { LegendaryUnlock } from "@/app/components/LegendaryCard";
import type { Mastery } from "@/lib/botMastery";
import { ClipboardCheck, LoaderCircle, X } from "lucide-react";
import type { BotRecord, outcome } from "@/lib/bots";

type Props = {
  result: ReturnType<typeof outcome>;
  record: BotRecord;
  onSaved: () => void;
  leave: () => void;
  rematch: () => void;
};

export default function GameResult({ result, record, onSaved, leave, rematch }: Props) {
  const { guest, prompt } = useGuest();
  function exportGame() {
    const game = new Chess();
    for (const { lan } of record.moves) game.move(lan);
    game.setHeader("White", record.side === "white" ? "Player" : bots[record.bot].name);
    game.setHeader("Black", record.side === "black" ? "Player" : bots[record.bot].name);
    game.setHeader("Result", result.result);
    downloadPgn(game.pgn());
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(true);
  const [save, setSave] = useState<{ status: "local" | "saving" | "failed" } | { status: "saved"; id: string }>({ status: guest ? "local" : "saving" });
  const winner = result.result === "1-0" ? "White Won" : result.result === "0-1" ? "Black Won" : "Draw";
  const reason = record.ending === "timeout" ? "On time" : "By " + result.reason;
  const [stats, setStats] = useState<Mastery[number]>();
  const [revealed, setRevealed] = useState(false);

  // Saving is independent of the dialog. Closing it to replay moves never cancels or repeats the write.
  useEffect(() => {
    if (guest || save.status !== "saving") return;
    let active = true;
    apiFetch("/api/games", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ botGame: record }), keepalive: record.moves.length < 1000 })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!data.success || typeof data.id !== "string" || !data.id) throw new Error();
        if (data.mastery?.[record.bot]?.unlocked.includes(record.id)) achievementsChanged();
        if (active) {
          setSave({ status: "saved", id: data.id });
          setStats(data.mastery?.[record.bot]);
          onSaved();
        }
      })
      .catch(() => { if (active) setSave({ status: "failed" }); });
    return () => { active = false; };
  }, [guest, record, save.status, onSaved]);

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
      {save.status === "failed" ? "Save failed" : "Result"}
    </button>
    <dialog ref={dialog} aria-labelledby="game-outcome" aria-describedby="game-reason"
      onCancel={() => setOpen(false)}
      className="fixed inset-auto m-0 max-h-[calc(100dvh-24px)] w-[min(22rem,calc(100vw-3rem))] rounded-2xl border border-border bg-surface p-5 text-center text-foreground shadow-2xl backdrop:bg-black/40">
      <button aria-label="Close result" className="absolute right-2 top-2 rounded-lg p-2 text-muted hover:text-foreground" onClick={() => setOpen(false)}>
        <X size={19} />
      </button>
      <h2 id="game-outcome" className="mt-1 text-3xl font-bold tracking-tight">{winner}</h2>
      <p id="game-reason" className="mb-6 mt-1 text-sm font-semibold text-muted">{reason}</p>
      {stats?.unlocked.includes(record.id) && <div className="mb-4 flex flex-col items-center text-sm font-semibold">
        Bot mastery unlocked
        <EarnedBadges stats={stats} game={record.id} />
      </div>}
      {save.status === "local" ? <div className="grid gap-2">
        <p className="text-xs text-muted">This game hasn’t been saved.</p>
        <button className={button + " text-primary"} onClick={() => guest ? prompt("save") : setSave({ status: "saving" })}>
          {guest ? "Log in to save game" : "Save to My Games"}
        </button>
        {guest && <button className={button} onClick={() => prompt("review")}>Unlock game review</button>}
        <button className={button} onClick={exportGame}>Download PGN</button>
      </div> : save.status === "saved" ?
        <Link href={"/games/" + encodeURIComponent(save.id) + "?tab=review"}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gold font-bold text-primary-foreground hover:brightness-110">
          <ClipboardCheck size={20} /> Game Review
        </Link> : save.status === "failed" ?
        <div role="alert" className="text-sm">Couldn’t save your game.
          <button className={button + " mt-2 w-full text-gold"} onClick={() => setSave({ status: "saving" })}>Retry save</button>
        </div> :
        <p role="status" className="flex min-h-12 items-center justify-center gap-2 text-sm text-muted">
          <LoaderCircle className="motion-safe:animate-spin" size={16}/> Saving game…
        </p>}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button className={button} disabled={save.status !== "saved" && save.status !== "local"} onClick={leave}>New Game</button>
        <button className={button} disabled={save.status !== "saved" && save.status !== "local"} onClick={rematch}>Rematch</button>
      </div>
    </dialog>
    {!revealed && stats?.legendaryGame === record.id &&
      <LegendaryUnlock index={record.bot} close={() => setRevealed(true)} />}
  </>;
}
