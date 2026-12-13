
export type OpeningExplorerSource = "lichess" | "masters";

export interface ExplorerOpening {
  eco: string;
  name: string;
}

export interface ExplorerMove {
  uci: string;
  san: string;
  averageRating: number;
  white: number;
  draws: number;
  black: number;
  opening: ExplorerOpening | null;
}

export interface OpeningExplorerData {
  opening: ExplorerOpening | null;
  white: number;
  draws: number;
  black: number;
  moves: ExplorerMove[];
}
