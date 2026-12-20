export interface UseChessEngineProps {
  fen: string;
  turn: "w" | "b";
  enabled?: boolean;
}

export interface EngineLine {
  multipv: number;
  move: string;
  pv: string;
  evaluation: number;
  mate?: number | null;
}

export interface EngineAnalysisState {
  fen: string;
  positionEvaluation: number;
  depth: number;
  bestLine: string;
  possibleMate: string;
  topMoves: EngineLine[];
}