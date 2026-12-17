
"use client";

import axios from "axios";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import type { VariationNode } from "@/types/chess/game";
import {
    GameReviewMove,
    MoveClassification,
    SaveGameReviewInput,
} from "@/types/game-review";

type ClassificationCounts = Record<MoveClassification, number>;

export interface GameReviewData {
    _id: string;
    gameId: string;
    mainlineSignature: string;
    engineVersion: string;
    analysisVersion: number;
    depth: number;
    multiPV: number;
    status: "pending" | "processing" | "completed" | "failed";
    analyzedPositions: number;
    totalPositions: number;
    white: {
        accuracy: number;
        counts: ClassificationCounts;
    };
    black: {
        accuracy: number;
        counts: ClassificationCounts;
    };
    moves: GameReviewMove[];
    createdAt: string;
    updatedAt: string;
}

type ReviewReason =
    | "not_found"
    | "mainline_changed"
    | "analysis_version_changed"
    | "incomplete"
    | null;

type ReviewStatus =
    | "idle"
    | "loading"
    | "ready"
    | "needs-analysis"
    | "saving"
    | "error";

interface UseGameReviewOptions {
    gameId: string | null;
    nodes: Record<string, VariationNode>;
}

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

    // Must match the backend's signature payload exactly.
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

export function useGameReview({
    gameId,
    nodes,
}: UseGameReviewOptions) {
    const [review, setReview] = useState<GameReviewData | null>(null);

    const [status, setStatus] = useState<ReviewStatus>("idle");

    const [reason, setReason] = useState<ReviewReason>(null);

    const [error, setError] = useState<string | null>(null);

    const [mainlineSignature, setMainlineSignature] = useState<
        string | null
    >(null);

    // Prevent outdated requests from updating the current review.
    const requestIdRef = useRef(0);

    // This string changes only when the mainline changes.
    // Adding or editing a variation does not change it.
    const mainlinePayload = useMemo(() => {
        try {
            return createMainlinePayload(nodes);
        } catch {
            return null;
        }
    }, [nodes]);

    // Fetch the saved review for the current game and mainline.
    const refreshReview = useCallback(async (): Promise<
        GameReviewData | null
    > => {
        if (!gameId || !mainlinePayload) {
            return null;
        }

        const requestId = ++requestIdRef.current;

        try {
            setStatus("loading");
            setError(null);
            setReview(null);
            setReason(null);

            const signature = await createSignature(mainlinePayload);

            if (requestId !== requestIdRef.current) {
                return null;
            }

            setMainlineSignature(signature);

            const response = await axios.get(
                `/api/games/${gameId}/review`
            );

            if (requestId !== requestIdRef.current) {
                return null;
            }

            const data = response.data;

            if (data.needsAnalysis) {
                setReview(null);
                setReason(data.reason);
                setStatus("needs-analysis");

                return null;
            }

            const loadedReview = data.review as GameReviewData;

            setReview(loadedReview);
            setReason(null);
            setStatus("ready");

            return loadedReview;
        } catch (err) {
            if (requestId !== requestIdRef.current) {
                return null;
            }

            console.error("LOAD GAME REVIEW ERROR:", err);

            setReview(null);
            setError(
                axios.isAxiosError(err)
                    ? err.response?.data?.error ??
                    "Failed to load game review."
                    : "Failed to load game review."
            );

            setStatus("error");

            return null;
        }
    }, [gameId, mainlinePayload]);

    // Load the saved review whenever the game or mainline changes.
    useEffect(() => {
        if (!gameId || !mainlinePayload) {
            
            setReason(null);
            setError(null);
            setMainlineSignature(null);
            return;
        }

        void refreshReview();
        const requestId = requestIdRef.current;

        return () => {
            requestIdRef.current = Math.max(requestIdRef.current, requestId) + 1;
        };
    }, [gameId, mainlinePayload, refreshReview]);

    // Save completed Stockfish analysis.
    const saveReview = useCallback(
        async (data: SaveGameReviewInput) => {
            if (!gameId || !mainlinePayload) {
                throw new Error("Game or mainline is not available.");
            }

            try {
                setStatus("saving");
                setError(null);

                const signature = await createSignature(mainlinePayload);

                const response = await axios.post(
                    `/api/games/${gameId}/review`,
                    {
                        ...data,
                        mainlineSignature: signature,
                    }
                );

                const savedReview = response.data.review as GameReviewData;

                setReview(savedReview);
                setMainlineSignature(signature);
                setReason(null);
                setStatus("ready");

                return savedReview;
            } catch (err) {
                console.error("SAVE GAME REVIEW ERROR:", err);

                const message = axios.isAxiosError(err)
                    ? err.response?.data?.error ??
                    "Failed to save game review."
                    : "Failed to save game review.";

                setError(message);

                if (
                    axios.isAxiosError(err) &&
                    err.response?.status === 409
                ) {
                    setReview(null);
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

    return {
        review: gameId && mainlinePayload ? review : null,
        status: gameId && mainlinePayload ? status : "idle",
        reason: gameId && mainlinePayload ? reason : null,
        error: gameId && mainlinePayload ? error : null,
        mainlineSignature:
            gameId && mainlinePayload ? mainlineSignature : null,

        isLoading:
            Boolean(gameId && mainlinePayload) && status === "loading",

        isReady:
            Boolean(gameId && mainlinePayload) && status === "ready",

        needsAnalysis:
            Boolean(gameId && mainlinePayload) &&
            status === "needs-analysis",

        isSaving:
            Boolean(gameId && mainlinePayload) && status === "saving",

        saveReview,
        refreshReview,
    };
}
