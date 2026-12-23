
import { TacticalColor, TacticalEventType, TacticalPlayAnalysis, TacticalPlayEvent } from "@/types/game-review";
import { Chess, type Square } from "chess.js";




export interface TacticalMoveInput {
    fen: string;
    ply: number;
    color: TacticalColor;

    bestMoveUci: string;
    bestLineUci: string[];

    playedMoveUci: string;

    bestScore: number;
    bestMate: number | null;

    playedScore: number;
    playedMate: number | null;

    classification: string;

    // Expected points lost, in the range 0–1.
    expectedPointsLoss: number;

    // Set only when a previous opponent move created
    // a concrete tactical opportunity.
    opponentMadeTacticalError?: boolean;
}

export interface TacticalAccumulator {
    sampledPositions: number;
    sampledPositionsByColor: Record<TacticalColor, number>;

    events: TacticalPlayEvent[];

    // Prevent duplicate events for the same move and line.
    seenSequences: Set<string>;
}

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const TACTICAL_CONFIG = {
    MIN_OPPORTUNITY_LOSS: 0.025,
    MAJOR_TACTICAL_LOSS: 0.08,

    MAX_FORCING_PV_PLIES: 5,
    OPPONENT_ERROR_THRESHOLD: 0.08,

    CATEGORY_WEIGHTS: {
        offensive: 35,
        defensive: 30,
        accuracy: 25,
        punishment: 10,
    },
} as const;
export const TACTICAL_OPPONENT_ERROR_THRESHOLD =
    TACTICAL_CONFIG.OPPONENT_ERROR_THRESHOLD;
// --------------------------------------------------
// ACCUMULATOR
// --------------------------------------------------

export function createTacticalPlayAccumulator(): TacticalAccumulator {
    return {
        sampledPositions: 0,

        sampledPositionsByColor: {
            w: 0,
            b: 0,
        },

        events: [],
        seenSequences: new Set<string>(),
    };
}

// --------------------------------------------------
// ENGINE SCORE HELPERS
// --------------------------------------------------

function winPercent(
    scoreCp: number,
    mate: number | null,
): number {
    if (mate !== null) {
        return mate > 0 ? 100 : 0;
    }

    const cp = Math.max(
        -1000,
        Math.min(1000, scoreCp),
    );

    return 100 / (1 + Math.exp(-0.00368208 * cp));
}

function getEvaluationLoss(
    bestScore: number,
    bestMate: number | null,
    playedScore: number,
    playedMate: number | null,
): number {
    const best = winPercent(bestScore, bestMate);
    const played = winPercent(playedScore, playedMate);

    return Number(
        (Math.max(0, best - played) / 100).toFixed(4),
    );
}

/**
 * Both values represent expected points lost.
 *
 * We use the larger value so that a small difference
 * caused by rounding does not hide a meaningful loss.
 */
function getEffectiveEvaluationLoss(
    evaluationLoss: number,
    expectedPointsLoss: number,
): number {
    const normalizedExpectedLoss = Math.max(
        0,
        Math.min(1, expectedPointsLoss),
    );

    return Math.max(
        evaluationLoss,
        normalizedExpectedLoss,
    );
}

// --------------------------------------------------
// UCI HELPERS
// --------------------------------------------------

type PromotionPiece = "q" | "r" | "b" | "n";

interface ParsedUci {
    from: Square;
    to: Square;
    promotion?: PromotionPiece;
}

function parseUci(uci: string): ParsedUci | null {
    const match = uci.match(
        /^([a-h][1-8])([a-h][1-8])([qrbn])?$/i,
    );

    if (!match) return null;

    return {
        from: match[1] as Square,
        to: match[2] as Square,
        promotion: match[3]?.toLowerCase() as
            | PromotionPiece
            | undefined,
    };
}

interface TacticalMoveFlags {
    capture: boolean;
    check: boolean;
    promotion: boolean;
    checkmate: boolean;
}

function inspectMove(
    fen: string,
    uci: string,
): TacticalMoveFlags | null {
    try {
        const chess = new Chess(fen);
        const parsed = parseUci(uci);

        if (!parsed) return null;

        const move = chess.move({
            from: parsed.from,
            to: parsed.to,
            promotion: parsed.promotion,
        });

        if (!move) return null;

        return {
            capture: move.isCapture(),
            check: chess.isCheck(),
            promotion: move.isPromotion(),
            checkmate: chess.isCheckmate(),
        };
    } catch {
        return null;
    }
}

