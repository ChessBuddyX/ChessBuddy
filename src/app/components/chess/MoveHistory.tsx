"use client";

import { SkipBack, SkipForward, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

import type { VariationNode } from "@/types/chess/game";

interface MoveNavigationProps {
  goToFirstMove: () => void;
  goToPreviousMove: () => void;
  goToNextMove: () => void;
  goToLastMove: () => void;

  canGoBack: boolean;
  canGoForward: boolean;
}

interface MoveHistoryProps extends MoveNavigationProps {
  nodes: Record<string, VariationNode>;
  currentNodeId: string;
  goToNode: (nodeId: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function MoveNavigation({
  goToFirstMove,
  goToPreviousMove,
  goToNextMove,
  goToLastMove,
  canGoBack,
  canGoForward,
}: MoveNavigationProps) {
  const navButtonClass =
    "flex h-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface-elevated text-base text-cream transition-all hover:border-purple/40 hover:text-gold active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-border disabled:hover:text-cream";

  return (
    <div className="grid grid-cols-4 gap-2">
      <button
        type="button"
        onClick={goToFirstMove}
        disabled={!canGoBack}
        aria-label="Starting position"
        className={navButtonClass}
      >
        <SkipBack size={18} aria-hidden />
      </button>

      <button
        type="button"
        onClick={goToPreviousMove}
        disabled={!canGoBack}
        aria-label="Previous move"
        className={navButtonClass}
      >
        <ChevronLeft size={18} aria-hidden />
      </button>

      <button
        type="button"
        onClick={goToNextMove}
        disabled={!canGoForward}
        aria-label="Next main-line move"
        className={navButtonClass}
      >
        <ChevronRight size={18} aria-hidden />
      </button>

      <button
        type="button"
        onClick={goToLastMove}
        disabled={!canGoForward}
        aria-label="End of main line"
        className={navButtonClass}
      >
        <SkipForward size={18} aria-hidden />
      </button>
    </div>
  );
}

interface MoveRow {
  number: number;
  white?: VariationNode;
  black?: VariationNode;
}

export default function MoveHistory({
  nodes,
  currentNodeId,
  goToNode,
  isCollapsed,
  onToggleCollapse,
  ...navigation
}: MoveHistoryProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  /**
   * Get the full move number from the position
   * before this move was played.
   */
  function getMoveNumber(node: VariationNode): number {
    if (!node.parentId) return 1;

    const parent = nodes[node.parentId];

    if (!parent) return 1;

    return Number(parent.fen.split(" ")[5] || 1);
  }

  /**
   * Follow the explicitly selected main continuation.
   */
  function getMainLine(startId: string): VariationNode[] {
    const result: VariationNode[] = [];
    const visited = new Set<string>();

    let nodeId: string | null = startId;

    while (nodeId && !visited.has(nodeId)) {
      visited.add(nodeId);

      const node: VariationNode | undefined = nodes[nodeId];

      if (!node?.move) break;

      result.push(node);

      const mainChildId: string | null =
        node.mainChildId ?? node.childrenIds[0] ?? null;

      nodeId = mainChildId;
    }

    return result;
  }

  /**
   * Find alternative moves from the same position.
   */
  function getAlternatives(node: VariationNode): VariationNode[] {
    if (!node.parentId) return [];

    const parent = nodes[node.parentId];

    if (!parent) return [];

    return parent.childrenIds
      .filter((id) => id !== node.id)
      .map((id) => nodes[id])
      .filter((child): child is VariationNode => !!child);
  }

  /**
   * Render one clickable move.
   */
  function renderMoveButton(node: VariationNode, showNumber: boolean) {
    const number = getMoveNumber(node);

    const moveLabel = node.move?.color === "w" ? `${number}.` : `${number}...`;

    const isActive = currentNodeId === node.id;

    return (
      <button
        key={node.id}
        type="button"
        data-move-id={node.id}
        onClick={() => goToNode(node.id)}
        aria-current={isActive ? "step" : undefined}
        title={`Go to ${moveLabel} ${node.move?.san}`}
        className={`inline-flex min-h-9 max-lg:min-h-11 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold transition-all ${
          isActive
            ? "bg-primary text-primary-foreground shadow-[0_2px_10px_color-mix(in_srgb,var(--gold)_25%,transparent)]"
            : "text-cream hover:bg-surface-elevated hover:text-foreground"
        }`}
      >
        {showNumber && (
          <span
            className={`font-mono text-xs font-normal ${
              isActive ? "text-primary-foreground/75" : "text-muted"
            }`}
          >
            {moveLabel}
          </span>
        )}

        <span>{node.move?.san}</span>
      </button>
    );
  }

  /**
   * Render an alternative continuation.
   */
  function renderVariationLine(startNodeId: string, depth: number): ReactNode {
    const line = getMainLine(startNodeId);

    if (!line.length) return null;

    return (
      <div
        key={`variation-${startNodeId}`}
        className="border-l-2 border-purple/35 py-1 pl-2.5"
        style={{ marginLeft: `${depth * 10}px` }}
      >
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
          {line.map((node, index) => {
            const alternatives = index === 0 ? [] : getAlternatives(node);

            return (
              <div key={node.id} className="contents">
                {renderMoveButton(node, true)}

                {alternatives.map((alternative) => (
                  <div key={alternative.id} className="basis-full">
                    {renderVariationLine(alternative.id, depth + 1)}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /**
   * Build the main line into rows.
   */
  const mainLine = getMainLine(
    nodes.root?.mainChildId ?? nodes.root?.childrenIds[0] ?? "",
  );

  const rows = new Map<number, MoveRow>();

  for (const node of mainLine) {
    const number = getMoveNumber(node);

    const row = rows.get(number) ?? {
      number,
    };

    if (node.move?.color === "w") {
      row.white = node;
    } else {
      row.black = node;
    }

    rows.set(number, row);
  }

  const orderedRows = Array.from(rows.values()).sort(
    (a, b) => a.number - b.number,
  );

  /**
   * Automatically scroll to the active move.
   */
  useEffect(() => {
    if (isCollapsed || !currentNodeId) return;

    const container = scrollContainerRef.current;

    if (!container) return;

    const activeMove = container.querySelector<HTMLElement>(
      `[data-move-id="${CSS.escape(currentNodeId)}"]`,
    );

    if (!activeMove) return;

    // Only scroll the move list, even when the whole panel is below the board.
    const list = container.getBoundingClientRect();
    const move = activeMove.getBoundingClientRect();
    if (move.top < list.top) container.scrollTop += move.top - list.top;
    else if (move.bottom > list.bottom) container.scrollTop += move.bottom - list.bottom;
  }, [currentNodeId, nodes, isCollapsed]);

  /**
   * Render alternatives for both moves in a row.
   */
  function renderRowVariations(row: MoveRow) {
    const moves = [row.white, row.black].filter(
      (node): node is VariationNode => !!node,
    );

    return moves.flatMap((node) => {
      const alternatives = getAlternatives(node);

      return alternatives.map((alternative) => (
        <div
          key={alternative.id}
          className="border-y border-border/60 bg-background/55 py-1.5"
        >
          <div className="mb-1 flex items-center justify-between px-3">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-purple/80">
              Variation
            </span>
          </div>

          {renderVariationLine(alternative.id, 1)}
        </div>
      ));
    });
  }

  return (
    <section
      className={`flex min-h-0 flex-col overflow-hidden bg-surface text-foreground ${
        isCollapsed ? "h-auto" : "h-full"
      }`}
    >
      {/* Header - always visible */}
      <header className="flex shrink-0 items-center justify-between border-b border-border bg-background/60 px-3 py-2.5">
        <h3 className="text-sm font-semibold text-cream">Game History</h3>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-label={
            isCollapsed ? "Expand move history" : "Collapse move history"
          }
          title={isCollapsed ? "Expand history" : "Collapse history"}
          className="flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-gold"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`transition-transform duration-200 ${
              isCollapsed ? "rotate-180" : ""
            }`}
          >
            <path d="m18 15-6-6-6 6" />
          </svg>
        </button>
      </header>

      {/* Move list - removed when collapsed */}
      {!isCollapsed && (
        <div
          ref={scrollContainerRef}
          className="min-h-0 flex-1 overflow-y-auto py-1.5 max-[960px]:max-h-44 max-[960px]:flex-auto"
        >
          {orderedRows.length === 0 ? (
            <div className="flex min-h-24 flex-col items-center justify-center gap-2.5 px-4 text-center">
              <span
                aria-hidden="true"
                className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface-elevated text-xl text-purple/80"
              >
                ♟
              </span>

              <p className="text-sm text-muted">
                Select a piece, then its destination. Your moves will appear
                here.
              </p>
            </div>
          ) : (
            orderedRows.map((row) => (
              <div key={row.number}>
                {/* Main line row */}
                <div className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 px-3 py-1 even:bg-surface-elevated/45">
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {row.number}.
                  </span>

                  <div className="min-w-0">
                    {row.white && renderMoveButton(row.white, false)}
                  </div>

                  <div className="min-w-0">
                    {row.black && renderMoveButton(row.black, false)}
                  </div>
                </div>

                {/* Alternative continuations */}
                {renderRowVariations(row)}
              </div>
            ))
          )}
        </div>
      )}

      {/* Navigation - always visible */}
      <footer className="hidden shrink-0 border-t border-border bg-background/60 p-3 min-[960px]:block">
        <MoveNavigation {...navigation} />
      </footer>
    </section>
  );
}
