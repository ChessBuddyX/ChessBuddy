import { Chess } from "chess.js";

import type {
    Notation,
    NotationList,
    PGN,
} from "@echecs/pgn";

import type {
    ChessGame,
    ChessMoveData,
    GameMetadata,
    VariationNode,
    VariationTree,
} from "@/types/chess/game";

const INITIAL_FEN =
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const PIECE_MAP: Record<string, string> = {
    p: "pawn",
    n: "knight",
    b: "bishop",
    r: "rook",
    q: "queen",
    k: "king",
};

const PROMOTION_MAP: Record<string, string> = {
    knight: "n",
    bishop: "b",
    rook: "r",
    queen: "q",
};

function getMetadata(
    meta: PGN["meta"],
    result: PGN["result"]
): GameMetadata {
    let resultTag = "?";

    if (result === 1) resultTag = "1-0";
    if (result === 0) resultTag = "0-1";
    if (result === 0.5) resultTag = "1/2-1/2";

    return {
        event: meta.Event,
        site: meta.Site,
        date: meta.Date,
        round: meta.Round,
        white: meta.White,
        black: meta.Black,
        result: meta.Result ?? resultTag,
        eco: meta.ECO,
        opening: meta.Opening,
    };
}

function getStartingFen(meta: PGN["meta"]): string {
    return meta.FEN || INITIAL_FEN;
}

function getGameTitle(metadata: GameMetadata): string {
    if (metadata.white && metadata.black) {
        return `${metadata.white} vs ${metadata.black}`;
    }

    if (metadata.event) {
        return metadata.event;
    }

    return "Imported PGN game";
}

function findLegalMove(chess: Chess, notation: Notation) {
    const legalMoves = chess.moves({ verbose: true });

    const candidates = legalMoves.filter((move) => {
        if (PIECE_MAP[move.piece] !== notation.piece) {
            return false;
        }

        const isCapture = move.captured !== undefined;

        if (isCapture !== notation.capture) {
            return false;
        }

        // Castling must be an actual castling move.
        if (notation.castling) {
            const isKingside = move.flags.includes("k");
            const isQueenside = move.flags.includes("q");

            return notation.long
                ? isQueenside
                : isKingside;
        }

        if (!notation.to || move.to !== notation.to) {
            return false;
        }

        // SAN disambiguation: Nbd2, R1e2, Nb1d2.
        if (notation.from) {
            const hint = notation.from;

            if (hint.length === 2 && move.from !== hint) {
                return false;
            }

            if (
                hint.length === 1 &&
                /^[a-h]$/.test(hint) &&
                move.from[0] !== hint
            ) {
                return false;
            }

            if (
                hint.length === 1 &&
                /^[1-8]$/.test(hint) &&
                move.from[1] !== hint
            ) {
                return false;
            }
        }

        // Promotion.
        const expectedPromotion = notation.promotion
            ? PROMOTION_MAP[notation.promotion]
            : undefined;

        if (move.promotion !== expectedPromotion) {
            return false;
        }

        return true;
    });

    if (candidates.length !== 1) {
        throw new Error(
            candidates.length === 0
                ? `Illegal PGN move: ${JSON.stringify(notation)}`
                : `Ambiguous PGN move: ${JSON.stringify(notation)}`
        );
    }

    return candidates[0];
}

export function buildVariationTreeFromPgn(
    pgn: PGN
): Pick<
    ChessGame,
    | "title"
    | "nodes"
    | "currentNodeId"
    | "forwardNodeIds"
    | "source"
    | "timeControl"
    | "metadata"
    | "schemaVersion"
> {
    const metadata = getMetadata(pgn.meta, pgn.result);
    const startingFen = getStartingFen(pgn.meta);

    // Validate the starting position.
    try {
        new Chess(startingFen);
    } catch {
        throw new Error("The PGN contains an invalid starting FEN.");
    }

    const nodes: VariationTree = {};

    let nextNodeNumber = 1;

    // Create the root node.
    nodes.root = {
        id: "root",
        parentId: null,
        move: null,
        fen: startingFen,
        childrenIds: [],
        mainChildId: null,
        lastVisitedChildId: null,
    };

    /**
     * Creates one move node from its parent position.
     */
    function createMoveNode(
        parentId: string,
        notation: Notation
    ): string {
        const parent = nodes[parentId];

        if (!parent) {
            throw new Error("Invalid variation parent node.");
        }

        // Restore the exact position before this move.
        const chess = new Chess(parent.fen);

        // Resolve parsed SAN against legal chess.js moves.
        const legalMove = findLegalMove(chess, notation);

        const before = chess.fen();

        const move = chess.move(legalMove.san);

        if (!move) {
            throw new Error(
                `Unable to play PGN move: ${legalMove.san}`
            );
        }

        const after = chess.fen();

        const moveData: ChessMoveData = {
            color: move.color,
            from: move.from,
            to: move.to,
            piece: move.piece,
            ...(move.captured && { captured: move.captured }),
            ...(move.promotion && { promotion: move.promotion }),
            flags: move.flags,
            san: move.san,
            lan: move.lan,
            before,
            after,
        };

        const nodeId = `node-${nextNodeNumber++}`;
        if (typeof notation.clock === "number" && Number.isFinite(notation.clock) && notation.clock >= 0) {
            (metadata.clocks ??= {})[nodeId] = notation.clock;
        }

        const node: VariationNode = {
            id: nodeId,
            ...(notation.comment && { comment: notation.comment.trim().slice(0, 4000) }),
            parentId,
            move: moveData,
            fen: after,
            childrenIds: [],
            mainChildId: null,
            lastVisitedChildId: null,
        };

        nodes[nodeId] = node;

        // Attach the new node to its parent.
        parent.childrenIds.push(nodeId);

        return nodeId;
    }

    /**
     * Recursively processes one PGN line.
     *
     * Every variation starts from the position BEFORE
     * the move that it replaces.
     */
    function processLine(
        line: NotationList,
        startingNodeId: string,
        markFirstMoveAsMain: boolean
    ): string {
        let currentNodeId = startingNodeId;

        let isFirstMove = true;

        for (const pair of line) {
            const [, whiteMove, blackMove] = pair;

            const moves = [whiteMove, blackMove];

            for (const notation of moves) {
                if (!notation) continue;

                const parentId = currentNodeId;

                // Process alternative lines BEFORE creating
                // the original move they replace.
                if (notation.variants?.length) {
                    for (const variation of notation.variants) {
                        processLine(
                            variation,
                            parentId,
                            false
                        );
                    }
                }

                // Create the original move.
                const nodeId = createMoveNode(
                    parentId,
                    notation
                );

                // The original PGN line is the main line.
                // The first move of an alternative line is
                // a sibling, not the main continuation.
                const shouldBeMain =
                    !isFirstMove || markFirstMoveAsMain;

                if (shouldBeMain) {
                    nodes[parentId].mainChildId = nodeId;
                }

                currentNodeId = nodeId;

                isFirstMove = false;
            }
        }

        return currentNodeId;
    }

    // Build the complete tree from the PGN's main line.
    processLine(pgn.moves, "root", true);

    return {
        title: getGameTitle(metadata),
        nodes,
        currentNodeId: "root",
        forwardNodeIds: [],
        source: "pgn",
        timeControl: pgn.meta.TimeControl,
        metadata,
        schemaVersion: 1,
    };
}
