
"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Chess, type Move, type Square } from "chess.js";

const INITIAL_FEN =
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export interface VariationNode {
    id: string;
    parentId: string | null;
    move: Move | null;
    fen: string;
    childrenIds: string[];

    // Determines the main line displayed in PGN.
    mainChildId: string | null;

    // Remembers the last continuation visited from this position.
    lastVisitedChildId: string | null;
}

type VariationTree = Record<string, VariationNode>;

interface ChessGameState {
    nodes: VariationTree;
    currentNodeId: string;

    // Stores nodes to revisit when pressing Next after Previous.
    // The last array element is the next node to revisit.
    forwardNodeIds: string[];
}

function createRootNode(): VariationNode {
    return {
        id: "root",
        parentId: null,
        move: null,
        fen: INITIAL_FEN,
        childrenIds: [],
        mainChildId: null,
        lastVisitedChildId: null,
    };
}

function createInitialState(): ChessGameState {
    return {
        nodes: {
            root: createRootNode(),
        },
        currentNodeId: "root",
        forwardNodeIds: [],
    };
}

/**
 * Returns the path from root to the selected node.
 */
function getNodePath(
    nodes: VariationTree,
    nodeId: string
): VariationNode[] {
    const path: VariationNode[] = [];
    let current = nodes[nodeId];

    while (current) {
        path.unshift(current);

        if (!current.parentId) {
            break;
        }

        current = nodes[current.parentId];
    }

    return path;
}

/**
 * Reconstructs a complete game from a selected variation.
 * Used when the full move sequence is required, such as PGN.
 */
function createGameFromPath(path: VariationNode[]): Chess {
    const game = new Chess(INITIAL_FEN);

    for (const node of path) {
        if (!node.move) continue;

        game.move({
            from: node.move.from,
            to: node.move.to,
            promotion: node.move.promotion,
        });
    }

    return game;
}

