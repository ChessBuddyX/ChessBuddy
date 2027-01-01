
"use client";

import { api } from "@/app/apiClient";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import type { VariationNode } from "@/types/chess/game";

import type {
    ClassificationCounts,
    CriticalMoment,
    GameAIReport,
    GameReviewMove,
    GameReviewStatus,
    MoveClassification,
    PawnStructureSnapshot,
    ReportPlayer,
    ReviewSide,
    SaveGameReviewInput,
} from "@/types/game-review";

// --------------------------------------------------
// API RESPONSE TYPES
// --------------------------------------------------

export interface ReviewGraphMove {
    bestMoveUci?: string;
    expectedPointsLoss?: number;
    mistakeExplanation?: string;
    nodeId: string;
    ply: number;
    classification: MoveClassification;
    evaluationBeforeWhiteCp: number;
    evaluationAfterWhiteCp: number;
}

export interface GameReviewSummary {
    puzzleCount?: number;
    playerColor?: ReviewSide;
    depth: number;
    white: {
        accuracy: number;
        counts: ClassificationCounts;
    };

    black: {
        accuracy: number;
        counts: ClassificationCounts;
    };

    moves: ReviewGraphMove[];
}

export interface GameReviewDetails {
    puzzleCount?: number;
    playerColor?: ReviewSide;
    _id: string;
    gameId: string;
    mainlineSignature: string;

    engineVersion: string;
    analysisVersion: number;
    depth: number;
    multiPV: number;

    status: GameReviewStatus;

    analyzedPositions: number;
    totalPositions: number;

    breakdownLocked?: boolean;
    white: ReportPlayer;
    black: ReportPlayer;

    moves: GameReviewMove[];

    pawnStructures: PawnStructureSnapshot[];
    criticalMoments: CriticalMoment[];

    aiReport?: GameAIReport;

    createdAt: string;
    updatedAt: string;
}

export type ReviewReason =
    | "not_found"
    | "mainline_changed"
    | "analysis_version_changed"
    | "incomplete"
    | null;

export type ReviewStatus =
    | "idle"
    | "loading"
    | "ready"
    | "needs-analysis"
    | "saving"
    | "error";

export type DetailsStatus =
    | "idle"
    | "loading"
    | "ready"
    | "error";

interface UseGameReviewOptions {
    gameId: string | null;
    nodes: Record<string, VariationNode>;
}

interface ReviewApiResponse<T> {
    review: T | null;
    needsAnalysis: boolean;
    reason: ReviewReason;
}

interface DetailsRequest {
    key: string;
    promise: Promise<GameReviewDetails | null>;
}

// --------------------------------------------------
// MAINLINE SIGNATURE
// --------------------------------------------------

function createMainlinePayload(
    nodes: Record<string, VariationNode>
): string | null {
    const root = nodes.root;

    if (!root) return null;

    const moves: string[] = [];
    const visited = new Set<string>(["root"]);

    let currentNode = root;

    while (currentNode.mainChildId) {
        const childId = currentNode.mainChildId;

        if (visited.has(childId)) {
            throw new Error("Cycle detected in the game mainline.");
        }

        const child = nodes[childId];

        if (!child) {
            throw new Error(`Mainline node "${childId}" not found.`);
        }

        if (child.parentId !== currentNode.id || !child.move) {
            throw new Error(`Invalid mainline node "${childId}".`);
        }

        const move = child.move;

        moves.push(
            `${move.from}${move.to}${move.promotion ?? ""}`
        );

        visited.add(childId);
        currentNode = child;
    }

    return JSON.stringify({
        startingFen: root.fen,
        moves,
    });
}

async function createSignature(payload: string): Promise<string> {
    const encoded = new TextEncoder().encode(payload);

    const hashBuffer = await window.crypto.subtle.digest(
        "SHA-256",
        encoded
    );

    return Array.from(new Uint8Array(hashBuffer))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}

// --------------------------------------------------
// RESPONSE HELPERS
// --------------------------------------------------

function toSummary(
    details: GameReviewDetails
): GameReviewSummary {
    return {
        depth: details.depth,
        playerColor: details.playerColor,
        puzzleCount: details.puzzleCount,
        white: {
            accuracy: details.white.accuracy,
            counts: details.white.counts,
        },

        black: {
            accuracy: details.black.accuracy,
            counts: details.black.counts,
        },

        moves: details.moves.map((move) => ({
            nodeId: move.nodeId,
            ply: move.ply,
            bestMoveUci: move.bestMoveUci,
            expectedPointsLoss: move.expectedPointsLoss,
            mistakeExplanation: move.mistakeExplanation,
            classification: move.classification,
            evaluationBeforeWhiteCp: move.evaluationBeforeWhiteCp,
            evaluationAfterWhiteCp: move.evaluationAfterWhiteCp,
        })),
    };
}

// --------------------------------------------------
// HOOK
// --------------------------------------------------

