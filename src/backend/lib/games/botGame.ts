import { Chess } from "chess.js";
import { z } from "zod";
import { bots, minutes, outcome } from "@/lib/bots";
import { botId, type CustomBot } from "@/lib/customBots";
import type { ChessGame, VariationTree } from "@/types/chess/game";

const record = z.object({
  id: z.string().uuid(),
  customId: botId.optional(),
  side: z.enum(["white", "black"]),
  bot: z.number().int().min(0).max(bots.length - 1),
  format: z.enum(["rapid", "blitz", "bullet", "untimed"]),
  ending: z.enum(["board", "resign", "timeout"]),
  moves: z.array(z.object({
    lan: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/),
    ms: z.number().int().nonnegative(),
  })).max(2000),
});

// Build the same timeline as an imported game without trusting client FENs or results.
export function botGame(input: unknown, custom?: CustomBot): ChessGame | null {
  const parsed = record.safeParse(input);
  if (!parsed.success) return null;
  const { id, bot, side, format, moves, ending } = parsed.data;
  if (parsed.data.customId !== custom?.id) return null;
  const opponent = custom ?? bots[bot];
  if (format === "untimed" && ending === "timeout") return null;
  const seconds = format === "untimed" ? 0 : minutes[format] * 60;
  const remaining = { w: seconds * 1000, b: seconds * 1000 };
  const clocks: Record<string, number> = {};
  const board = new Chess();
  const nodes: VariationTree = {
    root: { id: "root", fen: board.fen(), parentId: null, move: null, childrenIds: [],
      mainChildId: null, lastVisitedChildId: null },
  };
  let parentId = "root";
  for (const [index, { lan, ms }] of moves.entries()) {
    const turn = board.turn();
    if ((seconds && !ms) || ms > remaining[turn] || board.isGameOver()) return null;
    remaining[turn] = ms;
    let move;
    try {
      move = board.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), promotion: lan[4] });
    } catch { return null; }
    if (move.lan !== lan) return null;
    const key = "node-" + (index + 1);
    if (seconds) clocks[key] = ms / 1000;
    nodes[parentId].childrenIds.push(key);
    nodes[parentId].mainChildId = key;
    nodes[key] = { id: key, parentId, move: { ...move }, fen: move.after,
      childrenIds: [], mainChildId: null, lastVisitedChildId: null };
    parentId = key;
  }
  if (board.isGameOver() !== (ending === "board")) return null;
  const { reason, result } = outcome(board, side, ending);
  const white = side === "white" ? "You" : opponent.name;
  const black = side === "black" ? "You" : opponent.name;
  const rival = opponent.name + " (" + opponent.rating + ")";
  return {
    title: (side === "white" ? "You vs " + rival : rival + " vs You") + " · " + result,
    source: "bot", externalGameId: id, playerColor: side, playedAt: new Date(),
    timeClass: format, timeControl: seconds ? String(seconds) : "-", nodes, currentNodeId: "root",
    forwardNodeIds: [], schemaVersion: 1,
    metadata: { white, black, result, ...(seconds ? { clocks } : {}), event: custom ? "Custom Bot" : "Play Computer", termination: reason },
  };
}
