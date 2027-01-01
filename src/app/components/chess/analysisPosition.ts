import { Chess, SQUARES, type Square } from "chess.js";

export type AnalysisStart = {
  fen: string;
  initialFen?: string | null;
  lastMove?: { from: string; to: string } | null;
};

// Keep the learner's perspective even when the opponent moves first.
export function analysisQuery(position: AnalysisStart, side: "white" | "black") {
  const fen = position.initialFen || position.fen;
  if (fen === position.fen || !position.lastMove) return { fen, side };

  const { from, to } = position.lastMove;
  // Puzzle records keep only the two squares, so recover any promotion from the resulting board.
  const promotion = /[18]$/.test(to) && new Chess(fen).get(from as Square)?.type === "p"
    ? new Chess(position.fen).get(to as Square)?.type ?? "q" : "";
  return { fen, side, move: from + to + promotion };
}

export type BoardDraft = {
  squares: Partial<Record<Square, string>>;
  turn: "w" | "b";
  rights: string;
};

export function readDraft(fen: string): BoardDraft {
  const [board, turn, rights] = fen.split(" ");
  const squares: BoardDraft["squares"] = {};
  let index = 0;
  for (const symbol of board.replaceAll("/", "")) {
    if (/\d/.test(symbol)) index += Number(symbol);
    else squares[SQUARES[index++]] = symbol;
  }
  return { squares, turn: turn === "b" ? "b" : "w", rights: rights.replace("-", "") };
}

export function possibleRights(board: BoardDraft["squares"]) {
  return [
    board.e1 === "K" && board.h1 === "R" && "K",
    board.e1 === "K" && board.a1 === "R" && "Q",
    board.e8 === "k" && board.h8 === "r" && "k",
    board.e8 === "k" && board.a8 === "r" && "q",
  ].filter(Boolean).join("");
}

export function draftFen({ squares, turn, rights }: BoardDraft, original: string) {
  const [initial, active, , ep, half, full] = original.split(" ");
  const ranks = [];
  for (let i = 0; i < 64; i += 8) {
    const rank = SQUARES.slice(i, i + 8).map(square => squares[square] ?? " ").join("");
    ranks.push(rank.replace(/ +/g, spaces => String(spaces.length)));
  }
  const placement = ranks.join("/");
  const castling = [...possibleRights(squares)].filter(right => rights.includes(right)).join("");
  const unchanged = initial === placement && turn === active;
  return [placement, turn, castling || "-", unchanged ? ep : "-", unchanged ? half : "0", full].join(" ");
}

// Keep incomplete editor drafts away from chess.js move generation and Stockfish.
export function validatePosition(text: string) {
  const fields = text.trim().split(/\s+/);
  if (fields.length === 4) fields.push("0", "1");
  const fen = fields.join(" ");
  if (fields.length !== 6 || !/^\d+$/.test(fields[4]) || !/^\d+$/.test(fields[5]) ||
      !Number.isSafeInteger(Number(fields[4])) || !Number.isSafeInteger(Number(fields[5]))) {
    throw new Error("Enter a FEN with four or six fields and valid move counters.");
  }
  const game = new Chess(fen);
  const { squares, rights, turn } = readDraft(fen);
  if ((rights || "-") !== fields[2] || !/^(K?Q?k?q?)$/.test(rights) ||
      [...rights].some(right => !possibleRights(squares).includes(right))) {
    throw new Error("Check castling rights against the positions of the kings and rooks.");
  }
  if (fields[3] !== "-") {
    const file = fields[3][0];
    const pawn = squares[`${file}${turn === "w" ? "5" : "4"}` as Square];
    if (squares[fields[3] as Square] || pawn !== (turn === "w" ? "p" : "P")) {
      throw new Error("Check the en passant square in this FEN.");
    }
  }
  const otherKing = game.findPiece({ type: "k", color: turn === "w" ? "b" : "w" })[0];
  if (game.isAttacked(otherKing, turn)) {
    throw new Error("The side in check must be the one to move. Check both kings and the turn.");
  }
  return fen;
}
