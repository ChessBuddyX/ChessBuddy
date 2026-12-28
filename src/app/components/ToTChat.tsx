"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ArrowUp, LoaderCircle, RotateCcw, X } from "lucide-react";
import { ToTMascot, type DgtPalette, type MascotMood } from "./ToTMascot";
import { useToTPlacement } from "./useToTPlacement";
import styles from "./ToTChat.module.css";

type Message = { role: "assistant" | "user"; content: string };

const themePalette: DgtPalette = {
  body: "var(--surface-elevated)",
  bodyStroke: "var(--purple)",
  screenTop: "var(--eval-surface, var(--surface))",
  screenBottom: "var(--eval-black, var(--background))",
  leftLever: "var(--primary)",
  rightLever: "var(--purple)",
  primaryEye: "var(--primary)",
  goodEye: "var(--green)",
  divider: "var(--purple)",
  barOne: "var(--primary)",
  barTwo: "var(--purple)",
};

function ToT({ mood }: { mood: MascotMood }) {
  // Keep the outgoing expression mounted while the idle layer fades in.
  const [reaction, setReaction] = useState(mood);
  if (mood !== "idle" && reaction !== mood) setReaction(mood);

  return (
    <span className={styles.mascot}>
      <span className={styles.layer} data-active={mood === "idle"}>
        <ToTMascot mood="idle" palette={themePalette} />
      </span>
      {reaction !== "idle" && (
        <span className={styles.layer} data-active={mood !== "idle"}>
          <ToTMascot mood={reaction} palette={themePalette} />
        </span>
      )}
    </span>
  );
}

export default function ToTChat({ mood }: { mood: MascotMood }) {
  const path = usePathname();
  const [, section, id] = path.split("/");
  if (!["games", "openings", "puzzles", "dashboard"].includes(section)) return null;
  const gameId = section === "games" && /^[a-f0-9]{24}$/i.test(id) ? id : undefined;
  return <Conversation mood={mood} gameId={gameId} />;
}

function Conversation({ mood, gameId }: { mood: MascotMood; gameId?: string }) {
  const { launcher, style } = useToTPlacement();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const [modal, setModal] = useState<HTMLDialogElement | null>(null);
  useEffect(() => {
    // Native modal dialogs make every element outside them inert, even fixed buttons.
    const sync = () => setModal(Array.from(document.querySelectorAll<HTMLDialogElement>("dialog:modal")).at(-1) ?? null);
    const observer = new MutationObserver(records => {
      if (records.some(record => record.type === "attributes" ||
        [...record.addedNodes, ...record.removedNodes].some(node =>
          node instanceof Element && (node.matches("dialog") || node.querySelector("dialog"))))) sync();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["open"] });
    sync();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, busy, error]);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true);
    setError("");
    setDraft("");
    setMessages([...messages, { role: "user", content: question }]);
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question, gameId,
          history: messages.slice(-6).map(m => ({ ...m, content: m.content.slice(0, 1600) })),
        }),
      });
      if (!response.ok) throw new Error(String(response.status));
      const { answer } = await response.json();
      setMessages(prev => [...prev, { role: "assistant", content: answer }]);
    } catch (err) {
      setMessages(messages);
      setDraft(question);
      setError(err instanceof Error && err.message === "401" ? "Sign in again to continue." : "I couldn't load your answer. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const rewardSlot = modal?.querySelector("[data-tot-reward]");
  const button = (
    <button type="button" aria-label="Chat with ToT, your AI chess coach" popoverTarget="tot-chat"
      {...(rewardSlot ? {} : launcher)} style={rewardSlot ? undefined : style}
      title={rewardSlot ? "Chat with ToT" : "Drag or use arrow keys to move ToT. Press Home to reset."}
      className={rewardSlot ? "size-full cursor-pointer rounded-full" : `${style ? styles.placed : ""} fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-2147483647 size-12 touch-none cursor-grab select-none rounded-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.4)] active:cursor-grabbing sm:right-6 sm:size-14`}>
      <ToT mood={busy ? "thinking" : mood} />
      {mood === "checkmate" && !rewardSlot && <span role="status" className={styles.mate}>Checkmate!</span>}
    </button>
  );
  const chat = (
    <>
      {rewardSlot ? createPortal(button, rewardSlot) : button}
      <section popover="auto" id="tot-chat" ref={panel} aria-label="ToT AI chat"
        style={style}
        onToggle={e => {
          if (e.currentTarget.matches(":popover-open") && log.current) log.current.scrollTop = log.current.scrollHeight;
        }}
        className={`${style ? styles.placed : ""} fixed inset-auto right-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] m-0 h-[min(34rem,88dvh)] w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-border bg-surface text-sm text-foreground shadow-2xl shadow-black/50 sm:right-6 [&:popover-open]:flex`}>
        <header className="flex items-center gap-3 border-b border-border p-4">
          <span className="size-9"><ToT mood={busy ? "thinking" : mood} /></span>
          <div className="flex-1"><h2 className="font-bold">ToT</h2><p className="text-xs text-muted">AI chess coach</p></div>
          {!!messages.length && <button disabled={busy} aria-label="Clear chat" className="cursor-pointer p-2 text-muted hover:text-foreground" onClick={() => { setMessages([]); setError(""); setDraft(""); }}><RotateCcw size={16} /></button>}
          <button aria-label="Close chat" className="cursor-pointer p-2" onClick={() => panel.current?.hidePopover()}><X size={19} /></button>
        </header>
        <div role="log" ref={log} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-background/60 p-4 leading-relaxed">
          <p className="font-semibold">Hi, I’m ToT!</p>
          <p className="text-muted">Ask me about your games, puzzles or how to use ChessBuddy.</p>
          {!messages.length && ["What should I improve first?", "Which tactics do I miss?", "What's my puzzle rating?"].map(q =>
            <button key={q} onClick={() => ask(q)} className="block cursor-pointer rounded-2xl border border-purple/25 bg-purple/5 px-3 py-2 text-left text-xs font-medium text-purple hover:bg-purple/15">{q}</button>)}
          {messages.map((m, i) => <p key={i} className={`w-fit max-w-[92%] rounded-2xl px-3 py-2 whitespace-pre-wrap wrap-anywhere ${m.role === "user" ? "ml-auto rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-surface-elevated"}`}>{m.content}</p>)}
          {busy && <p className="flex items-center gap-2 text-xs text-muted"><LoaderCircle size={15} className="motion-safe:animate-spin" /> Thinking…</p>}
          {error && <p role="alert" className="text-rose-300">{error}</p>}
        </div>
        <form className="border-t border-border p-3" onSubmit={e => { e.preventDefault(); void ask(draft); }}>
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-background p-1.5 focus-within:border-purple">
            <input aria-label="Ask ToT" placeholder="Ask ToT…" maxLength={800} readOnly={busy} value={draft} onChange={e => setDraft(e.target.value)} className="min-w-0 flex-1 bg-transparent px-2 text-base focus-visible:outline-none! sm:text-sm" />
            <button aria-label="Send" disabled={busy || !draft.trim()} className="grid size-9 cursor-pointer place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-40"><ArrowUp size={18} /></button>
          </div>
          <p className="mt-2 text-center text-[11px] text-muted">Groq processes chat and relevant stats. AI can err.</p>
        </form>
      </section>
    </>
  );
  return modal ? createPortal(chat, modal) : chat;
}