// --------------------------------------------------
// FORCING LINE DETECTION
// --------------------------------------------------

/**
 * Checks whether the engine's principal variation
 * contains a forcing move.
 *
 * This detects tactical signals such as captures,
 * checks, promotions and mate.
 *
 * It does not prove a specific motif like a fork,
 * pin, skewer or discovered attack.
 */
function hasForcingContinuation(
    fen: string,
    pv: string[],
): boolean {
    if (!pv.length) return false;

    try {
        const chess = new Chess(fen);

        const moves = pv.slice(
            0,
            TACTICAL_CONFIG.MAX_FORCING_PV_PLIES,
        );

        for (const uci of moves) {
            const parsed = parseUci(uci);

            if (!parsed) break;

            const move = chess.move({
                from: parsed.from,
                to: parsed.to,
                promotion: parsed.promotion,
            });

            if (!move) break;

            if (
                move.isCapture() ||
                move.isPromotion() ||
                chess.isCheck() ||
                chess.isCheckmate()
            ) {
                return true;
            }

            if (chess.isGameOver()) break;
        }

        return false;
    } catch {
        return false;
    }
}

// --------------------------------------------------
// POSITION HELPERS
// --------------------------------------------------

function isPositionInCheck(fen: string): boolean {
    try {
        return new Chess(fen).isCheck();
    } catch {
        return false;
    }
}

function isMateOpportunity(
    mate: number | null,
): boolean {
    return mate !== null && mate > 0;
}

// --------------------------------------------------
// MOVE CLASSIFICATION HELPERS
// --------------------------------------------------

function getClassificationSeverity(
    classification: string,
): number {
    switch (classification.toLowerCase()) {
        case "blunder":
            return 4;

        case "mistake":
            return 3;

        case "inaccuracy":
            return 2;

        default:
            return 1;
    }
}

// --------------------------------------------------
// TACTICAL RESPONSE SCORING
// --------------------------------------------------

/**
 * Measures how well the player handled a detected
 * tactical opportunity.
 *
 * This is not the same as general move accuracy.
 */
function scoreTacticalResponse(
    evaluationLoss: number,
): number {
    if (evaluationLoss <= 0.01) return 100;
    if (evaluationLoss <= 0.025) return 90;
    if (evaluationLoss <= 0.05) return 75;
    if (evaluationLoss <= 0.10) return 55;
    if (evaluationLoss <= 0.18) return 30;

    return 0;
}

function getEventWeight(
    evaluationLoss: number,
    mateOpportunity: boolean,
    classification: string,
): number {
    if (mateOpportunity) return 3;

    let weight = 1;

    if (evaluationLoss >= 0.15) {
        weight = 3;
    } else if (evaluationLoss >= 0.08) {
        weight = 2.5;
    } else if (evaluationLoss >= 0.04) {
        weight = 2;
    }

    // A serious classification increases the importance
    // of an already-detected tactical event.
    const severity = getClassificationSeverity(classification);

    if (severity === 4) {
        weight *= 1.2;
    }

    return Number(weight.toFixed(2));
}

// --------------------------------------------------
// EVENT DESCRIPTION
// --------------------------------------------------

function getEventDescription(
    type: TacticalEventType,
    score: number,
    evaluationLoss: number,
): string {
    if (type === "defensive") {
        if (score >= 90) {
            return "Found a strong defensive response to a tactical threat.";
        }

        if (score >= 55) {
            return "Handled a defensive opportunity, but the response was not fully accurate.";
        }

        return "Missed or inaccurately handled a defensive opportunity.";
    }

    if (type === "punishment") {
        if (score >= 90) {
            return "Successfully punished the opponent's tactical error.";
        }

        if (score >= 55) {
            return "Partially exploited the opponent's tactical error.";
        }

        return "Failed to fully exploit the opponent's tactical error.";
    }

    if (type === "offensive") {
        if (score >= 90) {
            return "Successfully executed an available tactical opportunity.";
        }

        if (score >= 55) {
            return "Found a tactical continuation, but did not execute it accurately.";
        }

        return "Missed or inaccurately executed an available tactic.";
    }

    if (evaluationLoss >= TACTICAL_CONFIG.MAJOR_TACTICAL_LOSS) {
        return "The played move significantly reduced the available tactical advantage.";
    }

    return "Played the strongest tactical continuation available.";
}

