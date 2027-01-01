"use client";

import { apiFetch } from "@/app/clientRequests";
import { useAccess } from "../AccessSession";
import { memo, useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useGuest } from "./guest/GuestProvider";
import { heroes } from "../warriors/WarriorArt";
import { Warrior } from "../warriors/Warriors";
import { availableBuddy, BuddyQuestionContext, chatBuddyName, selectBuddy, useBuddy, useBuddyProgress, type LearnQuestion } from "./useBuddy";
import { setChatTextSize, useChatTextSize, useToTSize } from "./useToTSize";
import { buddyNames, chatVoice, greetings, woodpeckerPraise, type BuddyName } from "../buddyChat";
import HoverPhrases from "./HoverPhrases";
import ChatPosition, { positionLabel } from "./ChatPosition";
import type { BuddyReaction } from "./useToTReaction";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, LoaderCircle, Maximize2, MessageCircle, Minimize2, MoveDiagonal2, RotateCcw, Send, X } from "lucide-react";
import { ToTMascot, type DgtPalette, type MascotMood } from "./ToTMascot";
import { useToTPlacement } from "./useToTPlacement";
import styles from "./ToTChat.module.css";

type Message = { role: "assistant" | "user"; content: string; fen?: string };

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

export function ToT({ mood }: { mood: MascotMood }) {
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

export const Buddy = memo(function Buddy({ name, mood }: { name: string; mood: MascotMood }) {
  const hero = heroes.find(item => item.name === name);
  return hero ? <span className={styles.mascot}><Warrior hero={hero} mood={mood} /></span> : <ToT mood={mood} />;
});

function Callout({ name, mood, praise }: BuddyReaction & { name: BuddyName }) {
  const line = mood === "checkmate" ? "Checkmate!" : praise !== undefined ? woodpeckerPraise[name][praise] : null;
  return line ? <span key={line} role="status" className={styles.mate}>{line}</span> : null;
}

// Native modal dialogs make every element outside them inert, even fixed buttons.
function useActiveDialog(enabled: boolean) {
  const [modal, setModal] = useState<HTMLDialogElement | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const sync = () => setModal(Array.from(document.querySelectorAll<HTMLDialogElement>("dialog:modal")).at(-1) ?? null);
    const observer = new MutationObserver(records => {
      if (records.some(record => record.type === "attributes" ||
        [...record.addedNodes, ...record.removedNodes].some(node =>
          node instanceof Element && (node.matches("dialog") || node.querySelector("dialog"))))) sync();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["open"] });
    sync();
    return () => observer.disconnect();
  }, [enabled]);
  return enabled ? modal : null;
}

export default function ToTChat({ mood, praise }: BuddyReaction) {
  const { guest, prompt } = useGuest();
  const saved = useBuddy();
  const size = useToTSize();
  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--tot-scale", String(size / 100));
  }, [size]);
  const path = usePathname();
  const tab = useSearchParams().get("tab");
  const [, section, id] = path.split("/");
  const enabled = ["analysis", "games", "openings", "puzzles", "dashboard", "settings", "learn"].includes(section);
  const modal = useActiveDialog(enabled && (!guest || section === "learn"));
  if (!enabled || (section === "puzzles" && tab === "rush")) return null;
  if (guest) {
    const name = chatBuddyName(saved);
    const reward = modal?.querySelector('[data-tot-reward="woodpecker"]');
    if (reward) return createPortal(<div className={styles.rewardBuddy}>
      <Buddy name={name} mood={mood} />
      <Callout name={name} mood={mood} praise={praise} />
    </div>, reward);
    return <>
      <button aria-label="Ask Coach · Log in or sign up" aria-haspopup="dialog"
        onClick={() => prompt("coach")} className={`${styles.launcher} fixed right-4 bottom-4 z-50 cursor-pointer rounded-full`}>
        <Buddy name={name} mood={mood} />
        <Callout name={name} mood={mood} praise={praise} />
      </button>
      {section === "learn" && <AskSelection name={name} onAsk={() => prompt("coach")} />}
    </>;
  }
  const gameId = section === "games" && /^[a-f0-9]{24}$/i.test(id) ? id : undefined;
  return <Conversation mood={mood} praise={praise} gameId={gameId} modal={modal} />;
}

