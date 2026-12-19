
import type {
    GameAnalysisBreakdown,
    PieceActivityAnalysis,
    TacticalPlayAnalysis,
} from "@/types/game-review";

// --------------------------------------------------
// CREATE GAME ANALYSIS BREAKDOWN
// --------------------------------------------------

export function createGameAnalysisBreakdown(
    pieceActivity: PieceActivityAnalysis,
    tacticalPlay: TacticalPlayAnalysis,
): GameAnalysisBreakdown {
    return {
        pieceActivity,

        tacticalPlay,

        exchangeQuality: {
            totalExchanges: 0,
            favorable: 0,
            equal: 0,
            unfavorable: 0,
        },

        pawnStructure: {
            sampledPositions: 0,
            doubledPawns: 0,
            isolatedPawns: 0,
            backwardPawns: 0,
            passedPawns: 0,
            connectedPawns: 0,
            pawnIslands: 0,
        },

        kingSafety: {},
        positionalPlay: {},
        spaceControl: {},
        development: {},
    };
}
