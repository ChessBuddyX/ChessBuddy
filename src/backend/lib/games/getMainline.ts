
import type { VariationNode } from "@/types/chess/game";

export type GameNodes =
  | Record<string, VariationNode>
  | Map<string, VariationNode>;

export interface MainlineMove {
  nodeId: string;
  ply: number;
  move: NonNullable<VariationNode["move"]>;
  uci: string;
  beforeFen: string;
  afterFen: string;
}

export interface MainlineData {
  startingFen: string;
  moves: MainlineMove[];
  positions: string[];
  signaturePayload: string;
}

function getNode(
  nodes: GameNodes,
  nodeId: string,
): VariationNode | undefined {
  return nodes instanceof Map
    ? nodes.get(nodeId)
    : nodes[nodeId];
}

export function getMainline(nodes: GameNodes): MainlineData {
  const root = getNode(nodes, "root");

  if (!root) {
    throw new Error("Invalid game: root node not found.");
  }

  if (!root.fen) {
    throw new Error("Invalid game: starting FEN not found.");
  }

  const startingFen = root.fen;
  const moves: MainlineMove[] = [];
  const positions: string[] = [startingFen];

  const visited = new Set<string>(["root"]);

  let currentNode = root;
  let ply = 1;

  while (currentNode.mainChildId) {
    const childId = currentNode.mainChildId;

    if (visited.has(childId)) {
      throw new Error(
        `Invalid game: cycle detected at node "${childId}".`,
      );
    }

    const child = getNode(nodes, childId);

    if (!child) {
      throw new Error(
        `Invalid game: mainline child "${childId}" does not exist.`,
      );
    }

    if (child.parentId !== currentNode.id) {
      throw new Error(
        `Invalid game: node "${childId}" has an incorrect parent.`,
      );
    }

    if (!child.move) {
      throw new Error(
        `Invalid game: mainline node "${childId}" has no move.`,
      );
    }

    const move = child.move;

    const uci =
      `${move.from}${move.to}${move.promotion ?? ""}`;

    moves.push({
      nodeId: child.id,
      ply,
      move,
      uci,
      beforeFen: currentNode.fen,
      afterFen: child.fen,
    });

    positions.push(child.fen);
    visited.add(childId);

    currentNode = child;
    ply++;
  }

  const signaturePayload = JSON.stringify({
    startingFen,
    moves: moves.map((move) => move.uci),
  });

  return {
    startingFen,
    moves,
    positions,
    signaturePayload,
  };
}
