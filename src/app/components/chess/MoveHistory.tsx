"use client";

import { SkipBack, SkipForward, ChevronLeft, ChevronRight, ChevronDown, GitBranch, History, Ellipsis, Trash2, ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { useChessGame } from "@/app/hooks/chess/useChessGame";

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
  actions?: Pick<ReturnType<typeof useChessGame>, "deleteVariation" | "annotateMove" | "promoteVariation">;
  nodes: Record<string, VariationNode>;
  currentPath: VariationNode[];
  goToNextMove: (childId?: string) => void;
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
        aria-label="Next move"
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
  currentPath,
  goToNextMove,
  actions,
  currentNodeId,
  goToNode,
  isCollapsed,
  onToggleCollapse,
  ...navigation
}: MoveHistoryProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const target = editing ? nodes[editing] : null;
  const parent = target?.parentId ? nodes[target.parentId] : null;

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

  function renderMoveButton(node: VariationNode) {
    const number = getMoveNumber(node);
    const moveLabel = node.move?.color === "w" ? `${number}.` : `${number}...`;

    const isActive = currentNodeId === node.id;

    const move = (
      <button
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
        <span>{node.move?.san}</span>
        {node.childrenIds.length > 1 && <GitBranch size={14} aria-hidden />}
      </button>
    );
    if (!actions && !node.comment) return move;
    return (
      <div className="flex max-w-full flex-col">
        <div className="flex items-center">
          {move}
          {actions && <button type="button" title="Manage move"
            aria-label={`Manage ${moveLabel} ${node.move?.san}`}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-purple/10 hover:text-purple max-lg:size-10"
            onClick={() => {
              setEditing(node.id);
              setConfirmDelete(false);
              dialog.current?.showModal();
            }}>
            <Ellipsis size={16} />
          </button>}
        </div>
        {node.comment && <p className="max-w-full whitespace-pre-wrap px-2 pb-2 text-xs text-muted [overflow-wrap:anywhere]">{node.comment}</p>}
      </div>
    );
  }

  // Keep the selected variation in the two-column score, then preview its main continuation.
  const current = nodes[currentNodeId];
  const currentPly = currentPath.length - 1;
  const line = [
    ...currentPath.slice(1),
    ...getMainLine(current.mainChildId ?? current.childrenIds[0] ?? ""),
  ];
  const rows = new Map<number, MoveRow>();
  const continuations = new Map<string, VariationNode>();

  for (const node of line) {
    if (node.parentId) continuations.set(node.parentId, node);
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

    const activeMove = container.querySelector<HTMLElement>("[data-move-choices]") ??
      container.querySelector<HTMLElement>('[data-move-id][aria-current="step"]');

    if (!activeMove) {
      container.scrollTop = 0;
      return;
    }

    // Only scroll the move list, even when the whole panel is below the board.
    const list = container.getBoundingClientRect();
    const move = activeMove.getBoundingClientRect();
    if (move.top < list.top || move.height > list.height) container.scrollTop += move.top - list.top;
    else if (move.bottom > list.bottom) container.scrollTop += move.bottom - list.bottom;
  }, [currentNodeId, nodes, isCollapsed]);

  function branch(node?: VariationNode) {
    if (!node || node.childrenIds.length < 2) return null;

    const [, turn, , , , number] = node.fen.split(" ");
    const label = `${number}${turn === "w" ? "." : "..."}`;
    const main = node.mainChildId ?? node.childrenIds[0];
    if (node.id !== currentNodeId) {
      const next = continuations.get(node.id);
      return (
        <button type="button" onClick={() => goToNode(node.id)}
          className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-semibold text-primary hover:bg-primary/10">
          <GitBranch size={15} /> {label} {next?.move?.san}
          <span className="ml-auto flex items-center gap-1 text-muted">
            {node.childrenIds.length} lines <ChevronDown size={14} />
          </span>
        </button>
      );
    }

    const choices = [main, ...node.childrenIds.filter(id => id !== main)];
    return (
      <div data-move-choices role="group" aria-label="Choose a move"
        className="my-1.5 border-y border-border px-2 pb-4 pt-3">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <GitBranch className="text-primary" size={16} /> Choose a move
          <span className="ml-auto text-xs text-muted">{label} {turn === "w" ? "White" : "Black"}</span>
        </div>
        <div className={choices.length === 2 ? "grid grid-cols-2 gap-2" : "grid grid-cols-3 gap-2"}>
          {choices.map(id => (
            <button key={id} type="button" onClick={() => goToNextMove(id)}
              className="flex min-h-12 cursor-pointer flex-wrap items-center justify-center gap-x-1.5 rounded-xl bg-(--neo-base) px-1 py-1.5 shadow-(--neo-small) hover:text-primary hover:shadow-(--neo-inset) focus-visible:shadow-(--neo-inset)">
              <strong className="font-mono text-sm">{nodes[id].move?.san}</strong>
              {id === main && <small className="text-[10px] font-semibold text-primary">Main</small>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section
      className={`flex min-h-0 flex-col overflow-hidden bg-surface text-foreground ${
        isCollapsed ? "h-auto" : "h-full"
      }`}
    >
      <header className="hidden shrink-0 lg:block">
        <h3>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!isCollapsed}
            aria-label={
              isCollapsed ? "Expand move history" : "Collapse move history"
            }
            title={isCollapsed ? "Expand history" : "Collapse history"}
            className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-lg text-sm font-semibold hover:text-gold"
          >
            <History size={17} className="text-primary" aria-hidden />
            Game History
            <span className="ml-auto text-xs font-medium text-muted tabular-nums">
              {currentPly} / {line.length}
            </span>
            <ChevronDown size={16} aria-hidden className={`text-primary transition-transform ${isCollapsed ? "rotate-180" : ""}`} />
          </button>
        </h3>
      </header>

      {actions && (
        <dialog ref={dialog} aria-labelledby="move-actions-heading" onClose={() => setEditing(null)}
          className="m-auto max-h-[90dvh] w-[min(92vw,23rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-5 text-sm text-foreground backdrop:bg-black/65">
          {target && parent && (
            <form key={target.id} onSubmit={event => {
              event.preventDefault();
              actions.annotateMove(target.id, String(new FormData(event.currentTarget).get("note")));
              dialog.current?.close();
            }}>
              <h2 id="move-actions-heading" className="mb-4 text-base font-semibold">
                {confirmDelete ? "Delete branch from " : "Manage "}{getMoveNumber(target)}{target.move?.color === "w" ? ". " : "... "}{target.move?.san}{confirmDelete && "?"}
              </h2>
              {confirmDelete ? (
                <p className="text-muted">This removes the move, its annotations and every continuation after it. Other branches will stay.</p>
              ) : (
                <>
                  {parent.mainChildId !== target.id && (
                    <button type="button" className="mb-4 flex min-h-10 cursor-pointer items-center gap-2 font-semibold text-purple"
                      onClick={() => { actions.promoteVariation(parent.id, target.id); dialog.current?.close(); }}>
                      <ArrowUp size={16} /> Promote to main line
                    </button>
                  )}
                  <label>Annotation
                    <textarea name="note" maxLength={4000} rows={4} defaultValue={target.comment}
                      placeholder="Add a plan, idea or tactical note"
                      className="mt-2 block w-full rounded-lg border border-border bg-background p-3 text-base" />
                  </label>
                  <button type="button" className="mt-2 flex min-h-10 cursor-pointer items-center gap-2 text-red-500"
                    onClick={() => setConfirmDelete(true)}>
                    <Trash2 size={15} /> Delete branch
                  </button>
                </>
              )}
              <div className="mt-4 flex items-center justify-end gap-4 font-semibold">
                <button type="button" className="cursor-pointer text-muted" onClick={() => dialog.current?.close()}>Cancel</button>
                {confirmDelete ? (
                  <button type="button" className="cursor-pointer rounded-lg bg-red-600 px-4 py-3 text-white"
                    onClick={() => { actions.deleteVariation(target.id); dialog.current?.close(); }}>Confirm delete</button>
                ) : (
                  <button className="cursor-pointer rounded-lg bg-primary px-4 py-3 text-primary-foreground" type="submit">Save note</button>
                )}
              </div>
            </form>
          )}
        </dialog>
      )}

      {/* Move list - removed when collapsed */}
      {!isCollapsed && (
        <div
          ref={scrollContainerRef}
          data-move-list
          className="min-h-0 flex-1 overflow-y-auto py-1.5"
        >
          {branch(nodes.root)}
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
                <div data-main-line className="grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 px-3 py-1 even:bg-surface-elevated/45">
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {row.number}.
                  </span>

                  <div className="min-w-0 self-start">
                    {row.white && renderMoveButton(row.white)}
                  </div>

                  <div className="min-w-0 self-start">
                    {row.black && renderMoveButton(row.black)}
                  </div>
                </div>

                {branch(row.white)}
                {branch(row.black)}
              </div>
            ))
          )}
        </div>
      )}

      <footer className="hidden shrink-0 border-t border-border bg-background/60 p-3 lg:block">
        <MoveNavigation {...navigation} goToNextMove={() => {
          const choice = scrollContainerRef.current?.querySelector<HTMLButtonElement>("[data-move-choices] button");
          if (choice) choice.focus();
          else goToNextMove();
        }} />
      </footer>
    </section>
  );
}