function AskSelection({ name, onAsk }: { name: string; onAsk: (text: string) => void }) {
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const clear = () => setSelection(null);
    const update = () => {
      const selected = window.getSelection();
      if (!selected?.rangeCount || selected.isCollapsed) return clear();
      const range = selected.getRangeAt(0);
      for (const node of [range.startContainer, range.endContainer]) {
        const element = node instanceof Element ? node : node.parentElement;
        if (element?.closest("#tot-chat, input, textarea, [contenteditable], [data-ask-buddy]")) return clear();
      }
      const text = selected.toString().trim();
      const rect = range.getBoundingClientRect();
      if (!text || !rect.height || rect.bottom < 0 || rect.top > innerHeight) return clear();
      setSelection({
        text,
        x: Math.max(0, Math.min(innerWidth, rect.left + rect.width / 2)),
        y: rect.top >= 60 ? rect.top - 54 : Math.min(rect.bottom + 10, innerHeight - 52),
      });
    };
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") clear(); };
    document.addEventListener("selectionchange", update);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("selectionchange", update);
      document.removeEventListener("keydown", dismiss);
    };
  }, []);
  const visible = !!selection;
  useEffect(() => {
    if (!visible) return;
    const dismiss = () => setSelection(null);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [visible]);

  if (!selection) return null;
  return (
    <button type="button" data-ask-buddy="" onPointerDown={event => event.preventDefault()}
      onClick={() => {
        window.getSelection()?.removeAllRanges();
        setSelection(null);
        onAsk(selection.text);
      }}
      style={{ left: selection.x, top: selection.y, translate: `clamp(${8 - selection.x}px, -50%, calc(100vw - ${selection.x + 8}px - 100%)) 0` }}
      className="fixed z-2147483647 flex min-h-11 w-max max-w-[calc(100vw-1rem)] cursor-pointer select-none items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-primary shadow-lg hover:bg-surface-elevated">
      <MessageCircle size={16} /> Ask {name}
    </button>
  );
}

const Reply = memo(function Reply({ name, text }: { name: BuddyName; text: string }) {
  return (
    <div className={styles.reply}>
      <small>{name}</small>
      <p><HoverPhrases text={chatVoice(name, text)} /></p>
    </div>
  );
});