// --------------------------------------------------
// EVENT DEDUPLICATION
// --------------------------------------------------

function getSequenceKey(
    color: TacticalColor,
    ply: number,
    bestLineUci: string[],
): string | null {
    if (!bestLineUci.length) return null;

    return [
        color,
        ply,
        ...bestLineUci.slice(0, 3),
    ].join(":");
}

// --------------------------------------------------
// ADD ONE MOVE TO TACTICAL ANALYSIS
// --------------------------------------------------

export function addTacticalPlaySample(
    accumulator: TacticalAccumulator,
    input: TacticalMoveInput,
): void {
    const {
        fen,
        ply,
        color,
        bestMoveUci,
        bestLineUci,
        playedMoveUci,
        bestScore,
        bestMate,
        playedScore,
        playedMate,
        classification,
        expectedPointsLoss,
        opponentMadeTacticalError = false,
    } = input;

    // ----------------------------------------------
    // COUNT VALID SAMPLED POSITIONS
    // ----------------------------------------------

    accumulator.sampledPositions++;
    accumulator.sampledPositionsByColor[color]++;

    // ----------------------------------------------
    // INSPECT BEST AND PLAYED MOVES
    // ----------------------------------------------

    const bestMoveFlags = inspectMove(
        fen,
        bestMoveUci,
    );

    const playedMoveFlags = inspectMove(
        fen,
        playedMoveUci,
    );

    if (!bestMoveFlags || !playedMoveFlags) {
        return;
    }

    // ----------------------------------------------
    // DETECT FORCING TACTICAL LINES
    // ----------------------------------------------

    const bestLineIsForcing = hasForcingContinuation(
        fen,
        bestLineUci,
    );

    const bestMoveIsForcing =
        bestMoveFlags.capture ||
        bestMoveFlags.check ||
        bestMoveFlags.promotion ||
        bestMoveFlags.checkmate;


    const isInCheck = isPositionInCheck(fen);

    const isDefensiveOpportunity = isInCheck;

    const isPunishmentOpportunity =
        opponentMadeTacticalError &&
        bestLineIsForcing;

    // A forcing continuation must exist for an
    // offensive opportunity. A routine capture alone
    // is not enough to create a tactical event.
    const isOffensiveOpportunity =
        !isDefensiveOpportunity &&
        !isPunishmentOpportunity &&
        bestLineIsForcing;

    if (
        !isDefensiveOpportunity &&
        !isPunishmentOpportunity &&
        !isOffensiveOpportunity
    ) {
        return;
    }

    // ----------------------------------------------
    // EVALUATION LOSS
    // ----------------------------------------------

    const rawEvaluationLoss = getEvaluationLoss(
        bestScore,
        bestMate,
        playedScore,
        playedMate,
    );

    const evaluationLoss = getEffectiveEvaluationLoss(
        rawEvaluationLoss,
        expectedPointsLoss,
    );

    const playedBestMove =
        bestMoveUci.toLowerCase() ===
        playedMoveUci.toLowerCase();

    // ----------------------------------------------
    // MEANINGFUL OPPORTUNITY CHECK
    // ----------------------------------------------

    const hasMeaningfulLoss =
        evaluationLoss >=
        TACTICAL_CONFIG.MIN_OPPORTUNITY_LOSS;

    const correctlyExecutedForcingMove =
        playedBestMove &&
        (bestMoveIsForcing || bestLineIsForcing);

    const isMeaningfulOpportunity =
        hasMeaningfulLoss ||
        correctlyExecutedForcingMove ||
        isDefensiveOpportunity ||
        isPunishmentOpportunity;

    if (!isMeaningfulOpportunity) {
        return;
    }

    // ----------------------------------------------
    // DEDUPLICATE
    // ----------------------------------------------

    const sequenceKey = getSequenceKey(
        color,
        ply,
        bestLineUci,
    );

    if (
        sequenceKey &&
        accumulator.seenSequences.has(sequenceKey)
    ) {
        return;
    }

    if (sequenceKey) {
        accumulator.seenSequences.add(sequenceKey);
    }

    // ----------------------------------------------
    // EVENT TYPE
    // ----------------------------------------------

    let type: TacticalEventType;

    if (isDefensiveOpportunity) {
        type = "defensive";
    } else if (isPunishmentOpportunity) {
        type = "punishment";
    } else if (playedBestMove) {
        type = "accuracy";
    } else {
        type = "offensive";
    }

    // ----------------------------------------------
    // SCORE AND IMPORTANCE
    // ----------------------------------------------

    const score = scoreTacticalResponse(
        evaluationLoss,
    );

    const weight = getEventWeight(
        evaluationLoss,
        isMateOpportunity(bestMate),
        classification,
    );

    // ----------------------------------------------
    // SAVE EVENT
    // ----------------------------------------------

    accumulator.events.push({
        ply,
        color,
        type,
        score,
        weight,

        bestMoveUci,
        playedMoveUci,

        evaluationLoss,

        description: getEventDescription(
            type,
            score,
            evaluationLoss,
        ),
    });
}