export function useGameReview({
    gameId,
    nodes,
}: UseGameReviewOptions) {
    // ----------------------------------------------
    // OVERVIEW STATE
    // ----------------------------------------------

    const [review, setReview] =
        useState<GameReviewSummary | null>(null);

    const [status, setStatus] =
        useState<ReviewStatus>("idle");

    const [reason, setReason] =
        useState<ReviewReason>(null);

    const [error, setError] =
        useState<string | null>(null);

    // ----------------------------------------------
    // DETAILED REPORT STATE
    // ----------------------------------------------

    const [detailedReview, setDetailedReview] =
        useState<GameReviewDetails | null>(null);

    const [detailsStatus, setDetailsStatus] =
        useState<DetailsStatus>("idle");

    const [detailsError, setDetailsError] =
        useState<string | null>(null);

    // ----------------------------------------------
    // SIGNATURE STATE
    // ----------------------------------------------

    const [mainlineSignature, setMainlineSignature] =
        useState<string | null>(null);

    // ----------------------------------------------
    // REQUEST CONTROL
    // ----------------------------------------------

    const summaryRequestIdRef = useRef(0);
    const detailsRequestIdRef = useRef(0);
    const saveRequestIdRef = useRef(0);

    const detailsRequestRef = useRef<DetailsRequest | null>(null);

    // ----------------------------------------------
    // MAINLINE PAYLOAD
    // ----------------------------------------------

    const mainlinePayload = useMemo(() => {
        try {
            return createMainlinePayload(nodes);
        } catch (error) {
            console.error("INVALID GAME MAINLINE:", error);
            return null;
        }
    }, [nodes]);

    // ----------------------------------------------
    // REQUEST KEY
    // ----------------------------------------------

    const requestKey = useMemo(
        () =>
            gameId && mainlinePayload
                ? `${gameId}:${mainlinePayload}`
                : null,
        [gameId, mainlinePayload]
    );
    const [activeKey, setActiveKey] = useState<string | null>(null);

    // ----------------------------------------------
    // FETCH OVERVIEW
    // ----------------------------------------------

    const refreshReview = useCallback(async (): Promise<
        GameReviewSummary | null
    > => {
        if (!gameId || !mainlinePayload) {
            return null;
        }

        const requestId = ++summaryRequestIdRef.current;

        try {
            setActiveKey(requestKey);
            setStatus("loading");
            setMainlineSignature(null);
            setError(null);

            setReview(null);
            setReason(null);

            setDetailedReview(null);
            setDetailsStatus("idle");
            setDetailsError(null);

            detailsRequestRef.current = null;
            detailsRequestIdRef.current++;

            const signature = await createSignature(mainlinePayload);

            if (requestId !== summaryRequestIdRef.current) {
                return null;
            }

            setMainlineSignature(signature);

            const response = await api.get<
                ReviewApiResponse<GameReviewSummary>
            >(`/api/games/${gameId}/review`);

            if (requestId !== summaryRequestIdRef.current) {
                return null;
            }

            const data = response.data;

            if (data.needsAnalysis || !data.review) {
                setReview(null);
                setReason(data.reason);
                setStatus("needs-analysis");

                return null;
            }

            setReview(data.review);
            setReason(null);
            setStatus("ready");

            return data.review;
        } catch (err) {
            if (requestId !== summaryRequestIdRef.current) {
                return null;
            }

            console.error("LOAD GAME REVIEW ERROR:", err);

            setReview(null);

            setError(
                api.isAxiosError(err)
                    ? err.response?.data?.error ??
                    "Failed to load game review."
                    : "Failed to load game review."
            );

            setStatus("error");

            return null;
        }
    }, [gameId, mainlinePayload, requestKey]);

    // ----------------------------------------------
    // FETCH DETAILED REPORT
    // ----------------------------------------------

    const fetchDetailedReview = useCallback(async (): Promise<
        GameReviewDetails | null
    > => {
        if (!gameId || !requestKey) {
            return null;
        }

        // Reuse cached detailed report.
        if (activeKey === requestKey && detailedReview) {
            return detailedReview;
        }

        // Reuse an existing in-flight request.
        if (detailsRequestRef.current?.key === requestKey) {
            return detailsRequestRef.current.promise;
        }

        const requestId = ++detailsRequestIdRef.current;

        setDetailsStatus("loading");
        setDetailsError(null);

        const promise = (async () => {
            try {
                const response = await api.get<
                    ReviewApiResponse<GameReviewDetails>
                >(`/api/games/${gameId}/review?view=details`);

                if (requestId !== detailsRequestIdRef.current) {
                    return null;
                }

                const data = response.data;

                if (data.needsAnalysis || !data.review) {
                    setDetailsStatus("idle");

                    setDetailsError(
                        "The detailed review is no longer available."
                    );

                    if (data.reason) {
                        setReason(data.reason);
                        setStatus("needs-analysis");
                        setReview(null);
                        setDetailedReview(null);
                    }

                    return null;
                }

                setDetailedReview(data.review);
                setDetailsStatus("ready");

                return data.review;
            } catch (err) {
                if (requestId !== detailsRequestIdRef.current) {
                    return null;
                }

                console.error("LOAD DETAILED REVIEW ERROR:", err);

                setDetailsStatus("error");

                setDetailsError(
                    api.isAxiosError(err)
                        ? err.response?.data?.error ??
                        "Failed to load detailed report."
                        : "Failed to load detailed report."
                );

                return null;
            } finally {
                if (
                    detailsRequestRef.current?.key === requestKey &&
                    requestId === detailsRequestIdRef.current
                ) {
                    detailsRequestRef.current = null;
                }
            }
        })();

        detailsRequestRef.current = {
            key: requestKey,
            promise,
        };

        return promise;
    }, [gameId, requestKey, activeKey, detailedReview]);

    // ----------------------------------------------
    // LOAD OVERVIEW WHEN GAME OR MAINLINE CHANGES
    // ----------------------------------------------

    useEffect(() => {
        if (!requestKey) return;

        const summaryRequestId = summaryRequestIdRef;
        const detailsRequestId = detailsRequestIdRef;
        const saveRequestId = saveRequestIdRef;
        let active = true;

        // Skip requests for a mainline that was superseded before the fetch started.
        queueMicrotask(() => {
            if (active) void refreshReview();
        });

        return () => {
            active = false;
            summaryRequestId.current++;
            detailsRequestId.current++;
            saveRequestId.current++;

            detailsRequestRef.current = null;
        };
    }, [requestKey, refreshReview]);

    // ----------------------------------------------
    // SAVE COMPLETED ANALYSIS
    // ----------------------------------------------

    const saveReview = useCallback(
        async (data: SaveGameReviewInput) => {
            if (!gameId || !mainlinePayload) {
                throw new Error("Game or mainline is not available.");
            }

            const requestId = ++saveRequestIdRef.current;

            try {
                setStatus("saving");
                setError(null);

                const signature = await createSignature(mainlinePayload);

                if (requestId !== saveRequestIdRef.current) {
                    throw new Error("Review save was cancelled.");
                }

                const response = await api.post(
                    `/api/games/${gameId}/review`,
                    {
                        ...data,
                        mainlineSignature: signature,
                    }
                );

                if (requestId !== saveRequestIdRef.current) {
                    throw new Error("A newer review save has started.");
                }

                const savedReview =
                    response.data.review as GameReviewDetails;

                setReview(toSummary(savedReview));

                // POST already returned the complete review.
                // No additional details request is needed.
                setDetailedReview(savedReview);
                setDetailsStatus("ready");
                setDetailsError(null);

                setMainlineSignature(signature);
                setReason(null);
                setStatus("ready");

                return savedReview;
            } catch (err) {
                if (requestId !== saveRequestIdRef.current) {
                    throw err;
                }

                console.error("SAVE GAME REVIEW ERROR:", err);

                const message = api.isAxiosError(err)
                    ? err.response?.data?.error ??
                    "Failed to save game review."
                    : err instanceof Error
                        ? err.message
                        : "Failed to save game review.";

                setError(message);

                if (
                    api.isAxiosError(err) &&
                    err.response?.status === 409
                ) {
                    setReview(null);
                    setDetailedReview(null);

                    setDetailsStatus("idle");
                    setReason("mainline_changed");
                    setStatus("needs-analysis");
                } else {
                    setStatus("error");
                }

                throw err;
            }
        },
        [gameId, mainlinePayload]
    );

    // ----------------------------------------------
    // RETURN
    // ----------------------------------------------

    const isAvailable = requestKey !== null && requestKey === activeKey;
    const isPending = requestKey !== null && requestKey !== activeKey;

    return {
        // Overview
        review: isAvailable ? review : null,
        status: isPending ? "loading" : isAvailable ? status : "idle",
        reason: isAvailable ? reason : null,
        error: isAvailable ? error : null,

        // Detailed report
        detailedReview: isAvailable ? detailedReview : null,
        detailsStatus: isAvailable ? detailsStatus : "idle",
        detailsError: isAvailable ? detailsError : null,

        // Signature
        mainlineSignature:
            isAvailable ? mainlineSignature : null,

        // Flags
        isLoading:
            isPending || (isAvailable && status === "loading"),

        isReady:
            isAvailable && status === "ready",

        needsAnalysis:
            isAvailable && status === "needs-analysis",

        isSaving:
            isAvailable && status === "saving",

        isDetailsLoading:
            isAvailable && detailsStatus === "loading",

        isDetailsReady:
            isAvailable && detailsStatus === "ready",

        // Actions
        saveReview,
        refreshReview,
        fetchDetailedReview,
    };
}
