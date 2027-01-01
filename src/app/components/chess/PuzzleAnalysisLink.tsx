import Link from "next/link";
import { ScanSearch } from "lucide-react";
import { analysisQuery, type AnalysisStart } from "./analysisPosition";

type Props = {
  position: AnalysisStart;
  side?: "white" | "black";
  className?: string;
  newTab?: boolean;
};

export default function PuzzleAnalysisLink({ position, side, className, newTab }: Props) {
  const orientation = side ?? (position.fen.includes(" w ") ? "white" : "black");
  return (
    <Link className={className} href={{ pathname: "/analysis", query: analysisQuery(position, orientation) }}
      target={newTab ? "_blank" : undefined} rel={newTab ? "noopener noreferrer" : undefined}
      prefetch={false} title={newTab ? "Open the starting position in a new Analysis tab" : "Open puzzle in analysis"}>
      <ScanSearch size={16} aria-hidden /> Analysis
      {newTab && <span className="sr-only"> (opens in a new tab)</span>}
    </Link>
  );
}
