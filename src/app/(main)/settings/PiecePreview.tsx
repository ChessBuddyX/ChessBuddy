import { defaultPieces } from "react-chessboard";
import { piecesFor } from "@/app/components/chess/ChapterPieces";
import { useAdaptivePieces } from "@/app/components/chess/AdaptivePieces";
import type { PieceTheme } from "@/app/useTheme";

export default function PiecePreview({ set, colors, texture }: { set?: PieceTheme; colors: readonly string[]; texture?: string }) {
  const army = useAdaptivePieces(set ? piecesFor(set) : defaultPieces, colors);
  const raised = set && "staunton" in set && set.staunton;
  return <span className="grid grid-cols-4" style={{ paddingTop: raised ? "10%" : undefined }} aria-hidden>
    {["wN", "wQ", "bK", "bR"].map((code, i) => {
      const Icon = army[code];
      return <span key={code} className="grid aspect-square place-items-center"
        style={{ backgroundColor: colors[i % 2], backgroundImage: texture }}>
        <Icon />
      </span>;
    })}
  </span>;
}