// --------------------------------------------------
// CATEGORY SCORE
// --------------------------------------------------

function calculateCategoryScore(
    events: TacticalPlayEvent[],
    type: TacticalEventType,
): number | null {
    const matchingEvents = events.filter(
        (event) => event.type === type,
    );

    if (!matchingEvents.length) return null;

    const totalWeight = matchingEvents.reduce(
        (sum, event) => sum + event.weight,
        0,
    );

    if (totalWeight <= 0) return null;

    const weightedScore = matchingEvents.reduce(
        (sum, event) =>
            sum + event.score * event.weight,
        0,
    );

    return Number(
        (weightedScore / totalWeight).toFixed(2),
    );
}

// --------------------------------------------------
// FINAL SCORE
// --------------------------------------------------

function calculateOverallScore(
    categories: {
        offensive: number | null;
        defensive: number | null;
        accuracy: number | null;
        punishment: number | null;
    },
): number | null {
    const categoryWeights =
        TACTICAL_CONFIG.CATEGORY_WEIGHTS;

    const availableCategories = [
        {
            score: categories.offensive,
            weight: categoryWeights.offensive,
        },
        {
            score: categories.defensive,
            weight: categoryWeights.defensive,
        },
        {
            score: categories.accuracy,
            weight: categoryWeights.accuracy,
        },
        {
            score: categories.punishment,
            weight: categoryWeights.punishment,
        },
    ].filter(
        (
            category,
        ): category is typeof category & { score: number } =>
            category.score !== null,
    );

    if (!availableCategories.length) {
        return null;
    }

    const totalWeight = availableCategories.reduce(
        (sum, category) => sum + category.weight,
        0,
    );

    const weightedScore = availableCategories.reduce(
        (sum, category) =>
            sum + category.score * category.weight,
        0,
    );

    return Number(
        (weightedScore / totalWeight).toFixed(2),
    );
}

// --------------------------------------------------
// FINALIZE PLAYER TACTICAL ANALYSIS
// --------------------------------------------------

export function finalizeTacticalPlay(
    accumulator: TacticalAccumulator,
    color: TacticalColor,
): TacticalPlayAnalysis {
    const events = accumulator.events.filter(
        (event) => event.color === color,
    );

    const offensiveRaw = calculateCategoryScore(
        events,
        "offensive",
    );

    const defensiveRaw = calculateCategoryScore(
        events,
        "defensive",
    );

    const accuracyRaw = calculateCategoryScore(
        events,
        "accuracy",
    );

    const punishmentRaw = calculateCategoryScore(
        events,
        "punishment",
    );

    // Always return numeric values for the UI.
    // A category without detected opportunities gets 0,
    // rather than null.
    const offensive = offensiveRaw ?? 0;
    const defensive = defensiveRaw ?? 0;
    const accuracy = accuracyRaw ?? 0;
    const punishment = punishmentRaw ?? 0;

    // Calculate the overall score using only categories
    // for which actual opportunities were detected.
    const score = calculateOverallScore({
        offensive: offensiveRaw,
        defensive: defensiveRaw,
        accuracy: accuracyRaw,
        punishment: punishmentRaw,
    });

    const successful = events.filter(
        (event) => event.score >= 75,
    ).length;

    const missed = events.filter(
        (event) => event.score < 55,
    ).length;

    const defensiveResources = events.filter(
        (event) =>
            event.type === "defensive" &&
            event.score >= 75,
    ).length;

    const tacticalErrors = events.filter(
        (event) => event.score < 55,
    ).length;

    return {
        score,

        opportunities: events.length,
        successful,
        missed,
        defensiveResources,
        tacticalErrors,

        offensive,
        defensive,
        accuracy,
        punishment,

        sampledPositions:
            accumulator.sampledPositionsByColor[color],

        events,
    };
}
