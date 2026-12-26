export const GAME_LIMITS = [10, 20, 50, 100] as const;
export type GameLimit = (typeof GAME_LIMITS)[number];
export const FORMATS = ["rapid", "blitz", "bullet", "daily"] as const;
type Format = (typeof FORMATS)[number];

export interface ChessComGame {
  id: string;
  white: string;
  black: string;
  side: "white" | "black";
  result: "Win" | "Loss" | "Draw";
  format: Format;
  timeControl: string;
  endedAt: number;
}

export interface ChessComList {
  username: string;
  limit: GameLimit;
  games: (ChessComGame & { imported: boolean })[];
}
