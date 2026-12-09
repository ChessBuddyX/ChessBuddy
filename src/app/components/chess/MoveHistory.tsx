
"use client";

import type { VariationNode } from "@/app/hooks/chess/useChessGame";
import type { ReactNode } from "react";

interface MoveHistoryProps {
    nodes: Record<string, VariationNode>;
    currentNodeId: string;

    goToNode: (nodeId: string) => void;
    goToFirstMove: () => void;
    goToPreviousMove: () => void;
    goToNextMove: () => void;
    goToLastMove: () => void;

    promoteVariation?: (
        parentNodeId: string,
        childNodeId: string
    ) => void;

    canGoBack: boolean;
    canGoForward: boolean;

    openingName?: string;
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
    goToFirstMove,
    goToPreviousMove,
    goToNextMove,
    goToLastMove,
    canGoBack,
    canGoForward,
    openingName = "Untitled Game",
}: MoveHistoryProps) {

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
    function getAlternatives(
        node: VariationNode
    ): VariationNode[] {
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
    function renderMoveButton(
        node: VariationNode,
        showNumber: boolean
    ) {
        const number = getMoveNumber(node);

        const moveLabel =
            node.move?.color === "w"
                ? `${number}.`
                : `${number}...`;

        const isActive = currentNodeId === node.id;

        return (
            <button
                key={node.id}
                type="button"
                onClick={() => goToNode(node.id)}
                aria-current={isActive ? "step" : undefined}
                title={`Go to ${moveLabel} ${node.move?.san}`}
                className={`inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 text-sm font-semibold transition-colors ${isActive
                    ? "bg-[#55544e] text-white"
                    : "text-[#d6d5d0] hover:bg-[#3c3b37]"
                    }`}
            >
                {showNumber && (
                    <span className="font-normal text-[#999891]">
                        {moveLabel}
                    </span>
                )}

                <span>{node.move?.san}</span>
            </button>
        );
    }

    /**
     * Render an alternative continuation.
     *
     * Its first move is not expanded back into its siblings,
     * preventing the same variation from rendering recursively.
     *
     * Further branching positions are rendered as nested blocks.
     */
    function renderVariationLine(
        startNodeId: string,
        depth: number
    ): ReactNode {
        const line = getMainLine(startNodeId);

        if (!line.length) return null;

        return (
            <div
                key={`variation-${startNodeId}`}
                className="border-l-2 border-[#575650] py-1 pl-2"
                style={{ marginLeft: `${depth * 10}px` }}
            >
                <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
                    {line.map((node, index) => {
                        const alternatives =
                            index === 0 ? [] : getAlternatives(node);

                        return (
                            <div
                                key={node.id}
                                className="contents"
                            >
                                {renderMoveButton(node, true)}

                                {alternatives.map((alternative) => (
                                    <div
                                        key={alternative.id}
                                        className="basis-full"
                                    >
                                        {renderVariationLine(
                                            alternative.id,
                                            depth + 1
                                        )}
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
     * White and Black moves share the same move-number row.
     */
    const mainLine = getMainLine(
        nodes.root?.mainChildId ??
        nodes.root?.childrenIds[0] ??
        ""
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
        (a, b) => a.number - b.number
    );

    /**
     * Render alternatives for both moves in a row.
     */
    function renderRowVariations(row: MoveRow) {
        const moves = [row.white, row.black].filter(
            (node): node is VariationNode => !!node
        );

        return moves.flatMap((node) => {
            const alternatives = getAlternatives(node);

            return alternatives.map((alternative) => (
                <div
                    key={alternative.id}
                    className="bg-[#222220]/60 py-1.5"
                >
                    <div className="mb-1 flex items-center justify-between px-3">
                        <span className="text-[10px] uppercase tracking-wider text-[#85847d]">
                            Variation
                        </span>

                        {/* <button
                            type="button"
                            onClick={() =>
                                promoteVariation(
                                    node.parentId!,
                                    alternative.id
                                )
                            }
                            className="cursor-pointer text-[10px] text-[#a8a79f] hover:text-white"
                        >
                            Make main line
                        </button> */}
                    </div>

                    {renderVariationLine(alternative.id, 1)}
                </div>
            ));
        });
    }

    return (
        <section className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-[#252523] text-white">

            {/* Opening title */}
            <header className="shrink-0 border-b border-[#393834] px-4 py-3">
                <h2 className="truncate text-sm font-medium text-[#e5e5e5]">
                    {openingName}
                </h2>
            </header>

            {/* Move list */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2">

                {orderedRows.length === 0 ? (
                    <div className="flex min-h-48 items-center justify-center px-4 text-center text-sm text-[#999999]">
                        Make your first move to start the game.
                    </div>
                ) : (
                    orderedRows.map((row) => (
                        <div key={row.number}>

                            {/* Main line row */}
                            <div className="grid grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 px-3 py-1.5 even:bg-[#2b2a28]">

                                <span className="text-sm text-[#999891]">
                                    {row.number}.
                                </span>

                                <div className="min-w-0">
                                    {row.white &&
                                        renderMoveButton(row.white, false)}
                                </div>

                                <div className="min-w-0">
                                    {row.black && (
                                        <button
                                            type="button"
                                            onClick={() => goToNode(row.black!.id)}
                                            aria-current={
                                                currentNodeId === row.black.id
                                                    ? "step"
                                                    : undefined
                                            }
                                            className={`inline-flex cursor-pointer rounded px-1.5 py-1 text-sm font-semibold transition-colors ${currentNodeId === row.black.id
                                                ? "bg-[#55544e] text-white"
                                                : "text-[#d6d5d0] hover:bg-[#3c3b37]"
                                                }`}
                                        >
                                            {row.black.move?.san}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Alternative continuations */}
                            {renderRowVariations(row)}

                        </div>
                    ))
                )}

            </div>

            {/* Navigation */}
            <footer className="shrink-0 border-t border-[#393834] bg-[#252523] p-3">
                <div className="grid grid-cols-5 gap-2">

                    <button
                        type="button"
                        onClick={goToFirstMove}
                        disabled={!canGoBack}
                        aria-label="Starting position"
                        className="flex h-12 cursor-pointer items-center justify-center rounded-xl bg-[#393834] text-xl hover:bg-[#4a4944] disabled:opacity-40"
                    >
                        |◀
                    </button>

                    <button
                        type="button"
                        onClick={goToPreviousMove}
                        disabled={!canGoBack}
                        aria-label="Previous move"
                        className="flex h-12 cursor-pointer items-center justify-center rounded-xl bg-[#393834] text-xl hover:bg-[#4a4944] disabled:opacity-40"
                    >
                        ◀
                    </button>

                    <button
                        type="button"
                        onClick={goToNextMove}
                        disabled={!canGoForward}
                        aria-label="Next main-line move"
                        className="flex h-12 cursor-pointer items-center justify-center rounded-xl bg-[#393834] text-xl hover:bg-[#4a4944] disabled:opacity-40"
                    >
                        ▶
                    </button>

                    <button
                        type="button"
                        onClick={goToLastMove}
                        disabled={!canGoForward}
                        aria-label="End of main line"
                        className="flex h-12 cursor-pointer items-center justify-center rounded-xl bg-[#393834] text-xl hover:bg-[#4a4944] disabled:opacity-40"
                    >
                        ▶▶
                    </button>

                    <button
                        type="button"
                        onClick={goToNextMove}
                        disabled={!canGoForward}
                        aria-label="Next continuation"
                        className="flex h-12 cursor-pointer items-center justify-center rounded-xl bg-[#393834] text-xl hover:bg-[#4a4944] disabled:opacity-40"
                    >
                        ↪
                    </button>

                </div>
            </footer>
        </section>
    );
}
