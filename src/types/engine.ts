export interface UseChessEngineProps {
  fen: string;
  turn: "w" | "b";
  multiPV?: 1 | 3 | 5;
  enabled?: boolean;
  maxDepth?: number;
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
