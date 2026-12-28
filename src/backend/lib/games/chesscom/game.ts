import { Chess } from "chess.js";
import type { ChessGame, VariationTree } from "@/types/chess/game";
import type { ArchivedGame } from "./api";

// Chess.com archives contain the played mainline. Replay it once, preserving
// both FENs for every move in the same tree format as a local board.
export function archivedBoard({ pgn, summary, whiteRating, blackRating }: ArchivedGame): ChessGame {
  const board = new Chess();
  board.loadPgn(pgn);
  const moves = board.history({ verbose: true });
  const comments = new Map(board.getComments().map(({ fen, comment }) => [fen, comment]));
  const clocks: Record<string, number> = {};
  const tags = board.getHeaders();
  if (!moves.length || tags.White?.toLowerCase() !== summary.white.toLowerCase() ||
      tags.Black?.toLowerCase() !== summary.black.toLowerCase()) {
    throw new Error("PGN does not match the archived players.");
  }
  const nodes: VariationTree = {
    root: { id: "root", parentId: null, fen: moves[0].before, move: null,
      mainChildId: "node-1", childrenIds: ["node-1"], lastVisitedChildId: null },
  };
  for (const [index, move] of moves.entries()) {
    const id = "node-" + (index + 1);
    const stamp = comments.get(move.after)?.match(/\[%clk\s+(\d+):([0-5]\d):([0-5]\d(?:\.\d+)?)\]/i);
    if (stamp) clocks[id] = Number(stamp[1]) * 3600 + Number(stamp[2]) * 60 + Number(stamp[3]);
    const next = index + 1 === moves.length ? null : "node-" + (index + 2);
    nodes[id] = {
      id, parentId: index === 0 ? "root" : "node-" + index, move: { ...move }, fen: move.after,
      childrenIds: next ? [next] : [], mainChildId: next, lastVisitedChildId: null,
    };
  }
  return {
    title: summary.white + " vs " + summary.black, source: "chesscom",
    currentNodeId: "root", nodes, forwardNodeIds: [], schemaVersion: 1,
    externalGameId: summary.id, playerColor: summary.side,
    timeClass: summary.format, timeControl: summary.timeControl, playedAt: new Date(summary.endedAt),
    metadata: {
      whiteRating, blackRating,
      ...(Object.keys(clocks).length && { clocks }),
      event: tags.Event, site: tags.Site, date: tags.Date, round: tags.Round,
      white: summary.white, black: summary.black, result: tags.Result, eco: tags.ECO, opening: tags.Opening,
    },
  };
}
