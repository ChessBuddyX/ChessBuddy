"use client";

import { playerStorage } from "@/app/playerStorage";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpDown, BookOpen, ChartNoAxesCombined, ChevronLeft, ChevronRight,
  ClipboardCheck, GripHorizontal, History, Lightbulb, SkipBack, SkipForward, X,
} from "lucide-react";
import { useBoardViewport } from "@/app/hooks/useBoardViewport";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import type { useChessGame } from "@/app/hooks/chess/useChessGame";
import styles from "./MobileChessWorkspace.module.css";

type Game = ReturnType<typeof useChessGame>;
export type SidebarTab = "analysis" | "coach" | "explore" | "review";
type Tool = SidebarTab | "moves";

const tools = [
  { tab: "analysis", label: "Analysis", icon: ChartNoAxesCombined },
  { tab: "coach", label: "Coach", icon: Lightbulb },
  { tab: "explore", label: "Explore", icon: BookOpen },
  { tab: "review", label: "Review", icon: ClipboardCheck },
  { tab: "moves", label: "Moves", icon: History },
] as const;

function MoveControls({ game, toggle, next }: { game: Game; toggle: () => void; next: () => void }) {
  const move = game.currentNode.move;
  const label = move ? move.before.split(" ")[5] + (move.color === "w" ? ". " : "… ") + move.san : "Start";
  return (
    <div className={styles.controls} role="group" aria-label="Move navigation">
      <button aria-label="Starting position" disabled={!game.canGoBack} onClick={game.goToFirstMove}><SkipBack/></button>
      <button aria-label="Previous move" disabled={!game.canGoBack} onClick={game.goToPreviousMove}><ChevronLeft/></button>
      <button className={styles.current} aria-label={label + ". Toggle move history"} onClick={toggle}>{label}</button>
      <button aria-label="Next move" disabled={!game.canGoForward} onClick={next}><ChevronRight/></button>
      <button aria-label="End of main line" disabled={!game.canGoForward} onClick={game.goToLastMove}><SkipForward/></button>
    </div>
  );
}

const splitKey = "chessbuddy.mobileSplit.v1";

function SplitHandle() {
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{id: number; offset: number} | null>(null);
  const across = useMediaQuery("(orientation: landscape)");
  const initial = across ? 55 : 72;
  const [custom, setCustom] = useState(() => {
    try {
      const saved = Number(playerStorage.getItem(splitKey));
      if (saved >= 35 && saved <= 75) return saved;
    } catch { /* Storage is optional. */ }
    return undefined;
  });
  const value = custom ?? initial;

  // Resize just the grid, without rerendering the board on every pointer move.
  useLayoutEffect(() => {
    handle.current?.parentElement?.style.setProperty("--split", value + "%");
  }, [value]);

  function resize(percent: number, commit = false) {
    const bounded = Math.max(35, Math.min(75, Math.round(percent)));
    const next = bounded === initial ? undefined : bounded;
    setCustom(next);
    if (commit) {
      try {
        if (next === undefined) playerStorage.removeItem(splitKey);
        else playerStorage.setItem(splitKey, String(next));
      } catch { /* Keep the in-memory size. */ }
    }
  }

  return (
    <div ref={handle} role="slider" tabIndex={0} className={styles.handle}
      aria-label="Resize board" aria-orientation={across ? "horizontal" : "vertical"}
      aria-valuemin={35} aria-valuemax={75} aria-valuenow={value}
      onKeyDown={event => {
        const changes: Record<string,number> = { ArrowLeft:-5, ArrowUp:-5, ArrowRight:5, ArrowDown:5, Home:-100, End:100 };
        if (!Object.hasOwn(changes, event.key)) return;
        event.preventDefault();
        resize(value + changes[event.key], true);
      }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        const rect = event.currentTarget.getBoundingClientRect();
        drag.current = { id:event.pointerId, offset:across ? event.clientX - rect.left : event.clientY - rect.top };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start || start.id !== event.pointerId) return;
        const rect = event.currentTarget.parentElement!.getBoundingClientRect();
        const distance = across ? event.clientX - rect.left : event.clientY - rect.top;
        resize(100 * (distance - start.offset) / (across ? rect.width : rect.height));
      }}
      onLostPointerCapture={event => {
        if (event.pointerId !== drag.current?.id) return;
        drag.current = null;
        resize(value, true);
      }}
      onDoubleClick={() => resize(initial, true)}>
      <GripHorizontal size={18} />
    </div>
  );
}

