export interface ChessMoveData {
    color: "w" | "b";
    from: string;
    to: string;
    piece: string;
    captured?: string;
    promotion?: string;
    flags: string;
    san: string;
    lan: string;
    before: string;
    after: string;
}

export interface VariationNode {
    id: string;
    comment?: string;
    parentId: string | null;
    move: ChessMoveData | null;
    fen: string;

    childrenIds: string[];

    mainChildId: string | null;
    lastVisitedChildId: string | null;
}

export interface VariationTree {
    [nodeId: string]: VariationNode;
}

export interface GameMetadata {
    /** Seconds remaining after the move, keyed by imported node ID. */
    clocks?: Record<string, number>;
    event?: string;
    site?: string;
    date?: string;
    round?: string;
    white?: string;
    black?: string;
    whiteRating?: number;
    blackRating?: number;
    result?: string;
    termination?: string;
    eco?: string;
    opening?: string;
}

export type GameSource = "manual" | "pgn" | "chesscom" | "bot";

export interface ChessGame {
    _id?: string;
    userId?: string | null;

    title: string;
    nodes: VariationTree;

    currentNodeId: string;
    forwardNodeIds: string[];

    source: GameSource;
    externalGameId?: string;
    playerColor?: "white" | "black";
    playedAt?: Date;
    timeClass?: string;
    timeControl?: string;
    metadata?: GameMetadata;

    schemaVersion: number;

    createdAt?: Date;
    updatedAt?: Date;
}