function Conversation({ mood, praise, gameId, modal }: BuddyReaction & { gameId?: string; modal: HTMLDialogElement | null }) {
  const saved = useBuddy();
  const limited = useAccess()?.limited !== false;
  const [open, setOpen] = useState(false);
  const { completed, hasFullAccess, preferences } = useBuddyProgress(open || saved === "The Eternal Pawn");
  const name = buddyNames.find(b => b === availableBuddy(saved, completed, hasFullAccess, preferences)) ?? "ToT";
  const { launcher, style } = useToTPlacement();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [attached, setAttached] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chatBuddy, setChatBuddy] = useState(name);
  const pending = useRef<AbortController | null>(null);
  const learnQuestion = useContext(BuddyQuestionContext);
  useLayoutEffect(() => () => pending.current?.abort(), [name]);

  function clearChat() {
    setMessages([]);
    setAttached(undefined);
    setDraft("");
    setError("");
    setBusy(false);
  }

  // Reset the conversation without remounting the open, positioned popover.
  if (chatBuddy !== name) {
    setChatBuddy(name);
    clearChat();
  }
  const log = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const textSize = useChatTextSize();
  const [maximized, setMaximized] = useState(false);
  const [frame, setFrame] = useState<{ left: number; top: number; width?: number; height?: number }>();
  const width = maximized ? "46rem" : frame?.width ? frame.width + "px" : "23rem";
  const height = maximized ? "40rem" : frame?.height ? frame.height + "px" : "34rem";
  const sizeLabel = maximized ? "Restore chat size" : "Maximize chat";

  function adjust(event: ReactPointerEvent<HTMLElement>, resize = false) {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("button")) return;
    const handle = event.currentTarget;
    const rect = panel.current!.getBoundingClientRect();
    const { clientX, clientY, pointerId } = event;
    handle.setPointerCapture(pointerId);
    function move(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - clientX, dy = e.clientY - clientY;
      const maxWidth = document.documentElement.clientWidth - 24;
      const maxHeight = document.documentElement.clientHeight - 24;
      const width = resize ? Math.min(maxWidth, Math.max(280, rect.width + dx)) : rect.width;
      const height = resize ? Math.min(maxHeight, Math.max(380, rect.height + dy)) : rect.height;
      if (resize) setMaximized(false);
      setFrame({
        left: Math.max(12, Math.min(rect.left + (resize ? 0 : dx), maxWidth + 12 - width)),
        top: Math.max(12, Math.min(rect.top + (resize ? 0 : dy), maxHeight + 12 - height)),
        width: resize ? width : frame?.width,
        height: resize ? height : frame?.height,
      });
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", () => handle.removeEventListener("pointermove", move), { once: true });
  }

  function cycle(direction: number) {
    const choices = buddyNames.filter(buddy => availableBuddy(buddy, completed, hasFullAccess, preferences) === buddy);
    selectBuddy(choices[(choices.indexOf(name) + direction + choices.length) % choices.length]);
  }
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, busy, error]);

  useImperativeHandle(learnQuestion, () => (question, context) => {
    panel.current?.showPopover();
    if (!busy && !pending.current) void ask(question, context);
  });

  async function ask(text: string, context?: LearnQuestion, fen?: string) {
    const question = text.trim();
    if (!question || busy || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    if (!context) setDraft("");
    if (fen) setAttached(undefined);
    setMessages([...messages, { role: "user", content: question, fen }]);
    try {
      const response = await apiFetch("/api/coach", {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question, gameId: fen ? undefined : gameId, buddy: name, fen,
          ...(context && ("trainingFocus" in context ? context : { lessonComparison: context })),
          history: messages.slice(-6).map(m => ({ role: m.role, content: m.content.slice(0, 1600) })),
        }),
      });
      if (!response.ok) throw new Error(String(response.status));
      const { answer } = await response.json();
      if (!controller.signal.aborted) setMessages(prev => [...prev, { role: "assistant", content: answer }]);
    } catch (err) {
      if (controller.signal.aborted) return;
      setMessages(messages);
      if (!context) setDraft(question);
      if (fen) setAttached(fen);
      setError(err instanceof Error && err.message === "401" ? "Sign in again to continue."
        : err instanceof Error && err.message === "503" ? "AI chat is temporarily unavailable. Please try again in a moment."
        : "I couldn't load your answer. Please try again.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  const position = frame ? {
    left: `min(${frame.left}px, 100% - min(${width}, 100% - 24px) - 12px)`,
    top: `min(${frame.top}px, 100dvh - min(${height}, 100dvh - 24px) - 12px)`,
  } : style;
  const rewardSlot = modal?.querySelector("[data-tot-reward]");
  const button = (
    <button type="button" hidden={open} aria-label={`Chat with ${name}, your AI chess coach`} popoverTarget="tot-chat"
      {...(rewardSlot ? {} : launcher)} style={rewardSlot ? undefined : style}
      title={rewardSlot ? `Chat with ${name}` : `Drag or use arrow keys to move ${name}. Press Home to reset.`}
      className={rewardSlot ? `${styles.rewardBuddy} cursor-pointer rounded-full` : `${styles.launcher} ${style ? styles.placed : ""} fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-2147483647 touch-none cursor-grab select-none rounded-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.4)] active:cursor-grabbing sm:right-6`}>
      <Buddy name={name} mood={busy ? "thinking" : mood} />
      {(!rewardSlot || rewardSlot.getAttribute("data-tot-reward") === "woodpecker") &&
        <Callout name={name} mood={mood} praise={praise} />}
    </button>
  );
  const chat = (
    <>
      {rewardSlot ? createPortal(button, rewardSlot) : button}
      {!busy && <AskSelection key={name} name={name} onAsk={text => {
        const question = (draft.trim() || "Explain this:") + " " + text.replace(/\s+/g, " ");
        setDraft(question.slice(0, 800));
        setError(question.length > 800 ? "Selection trimmed to fit the 800-character limit." : "");
        panel.current?.showPopover();
        input.current?.focus();
      }} />}
      <section popover="auto" id="tot-chat" ref={panel} aria-label={`${name} AI chat`}
        style={{ ...position, width, height }}
        onToggle={e => {
          const visible = e.currentTarget.matches(":popover-open");
          setOpen(visible);
          if (visible && log.current) log.current.scrollTop = log.current.scrollHeight;
        }}
        className={`${styles.journal} ${!frame && style ? styles.placed : ""}`}>
        <header className={styles.handle} onPointerDown={e => adjust(e)} onDoubleClick={e => {
          if ((e.target as Element).closest("button")) return;
          setFrame(undefined);
          setMaximized(false);
        }} title="Drag to move · Double-click to reset layout">
          <div className={styles.textSize} role="group" aria-label="Chat text size">
            <button type="button" disabled={textSize <= 90} aria-label="Decrease text size" title="Decrease text size"
              onClick={() => setChatTextSize(textSize - 10)}>A−</button>
            <button type="button" aria-label={`Text size ${textSize}%. Reset to 100%`} title="Reset text size"
              onClick={() => setChatTextSize(100)}>{textSize}%</button>
            <button type="button" disabled={textSize >= 150} aria-label="Increase text size" title="Increase text size"
              onClick={() => setChatTextSize(textSize + 10)}>A+</button>
          </div>
          <span className={styles.portrait}><Buddy name={name} mood={busy ? "thinking" : mood} /></span>
          <div className={styles.actions}>
            {!!messages.length && <button type="button" disabled={busy} aria-label="Clear chat" title="Clear chat" onClick={clearChat}><RotateCcw size={16} /></button>}
            <button type="button" aria-label={sizeLabel} title={sizeLabel} onClick={() => setMaximized(value => !value)}>
              {maximized ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}
            </button>
            <button type="button" aria-label="Close chat" title="Close chat" onClick={() => panel.current?.hidePopover()}><X size={19} /></button>
          </div>
        </header>
        <div className={styles.person}>
          <button disabled={limited || busy} aria-label="Previous buddy" onClick={() => cycle(-1)}><ChevronLeft size={17} /></button>
          <h2>{name}</h2>
          <button disabled={limited || busy} aria-label="Next buddy" onClick={() => cycle(1)}><ChevronRight size={17} /></button>
        </div>
        <div role="log" ref={log} className={styles.log} style={{ fontSize: textSize + "%" }}>
          {!messages.length && <>
            <Reply name={name} text={greetings[name]} />
            {(attached ? ["What should I play here and why?", "What threats should I watch for?"]
              : ["What should I improve first?", "Which tactics do I miss?", "What's my puzzle rating?"]).map(q =>
              <button key={q} onClick={() => ask(q, undefined, attached)}>{q}</button>)}
          </>}
          {messages.map((m, i) => m.role === "assistant"
            ? <Reply key={i} name={name} text={m.content} />
            : <div key={i} className={styles.question}><small>You{m.fen && " · " + positionLabel(m.fen)}</small><p>{m.content}</p></div>)}
          {busy && <p className="flex items-center gap-2 text-xs text-muted"><LoaderCircle size={15} className="motion-safe:animate-spin" /> Thinking…</p>}
          {error && <p role="alert" className="text-sm text-foreground">{error}</p>}
        </div>
        <ChatPosition key={name} modal={modal} open={open} fen={attached} busy={busy} onChange={value => {
          setAttached(value);
          input.current?.focus();
        }} onSend={fen => void ask(draft, undefined, fen)}>
          <div className={styles.compose} style={{ fontSize: textSize + "%" }}>
            <textarea ref={input} aria-label={`Ask ${name}`} placeholder={`Ask ${name}…`}
              title="Enter to send · Shift+Enter for a new line" rows={Math.min(5, draft.split("\n").length)}
              maxLength={800} readOnly={busy} value={draft} onChange={e => setDraft(e.target.value)}
              onKeyDown={e => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (!busy && draft.trim()) e.currentTarget.form?.requestSubmit();
              }}/>
            <button aria-label="Send" disabled={busy || !draft.trim()}><Send size={17} /></button>
          </div>
        </ChatPosition>
        <div className={styles.resize} title="Resize chat" onPointerDown={e => adjust(e, true)}><MoveDiagonal2 size={17} /></div>
      </section>
    </>
  );
  if (!availableBuddy(name, completed, hasFullAccess, preferences)) return null;
  return modal ? createPortal(chat, modal) : chat;
}
