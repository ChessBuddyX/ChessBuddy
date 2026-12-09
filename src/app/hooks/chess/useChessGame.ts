
"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";

const INITIAL_FEN =
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export interface ChessMoveData {
    color: "w" | "b";
    from: string;
    to: string;
    piece: string;
    captured?: string;
    promotion?: string;
    flags: string;
    san: string;
    lan: string;
    before: string;
    after: string;
}    
export interface VariationNode {
    id: string;
    parentId: string | null;
    move: ChessMoveData  | null;
    fen: string;
    childrenIds: string[];
    mainChildId: string | null;
    lastVisitedChildId: string | null;
}

export type VariationTree = Record<string, VariationNode>;

interface ChessGameState {
    nodes: VariationTree;
    currentNodeId: string;
    forwardNodeIds: string[];
}

export interface SavedGameData {
    nodes: VariationTree;
    currentNodeId: string;
    forwardNodeIds?: string[];
}

/**
 * Creates the starting position node.
 */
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

/**
 * Creates an empty chess game.
 */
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
 * Finds the next available node ID.
 *
 * Example:
 * Existing IDs: node-1, node-2, node-5
 * Next ID: node-6
 */
function getNextNodeNumber(nodes: VariationTree): number {
    let maxNumber = 0;

    for (const nodeId of Object.keys(nodes)) {
        const match = nodeId.match(/^node-(\d+)$/);

        if (match) {
            maxNumber = Math.max(maxNumber, Number(match[1]));
        }
    }

    return maxNumber + 1;
}

/**
 * Gets the path from root to a selected node.
 */
function getNodePath(
    nodes: VariationTree,
    nodeId: string
): VariationNode[] {
    const path: VariationNode[] = [];
    const visited = new Set<string>();

    let current = nodes[nodeId];

    while (current && !visited.has(current.id)) {
        visited.add(current.id);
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
 * Used when a complete move sequence is required, such as PGN.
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

export function useChessGame(initialGame?: SavedGameData) {
    const [gameState, setGameState] = useState<ChessGameState>(() => {
        if (!initialGame) {
            return createInitialState();
        }

        return {
            nodes: initialGame.nodes,
            currentNodeId: initialGame.currentNodeId,
            forwardNodeIds: initialGame.forwardNodeIds ?? [],
        };
    });

    const { nodes, currentNodeId } = gameState;

    const nextNodeId = useRef(
        initialGame
            ? getNextNodeNumber(initialGame.nodes)
            : 1
    );

    // Current selected node.
    const currentNode = nodes[currentNodeId];

    // Complete path from root to current position.
    const currentPath = useMemo(
        () => getNodePath(nodes, currentNodeId),
        [nodes, currentNodeId]
    );

    // Restore the current position directly from its FEN.
    const currentGame = useMemo(
        () => new Chess(currentNode.fen),
        [currentNode.fen]
    );

    const fen = currentNode.fen;

    /**
     * Restore a saved game from the backend.
     *
     * This replaces the current local game state with the
     * complete saved variation tree.
     */
    const loadGame = useCallback((savedGame: SavedGameData) => {
        const savedNodes = savedGame.nodes;

        if (
            !savedNodes ||
            typeof savedNodes !== "object" ||
            !savedNodes.root
        ) {
            throw new Error("Invalid saved game: root node is missing");
        }

        if (!savedNodes[savedGame.currentNodeId]) {
            throw new Error("Invalid saved game: current node is missing");
        }

        // Clone the tree so local state does not share mutable
        // references with the API response.
        const restoredNodes: VariationTree = {};

        for (const [nodeId, node] of Object.entries(savedNodes)) {
            restoredNodes[nodeId] = {
                ...node,
                childrenIds: [...(node.childrenIds ?? [])],
                move: node.move ? { ...node.move } : null,
            };
        }

        // Keep only valid node IDs in the forward stack.
        const restoredForwardNodeIds = (
            savedGame.forwardNodeIds ?? []
        ).filter((nodeId) => Boolean(restoredNodes[nodeId]));

        // Avoid collisions when creating new variations.
        nextNodeId.current = getNextNodeNumber(restoredNodes);

        setGameState({
            nodes: restoredNodes,
            currentNodeId: savedGame.currentNodeId,
            forwardNodeIds: restoredForwardNodeIds,
        });
    }, []);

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
                            child?.move?.from === move.from &&
                            child?.move?.to === move.to &&
                            child?.move?.promotion === move.promotion
                    );

                // Reuse an existing variation.
                if (existingChild) {
                    setGameState((previous) => {
                        const parent = previous.nodes[currentNodeId];

                        if (!parent) return previous;

                        return {
                            ...previous,
                            currentNodeId: existingChild.id,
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
                                mainChildId:
                                    parent.mainChildId ?? newNodeId,
                                lastVisitedChildId: newNodeId,
                            },
                            [newNodeId]: newNode,
                        },
                        currentNodeId: newNodeId,
                        forwardNodeIds: [],
                    };
                });

                return true;
            } catch {
                return false;
            }
        },
        [currentNode, nodes, currentNodeId]
    );

    /**
     * Navigate directly to any existing node.
     */
    const goToNode = useCallback((nodeId: string) => {
        setGameState((previous) => {
            const targetNode = previous.nodes[nodeId];

            if (!targetNode) {
                return previous;
            }

            const path = getNodePath(previous.nodes, nodeId);
            const updatedNodes = { ...previous.nodes };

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
     * Push the current node onto the forward stack.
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
     * 2. Forward-navigation stack.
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
                        : rememberedChild ??
                        mainChild ??
                        parent.childrenIds[0];

                if (!targetId) {
                    return previous;
                }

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
     * Follow the main continuation to its final node.
     */
    const goToLastMove = useCallback(() => {
        setGameState((previous) => {
            let nodeId = previous.currentNodeId;
            const visited = new Set<string>();

            while (previous.nodes[nodeId] && !visited.has(nodeId)) {
                visited.add(nodeId);

                const node = previous.nodes[nodeId];

                const nextId =
                    node.mainChildId ?? node.childrenIds[0];

                if (!nextId || !previous.nodes[nextId]) break;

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
     * Start a fresh local game.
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
                .filter((move): move is ChessMoveData => move !== null),
        [currentPath]
    );

    // PGN for the currently selected variation.
    const pgn = useMemo(
        () => createGameFromPath(currentPath).pgn(),
        [currentPath]
    );

    // All existing continuations from the current position.
    const availableVariations = useMemo(
        () => currentNode.childrenIds
            .map((id) => nodes[id])
            .filter((node): node is VariationNode => Boolean(node)),
        [currentNode, nodes]
    );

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
        forwardNodeIds: gameState.forwardNodeIds,
        currentMoveIndex: currentPath.length - 1,
        canGoBack: currentNode.parentId !== null,
        canGoForward,
        isAtLatestPosition: !canGoForward,

        // Actions
        handlePieceDrop,
        loadGame,
        goToNode,
        goToPreviousMove,
        goToNextMove,
        goToFirstMove,
        goToLastMove,
        resetGame,
        promoteVariation,
    };
}
