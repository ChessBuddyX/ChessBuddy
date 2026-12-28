"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { identifyOpening } from "@/backend/lib/openings/identifyOpening";
import type { ChessMoveData, VariationNode, VariationTree } from "@/types/chess/game";
export type { ChessMoveData, VariationNode, VariationTree } from "@/types/chess/game";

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

export function createInitialState(fen = DEFAULT_POSITION): ChessGameState {
  return {
    nodes: {
      root: {
        id: "root", parentId: null, move: null, fen,
        childrenIds: [], mainChildId: null, lastVisitedChildId: null,
      },
    },
    currentNodeId: "root",
    forwardNodeIds: [],
  };
}

// Validate a whole engine continuation before committing any changes.
export function appendLine(state: ChessGameState, moves: string[], nextId: number) {
  if (!moves.length) return null;
  const nodes = { ...state.nodes };
  let parent = nodes[state.currentNodeId];
  const game = new Chess(parent.fen);
  for (const uci of moves) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) || game.isGameOver()) return null;
    const move = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const existing = parent.childrenIds.find(id => nodes[id].move?.lan === move.lan);
    const id = existing ?? `node-${nextId++}`;
    if (!existing) {
      nodes[id] = {
        id, parentId: parent.id, move, fen: game.fen(),
        childrenIds: [], mainChildId: null, lastVisitedChildId: null,
      };
    }
    nodes[parent.id] = {
      ...parent,
      childrenIds: existing ? parent.childrenIds : [...parent.childrenIds, id],
      mainChildId: parent.mainChildId ?? id,
      lastVisitedChildId: id,
    };
    parent = nodes[id];
  }
  return { nextId, state: { nodes, currentNodeId: parent.id, forwardNodeIds: [] } };
}

export function removeBranch(state: ChessGameState, id: string): ChessGameState {
  const target = state.nodes[id];
  if (!target?.parentId) return state;
  const nodes = { ...state.nodes };
  const parent = nodes[target.parentId];
  const pending = [id];
  while (pending.length) {
    const key = pending.pop()!;
    if (!nodes[key]) continue;
    pending.push(...nodes[key].childrenIds);
    delete nodes[key];
  }
  const childrenIds = parent.childrenIds.filter(child => child !== id);
  const mainChildId = parent.mainChildId === id ? childrenIds[0] ?? null : parent.mainChildId;
  nodes[parent.id] = {
    ...parent, childrenIds, mainChildId,
    lastVisitedChildId: parent.lastVisitedChildId === id ? mainChildId : parent.lastVisitedChildId,
  };
  return {
    nodes,
    currentNodeId: nodes[state.currentNodeId] ? state.currentNodeId : parent.id,
    forwardNodeIds: state.forwardNodeIds.filter(key => !!nodes[key]),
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
function getNodePath(nodes: VariationTree, nodeId: string): VariationNode[] {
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
  const startingFen = path[0]?.fen ?? DEFAULT_POSITION;
  const game = new Chess(startingFen);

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
    initialGame ? getNextNodeNumber(initialGame.nodes) : 1,
  );

  // Current selected node.
  const currentNode = nodes[currentNodeId];

  // Complete path from root to current position.
  const currentPath = useMemo(
    () => getNodePath(nodes, currentNodeId),
    [nodes, currentNodeId],
  );

  // Restore the current position directly from its FEN.
  const currentGame = useMemo(
    () => new Chess(currentNode.fen),
    [currentNode.fen],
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

    if (!savedNodes || typeof savedNodes !== "object" || !savedNodes.root) {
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
    const restoredForwardNodeIds = (savedGame.forwardNodeIds ?? []).filter(
      (nodeId) => Boolean(restoredNodes[nodeId]),
    );

    // Avoid collisions when creating new variations.
    nextNodeId.current = getNextNodeNumber(restoredNodes);

    setGameState({
      nodes: restoredNodes,
      currentNodeId: savedGame.currentNodeId,
      forwardNodeIds: restoredForwardNodeIds,
    });
  }, []);

  const playLine = useCallback((moves: string[]) => {
    try {
      const result = appendLine(gameState, moves, nextNodeId.current);
      if (!result) return false;
      nextNodeId.current = result.nextId;
      setGameState(result.state);
      return true;
    } catch {
      return false;
    }
  }, [gameState]);

  const handlePieceDrop = useCallback((
    from: string, to: string, promotion: "q" | "r" | "b" | "n" = "q",
  ) => playLine([from + to + promotion]), [playLine]);

  const deleteVariation = useCallback((id: string) => {
    setGameState(previous => removeBranch(previous, id));
  }, []);

  const annotateMove = useCallback((id: string, comment: string) => {
    setGameState(previous => {
      const node = previous.nodes[id];
      if (!node?.move) return previous;
      return {
        ...previous,
        nodes: { ...previous.nodes, [id]: { ...node, comment: comment.trim() || undefined } },
      };
    });
  }, []);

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
        forwardNodeIds: [...previous.forwardNodeIds, current.id],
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
  const goToNextMove = useCallback((childNodeId?: string) => {
    setGameState((previous) => {
      const parent = previous.nodes[previous.currentNodeId];

      if (!parent) {
        return previous;
      }

      const stackTop =
        previous.forwardNodeIds[previous.forwardNodeIds.length - 1];

      const isExplicitSelection =
        !!childNodeId && parent.childrenIds.includes(childNodeId);

      const canRetrace = !!stackTop && parent.childrenIds.includes(stackTop);

      const rememberedChild =
        parent.lastVisitedChildId &&
        parent.childrenIds.includes(parent.lastVisitedChildId)
          ? parent.lastVisitedChildId
          : null;

      const mainChild =
        parent.mainChildId && parent.childrenIds.includes(parent.mainChildId)
          ? parent.mainChildId
          : null;

      const targetId = isExplicitSelection
        ? childNodeId
        : canRetrace
          ? stackTop
          : (rememberedChild ?? mainChild ?? parent.childrenIds[0]);

      if (!targetId) {
        return previous;
      }

      const isRetracing =
        !isExplicitSelection && canRetrace && targetId === stackTop;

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
  }, []);

  /**
   * Promote a variation to become the main line.
   */
  const promoteVariation = useCallback(
    (parentNodeId: string, childNodeId: string) => {
      setGameState((previous) => {
        const parent = previous.nodes[parentNodeId];

        if (!parent || !parent.childrenIds.includes(childNodeId)) {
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
    [],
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

        const nextId = node.mainChildId ?? node.childrenIds[0];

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
    [currentPath],
  );

  // PGN for the currently selected variation.
  const pgn = useMemo(
    () => createGameFromPath(currentPath).pgn(),
    [currentPath],
  );

  // Opening recognized from the currently selected variation.
const opening = useMemo(
  () => identifyOpening(currentPath),
  [currentPath],
);

  // All existing continuations from the current position.
  const availableVariations = useMemo(
    () =>
      currentNode.childrenIds
        .map((id) => nodes[id])
        .filter((node): node is VariationNode => Boolean(node)),
    [currentNode, nodes],
  );

  const canGoForward = availableVariations.length > 0;

  return {
    // Current game state
    fen,
    history,
    pgn,
    opening,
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
    playLine,
    deleteVariation,
    annotateMove,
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
