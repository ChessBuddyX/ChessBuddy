import type { PieceRenderObject } from "react-chessboard";
import styles from "./CapturedPieces.module.css";

export const pieceValues = [
  ["p", "Pawn", 1], ["n", "Knight", 3], ["b", "Bishop", 3],
  ["r", "Rook", 5], ["q", "Queen", 9],
] as const;

export type CaptureMove = { color: "w" | "b"; captured?: string };

// FEN has no capture log. Account for visible promotions before counting missing pawns.
export function estimateCaptures(fen: string): CaptureMove[] {
  const board = fen.split(" ")[0];
  const moves: CaptureMove[] = [];
  for (const color of ["w", "b"] as const) {
    const remaining = (type: string) =>
      board.split(color === "w" ? type : type.toUpperCase()).length - 1;
    let pawns = 8 - remaining("p");
    for (const type of ["n", "b", "r", "q"]) {
      const missing = (type === "q" ? 1 : 2) - remaining(type);
      if (missing < 0) pawns += missing;
      for (let i = 0; i < missing; i++) moves.push({ color, captured: type });
    }
    for (let i = 0; i < pawns; i++) moves.push({ color, captured: "p" });
  }
  return moves;
}

export function summarizeCaptures(moves: readonly CaptureMove[], side: CaptureMove["color"]) {
  const counts = new Map<string, number>();
  for (const { color, captured } of moves) {
    if (color === side && captured) {
      counts.set(captured, (counts.get(captured) ?? 0) + 1);
    }
  }
  const groups = pieceValues.map(([type, label, value]) => ({
    type, label, value, count: counts.get(type) ?? 0,
  }));
  const points = groups.reduce((total, group) => total + group.value * group.count, 0);
  return { groups, points };
}

type Props = {
  pieces: PieceRenderObject;
  moves: readonly CaptureMove[];
  side: CaptureMove["color"];
  playerName?: string;
  active: boolean;
  estimated: boolean;
};

export default function CapturedPieces({ pieces, moves, side, playerName, active, estimated }: Props) {
  const name = playerName ?? (side === "w" ? "White" : "Black");
  const { groups, points } = summarizeCaptures(moves, side);
  return (
    <section className={styles.row} aria-label={`Captured by ${name}`} data-active={active}>
      <strong title={name}><i data-side={side} /><span>{name}</span></strong>
      <div className={styles.pieces}>
        {groups.map(({ type, label, count, value }) => {
          if (!count) return null;
          const Piece = pieces[(side === "w" ? "b" : "w") + type.toUpperCase()];
          const description = `${label} × ${count} = ${count * value} points`;
          return (
            <span key={type} role="img" aria-label={description} title={description}>
              <Piece />×{count}
            </span>
          );
        })}
      </div>
      <output aria-label={`${estimated ? "Estimated points" : "Points"} captured by ${name}`}
        title={estimated ? "Estimated from the current position. Promotions may affect the total." : undefined}>
        {estimated && points > 0 && "≈"}{points} <small>{points === 1 ? "pt" : "pts"}</small>
      </output>
    </section>
  );
}