interface MobileWorkspaceProps {
  game: Game;
  allowReview: boolean;
  showAnalysis: boolean;
  title: string;
  focus: boolean;
  onFlip: () => void;
  headerActions: ReactNode;
  saveStatus: string;
  saveError: boolean;
  board: ReactNode;
  meter: ReactNode;
  avatar: ReactNode;
  avatarToggle: ReactNode;
  history: ReactNode;
  activeTab: SidebarTab;
  selectTab: (tab: SidebarTab) => void;
  children: ReactNode;
}

export default function MobileChessWorkspace({
  game, title, focus, onFlip, headerActions, saveStatus, saveError, board, meter,
  avatar, avatarToggle, history, activeTab, selectTab, children, allowReview, showAnalysis,
}: MobileWorkspaceProps) {
  useBoardViewport();
  const [open, setOpen] = useState<Tool | null>(activeTab);
  const [expanded, setExpanded] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const positions = useRef<Partial<Record<Tool, number>>>({});
  const turn = game.turn === "w" ? "White" : "Black";
  const status = game.isCheckmate ? "Checkmate" : game.isDraw ? "Draw" :
    game.isCheck ? turn + " in check" : turn + " to move";

  // Scope the mobile navigation and chat placement to this workspace.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add(styles.mobileGame);
    return () => root.classList.remove(styles.mobileGame);
  }, []);

  useLayoutEffect(() => {
    if (open && panel.current && (open === "moves" || open === activeTab)) {
      panel.current.scrollTop = positions.current[open] ?? 0;
    }
  }, [open, activeTab]);

  function toggle(tab: Tool | null) {
    if (open && panel.current) positions.current[open] = panel.current.scrollTop;
    const next = open === tab ? null : tab;
    if (!next) setExpanded(false);
    if (next && next !== "moves" && next !== activeTab) selectTab(next);
    setOpen(next);
  }

  return (
    <section className={`cb-work ${styles.viewport}`} data-focus={focus} data-open={!!open} data-expanded={expanded}>
      <header className={styles.header}>
        <div className={styles.title}>
          <h1 title={title}>{title}</h1>
          <p role="status"><i data-turn={game.turn} />
            {!allowReview && !game.isGameOver && !game.isCheck
              ? <>{turn}<span className="max-[399px]:sr-only"> to move</span></>
              : status}
          </p>
        </div>
        <button aria-label="Flip board" onClick={onFlip}><ArrowUpDown size={18} /></button>
        {headerActions}
      </header>
      <div role="status" className={saveError ? styles.error : "sr-only"}>{saveStatus}</div>

      <div className={styles.space}>
        <div className={styles.play}>
          <div className={styles.stage}>
            <div className={styles.frame} data-meter={!!meter}>
              <div className={styles.board}>{board}</div>
              {meter}
            </div>
          </div>
          <MoveControls game={game} toggle={() => toggle("moves")} next={() => {
            if (game.availableVariations.length <= 1) game.goToNextMove();
            else if (open !== "moves") toggle("moves");
            else panel.current?.querySelector<HTMLButtonElement>("[data-move-choices] button")?.focus();
          }} />
        </div>
        <SplitHandle/>
        <div className={styles.bar}>
          <b>{tools.find(item => item.tab === open)?.label}</b>
          <button onClick={() => setExpanded(!expanded)} aria-expanded={expanded} aria-controls="mobile-tools">
            {expanded ? "Show board" : "Expand"}
          </button>
          <button aria-label="Close tool" onClick={() => toggle(null)}><X size={17}/></button>
        </div>
        <div id="mobile-tools" ref={panel} className={styles.panel} hidden={!open}
          data-tool={open} role="region" aria-label={open ?? "Board tools"}>
          {avatarToggle && <div hidden={open !== "coach"} className={styles.avatar}>
            {avatarToggle}
            {avatar}
          </div>}
          {open === "moves" ? history : open === activeTab && children}
          {open === "analysis" && activeTab === open && !showAnalysis && (
            <p className={styles.hint}>Turn on analysis to see the evaluation and suggested moves. Drag the grip to resize the board or tap Analysis to close this panel.</p>
          )}
        </div>
      </div>

      <nav className={styles.tools} aria-label="Board tools">
        {tools.filter(tool => allowReview || tool.tab !== "review").map(({ tab, label, icon: Icon }) => (
          <button key={tab} aria-controls="mobile-tools" aria-expanded={tab === open}
            onClick={() => toggle(tab)}>
            <Icon size={19} />
            {label}
          </button>
        ))}
      </nav>
    </section>
  );
}
