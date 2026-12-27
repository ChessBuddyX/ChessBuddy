"use client";

import { useBoardViewport } from "@/app/hooks/useBoardViewport";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpDown, BookOpen, ChartNoAxesCombined, ChevronDown, ClipboardCheck,
  History, Lightbulb,
} from "lucide-react";
import type { useChessGame } from "@/app/hooks/chess/useChessGame";
import { MoveNavigation } from "./MoveHistory";
import styles from "./MobileChessWorkspace.module.css";

type Game = ReturnType<typeof useChessGame>;
export type SidebarTab = "analysis" | "coach" | "explore" | "review";

const tools = [
  { tab: "analysis", label: "Analysis", icon: ChartNoAxesCombined },
  { tab: "coach", label: "Coach", icon: Lightbulb },
  { tab: "explore", label: "Explore", icon: BookOpen },
  { tab: "review", label: "Review", icon: ClipboardCheck },
  { tab: "moves", label: "Moves", icon: History },
] as const;

function MoveStrip({ game }: { game: Game }) {
  const strip = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const { nodes, currentPath, currentNode, currentNodeId } = game;

  // Show the selected variation in both directions, including moves just undone.
  const line = useMemo(() => {
    const path = currentPath.slice(1);
    const seen = new Set(currentPath.map((node) => node.id));
    let node = currentNode;
    while (node) {
      const id = node.lastVisitedChildId ?? node.mainChildId ?? node.childrenIds[0];
      if (!id || seen.has(id) || !nodes[id]) break;
      node = nodes[id];
      seen.add(id);
      path.push(node);
    }
    return path;
  }, [currentPath, currentNode, nodes]);

  useEffect(() => {
    const row = strip.current;
    if (!row) return;
    const center = () => {
      const button = active.current;
      row.scrollLeft = button ? button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2 : 0;
    };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(row);
    return () => observer.disconnect();
  }, [currentNodeId]);

  return (
    <div className={styles.strip} ref={strip} role="group" aria-label="Current line">
      {!line.length && <span>Drag a piece or tap two squares to start.</span>}
      {line.map(({ move, id }, index) => move && (
        <button key={id} ref={currentNodeId === id ? active : null}
          aria-current={currentNodeId === id ? "step" : undefined}
          onClick={() => game.goToNode(id)}>
          {(move.color === "w" || index === 0) && (
            <small>{move.before.split(" ")[5]}{move.color === "w" ? "." : "…"} </small>
          )}
          {move.san}
        </button>
      ))}
    </div>
  );
}

interface MobileWorkspaceProps {
  game: Game;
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
  avatar, avatarToggle, history, activeTab, selectTab, children,
}: MobileWorkspaceProps) {
  useBoardViewport();
  const [open, setOpen] = useState<SidebarTab | "moves" | null>(
    activeTab === "review" ? "review" : null,
  );
  const [expanded, setExpanded] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const turn = game.turn === "w" ? "White" : "Black";
  const status = game.isCheckmate ? "Checkmate" : game.isDraw ? "Draw" :
    game.isCheck ? `${turn} in check` : `${turn} to move`;

  function toggle(tab: NonNullable<typeof open>) {
    setExpanded(false);
    if (tab !== "moves") selectTab(open === tab ? "analysis" : tab);
    setOpen(open === tab ? null : tab);
    if (panel.current) panel.current.scrollTop = 0;
  }

  return (
    <section className={`cb-work ${styles.viewport}`} data-focus={focus}>
      <div className={styles.workspace} data-open={!!open} data-review={open === "review"} data-expanded={expanded} data-error={saveError}>
        <header className={styles.header}>
          <div className={styles.title}>
            <h1 title={title}>{title}</h1>
            <p role="status"><i data-turn={game.turn} />{status}</p>
          </div>
          <button aria-label="Flip board" onClick={onFlip}><ArrowUpDown size={18} /></button>
          {headerActions}
        </header>
        <div role="status" className={saveError ? styles.error : "sr-only"}>{saveStatus}</div>

        <div className={styles.stage}>
          <div className={styles.frame} data-meter={!!meter}>
            <div className={styles.board}>{board}</div>
            {meter}
          </div>
        </div>
        <MoveStrip game={game} />
        <div className={styles.controls}>
          <MoveNavigation
            goToFirstMove={game.goToFirstMove}
            goToLastMove={game.goToLastMove}
            goToPreviousMove={game.goToPreviousMove}
            goToNextMove={() => game.goToNextMove()}
            canGoBack={game.canGoBack}
            canGoForward={game.canGoForward}
          />
        </div>

        <div id="mobile-tools" ref={panel} className={styles.panel} hidden={!open}
          data-tool={open} role="region" aria-label={open ?? "Board tools"}>
          {/* Keep voice commentary running when its panel is folded away. */}
          <div hidden={open !== "coach"} className={styles.avatar}>
            {avatarToggle}
            {avatar}
          </div>
          {open === "review" && <button className={styles.expand} onClick={() => setExpanded(!expanded)}>{expanded ? "Show board" : "Expand review"}</button>}
          {open === "moves" ? history : open === activeTab && children}
        </div>
        <nav className={styles.tools} aria-label="Board tools">
          {tools.map(({ tab, label, icon: Icon }) => (
            <button key={tab} aria-controls="mobile-tools" aria-expanded={tab === open}
              onClick={() => toggle(tab)}>
              {tab === open ? <ChevronDown size={20} /> : <Icon size={20} />}
              {label}
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
