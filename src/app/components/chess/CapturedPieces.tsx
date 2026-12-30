import type { PieceRenderObject } from "react-chessboard";
import { Pencil } from "lucide-react";
import { useTheme } from "../../useTheme";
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
  playerNames?: import("@/types/chess/game").GameMetadata;
  onPlayerNameChange?: (side: "white" | "black", name: string) => void;
  pieces: PieceRenderObject;
  moves: readonly CaptureMove[];
  side: CaptureMove["color"];
  active: boolean;
  estimated: boolean;
};

export default function CapturedPieces({ pieces, playerNames, onPlayerNameChange, moves, side, active, estimated }: Props) {
  const { boardState } = useTheme();
  const color = side === "w" ? "White" : "Black";
  const player = side === "w" ? playerNames?.white : playerNames?.black;
  const trimmed = player?.trim();
  const fallback = playerNames && !onPlayerNameChange ? (side === "w" ? "Player 1" : "Player 2") : undefined;
  const name = trimmed && trimmed !== "?" ? trimmed : fallback;
  const rating = side === "w" ? playerNames?.whiteRating : playerNames?.blackRating;
  const label = (name ? `${name} (${color})` : color) + (rating ? ` · ${rating}` : "");
  const { groups, points } = summarizeCaptures(moves, side);
  const captures = (
    <>
      <div className={styles.pieces} data-board-state={boardState}>
        {!points && <span>No captures</span>}
        {groups.map(({ type, label, count, value }) => {
          if (!count) return null;
          const Piece = pieces[(side === "w" ? "b" : "w") + type.toUpperCase()];
          const description = `${label} × ${count} = ${count * value} points`;
          return (
            <span key={type} role="img" aria-label={description} title={description}>
              <Piece />{(!playerNames || count > 1) && "×" + count}
            </span>
          );
        })}
      </div>
      <output aria-label={`${estimated ? "Estimated points" : "Points"} captured by ${label}`}
        title={estimated ? "Estimated from the current position. Promotions may affect the total." : undefined}>
        {estimated && points > 0 && "≈"}{points} <small>{points === 1 ? "pt" : "pts"}</small>
      </output>
    </>
  );

  if (playerNames) {
    const King = pieces[side + "K"];
    return (
      <section className={styles.tile} aria-label={label} data-player={name} data-active={active}>
        <div className={styles.face}>
          <span className={styles.king} data-board-state={boardState} aria-hidden><King svgStyle={{ width: "74%", height: "74%" }} /></span>
          {onPlayerNameChange ? (
            <label className={styles.editName} title={`Edit ${color} name`}>
              {!player && <Pencil size={13} aria-hidden />}
              <input type="text" aria-label={`${color} player name`} placeholder={`Add ${color} name`}
                maxLength={50} value={player ?? ""} autoComplete="off"
                onChange={event => onPlayerNameChange(side === "w" ? "white" : "black", event.target.value)}
                onKeyDown={event => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }} />
            </label>
          ) : (
            <div className={styles.identity} title={label}>
              <strong>{name ?? color}</strong>
              {(name || rating) && <small>{name && color}{name && rating && " · "}{rating && <span>({rating})</span>}</small>}
            </div>
          )}
          {captures}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.row} aria-label={`Captured by ${color}`} data-active={active}>
      <strong><i data-side={side} /><span>{color}</span></strong>
      {captures}
    </section>
  );
}
