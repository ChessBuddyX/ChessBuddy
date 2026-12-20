
import type {
    ExplainMoveRequest,
} from "@/backend/ai/validation/moveExplanation-validation";

import type {
    CandidateMove,
} from "@/app/hooks/chess/useMoveClassification";

import type {
    GamePhase,
    CriticalMoment,
    MoveClassification,
} from "@/types/game-review";

import type {
    MainlineData,
} from "@/backend/lib/games/getMainline";

export interface EnginePosition {
    candidates: CandidateMove[];
    best: CandidateMove;
}

export interface MoveAccuracyRecord {
    accuracy: number;
    color: "w" | "b";
    phase: GamePhase;
}

export interface WeightedAccuracyRecord {
    accuracy: number;
    weight: number;
}

export interface PhaseAccuracyInput {
    opening: {
        accuracy: number;
    };
    middlegame: {
        accuracy: number;
    };
    endgame: {
        accuracy: number;
    };
}

export interface PendingCriticalMoment {
    moment: CriticalMoment;
    explanationRequest: ExplainMoveRequest;
}

export interface CriticalMomentExplanationInput {
    move: MainlineData["moves"][number];
    classification: MoveClassification;
    afterPosition: EnginePosition;
    previousMoves: string[];
}