export function useChessGame() {
    const [gameState, setGameState] =
        useState<ChessGameState>(createInitialState);

    const { nodes, currentNodeId } = gameState;

    // Generates unique IDs for newly created nodes.
    const nextNodeId = useRef(1);

    // Current selected node.
    const currentNode = nodes[currentNodeId];

    // Complete path from root to current position.
    const currentPath = useMemo(
        () => getNodePath(nodes, currentNodeId),
        [nodes, currentNodeId]
    );

    // Restore the current game directly from its stored FEN.
    const currentGame = useMemo(
        () => new Chess(currentNode.fen),
        [currentNode.fen]
    );

    const fen = currentNode.fen;

    /**
     * Play a move from the current position.
     * Existing variations are preserved.
     */
    const handlePieceDrop = useCallback(
        (sourceSquare: string, targetSquare: string): boolean => {
            try {
                const game = new Chess(currentNode.fen);

                if (game.isGameOver()) {
                    return false;
                }

                // chess.js validates and applies the move.
                const move = game.move({
                    from: sourceSquare as Square,
                    to: targetSquare as Square,
                    promotion: "q",
                });

                // Check whether this move already exists.
                const existingChild = currentNode.childrenIds
                    .map((id) => nodes[id])
                    .find(
                        (child) =>
                            child.move?.from === move.from &&
                            child.move?.to === move.to &&
                            child.move?.promotion === move.promotion
                    );

                // Reuse an existing variation.
                if (existingChild) {
                    setGameState((previous) => {
                        const parent = previous.nodes[currentNodeId];

                        if (!parent) return previous;

                        return {
                            ...previous,
                            currentNodeId: existingChild.id,

                            // Playing a move starts a new navigation path.
                            forwardNodeIds: [],

                            nodes: {
                                ...previous.nodes,
                                [parent.id]: {
                                    ...parent,
                                    lastVisitedChildId: existingChild.id,
                                },
                            },
                        };
                    });

                    return true;
                }

                // Create a new variation node.
                const newNodeId = `node-${nextNodeId.current++}`;

                const newNode: VariationNode = {
                    id: newNodeId,
                    parentId: currentNodeId,
                    move,
                    fen: game.fen(),
                    childrenIds: [],
                    mainChildId: null,
                    lastVisitedChildId: null,
                };

                // Update the tree and current position together.
                setGameState((previous) => {
                    const parent = previous.nodes[currentNodeId];

                    if (!parent) {
                        return previous;
                    }

                    return {
                        nodes: {
                            ...previous.nodes,

                            [currentNodeId]: {
                                ...parent,
                                childrenIds: [
                                    ...parent.childrenIds,
                                    newNodeId,
                                ],

                                // First continuation becomes the main line.
                                mainChildId:
                                    parent.mainChildId ?? newNodeId,

                                // Remember the continuation we just entered.
                                lastVisitedChildId: newNodeId,
                            },

                            [newNodeId]: newNode,
                        },

                        currentNodeId: newNodeId,

                        // New move means a new navigation path.
                        forwardNodeIds: [],
                    };
                });

                return true;
            } catch {
                // Illegal moves are rejected.
                return false;
            }
        },
        [currentNode, nodes, currentNodeId]
    );

    /**
     * Navigate directly to any existing node.
     * Clears the old forward-navigation history.
     */
    const goToNode = useCallback((nodeId: string) => {
        setGameState((previous) => {
            const targetNode = previous.nodes[nodeId];

            if (!targetNode) {
                return previous;
            }

            const path = getNodePath(previous.nodes, nodeId);
            const updatedNodes = { ...previous.nodes };

            // Remember the selected continuation at every
            // position along the path.
            for (let i = 1; i < path.length; i++) {
                const parent = path[i - 1];
                const child = path[i];

                updatedNodes[parent.id] = {
                    ...updatedNodes[parent.id],
                    lastVisitedChildId: child.id,
                };
            }

            return {
                ...previous,
                nodes: updatedNodes,
                currentNodeId: nodeId,
                forwardNodeIds: [],
            };
        });
    }, []);

    /**
     * Navigate to the parent position.
     *
     * Push the node we are leaving onto the forward stack.
     */
    const goToPreviousMove = useCallback(() => {
        setGameState((previous) => {
            const current = previous.nodes[previous.currentNodeId];

            if (!current?.parentId) {
                return previous;
            }

            const parent = previous.nodes[current.parentId];

            if (!parent) {
                return previous;
            }

            return {
                ...previous,
                currentNodeId: parent.id,

                // Push the node we just left.
                forwardNodeIds: [
                    ...previous.forwardNodeIds,
                    current.id,
                ],

                nodes: {
                    ...previous.nodes,
                    [parent.id]: {
                        ...parent,
                        lastVisitedChildId: current.id,
                    },
                },
            };
        });
    }, []);

    /**
     * Navigate forward.
     *
     * Priority:
     * 1. Explicitly selected child.
     * 2. Last node in the forward-navigation stack.
     * 3. Last visited continuation.
     * 4. Main-line continuation.
     * 5. First available continuation.
     */
    const goToNextMove = useCallback(
        (childNodeId?: string) => {
            setGameState((previous) => {
                const parent = previous.nodes[previous.currentNodeId];

                if (!parent) {
                    return previous;
                }

                const stackTop =
                    previous.forwardNodeIds[
                        previous.forwardNodeIds.length - 1
                    ];

                const isExplicitSelection =
                    !!childNodeId &&
                    parent.childrenIds.includes(childNodeId);

                const canRetrace =
                    !!stackTop &&
                    parent.childrenIds.includes(stackTop);

                const rememberedChild =
                    parent.lastVisitedChildId &&
                    parent.childrenIds.includes(parent.lastVisitedChildId)
                        ? parent.lastVisitedChildId
                        : null;

                const mainChild =
                    parent.mainChildId &&
                    parent.childrenIds.includes(parent.mainChildId)
                        ? parent.mainChildId
                        : null;

                const targetId = isExplicitSelection
                    ? childNodeId
                    : canRetrace
                        ? stackTop
                        : rememberedChild ?? mainChild ?? parent.childrenIds[0];

                if (!targetId) {
                    return previous;
                }

                // Only pop when we are retracing the stack.
                const isRetracing =
                    !isExplicitSelection &&
                    canRetrace &&
                    targetId === stackTop;

                return {
                    ...previous,
                    currentNodeId: targetId,

                    forwardNodeIds: isRetracing
                        ? previous.forwardNodeIds.slice(0, -1)
                        : isExplicitSelection
                            ? []
                            : previous.forwardNodeIds,

                    nodes: {
                        ...previous.nodes,
                        [parent.id]: {
                            ...parent,
                            lastVisitedChildId: targetId,
                        },
                    },
                };
            });
        },
        []
    );

    /**
     * Promote a variation to become the main line.
     * This does not change navigation history.
     */
    const promoteVariation = useCallback(
        (parentNodeId: string, childNodeId: string) => {
            setGameState((previous) => {
                const parent = previous.nodes[parentNodeId];

                if (
                    !parent ||
                    !parent.childrenIds.includes(childNodeId)
                ) {
                    return previous;
                }

                return {
                    ...previous,
                    nodes: {
                        ...previous.nodes,
                        [parentNodeId]: {
                            ...parent,
                            mainChildId: childNodeId,
                        },
                    },
                };
            });
        },
        []
    );

    /**
     * Return to the starting position.
     */
    const goToFirstMove = useCallback(() => {
        setGameState((previous) => ({
            ...previous,
            currentNodeId: "root",
            forwardNodeIds: [],
        }));
    }, []);

    /**
     * Follow the main continuation until reaching its last node.
     */
    const goToLastMove = useCallback(() => {
        setGameState((previous) => {
            let nodeId = previous.currentNodeId;

            while (previous.nodes[nodeId]) {
                const node = previous.nodes[nodeId];

                const nextId =
                    node.mainChildId ?? node.childrenIds[0];

                if (!nextId) break;

                nodeId = nextId;
            }

            return {
                ...previous,
                currentNodeId: nodeId,
                forwardNodeIds: [],
            };
        });
    }, []);

    /**
     * Start a completely new game.
     */
    const resetGame = useCallback(() => {
        nextNodeId.current = 1;
        setGameState(createInitialState());
    }, []);

    // Moves along the currently selected path.
    const history = useMemo(
        () =>
            currentPath
                .slice(1)
                .map((node) => node.move)
                .filter((move): move is Move => move !== null),
        [currentPath]
    );

    // PGN for the currently selected variation.
    const pgn = useMemo(
        () => createGameFromPath(currentPath).pgn(),
        [currentPath]
    );

    // All existing continuations from the current position.
    const availableVariations = useMemo(
        () =>
            currentNode.childrenIds.map((id) => nodes[id]),
        [currentNode, nodes]
    );

    // Check whether a valid continuation exists.
    const canGoForward = availableVariations.length > 0;

    return {
        // Current game state
        fen,
        history,
        pgn,
        turn: currentGame.turn(),
        isCheck: currentGame.isCheck(),
        isCheckmate: currentGame.isCheckmate(),
        isDraw: currentGame.isDraw(),
        isGameOver: currentGame.isGameOver(),

        // Variation tree
        nodes,
        currentNodeId,
        currentNode,
        currentPath,
        availableVariations,

        // Navigation state
        currentMoveIndex: currentPath.length - 1,
        canGoBack: currentNode.parentId !== null,
        canGoForward,
        isAtLatestPosition: !canGoForward,

        // Actions
        handlePieceDrop,
        goToNode,
        goToPreviousMove,
        goToNextMove,
        goToFirstMove,
        goToLastMove,
        resetGame,
        promoteVariation,
    };
}
