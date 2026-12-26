"use client";

import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useSyncExternalStore,
    type ReactNode,
} from "react";

import {
    reviewManager,
    type ReviewJob,
    type ReviewJobExecutor,
} from "@/backend/lib/game-review/reviewManager";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface EnqueueReviewInput {
    gameId: string;
    depth: ReviewJob["depth"];
    mainlineSignature: string;
    totalMoves: number;
    execute: ReviewJobExecutor;
}

interface ReviewManagerContextValue {
    jobs: ReviewJob[];

    enqueueReview: (
        input: EnqueueReviewInput,
    ) => ReviewJob;

    cancelReview: (
        jobId: string,
    ) => void;

    getReviewJob: (
        gameId: string,
        mainlineSignature: string,
    ) => ReviewJob | undefined;

    removeFinishedReview: (
        jobId: string,
    ) => void;
}

// --------------------------------------------------
// CONTEXT
// --------------------------------------------------

const ReviewManagerContext =
    createContext<ReviewManagerContextValue | null>(
        null,
    );

// Stable server snapshot.
// Do not return [] directly from getServerSnapshot,
// because that creates a new array on every call.
const EMPTY_JOBS: ReviewJob[] = [];

// --------------------------------------------------
// EXTERNAL STORE SUBSCRIPTION
// --------------------------------------------------

function subscribe(listener: () => void) {
    return reviewManager.subscribe(listener);
}

function getSnapshot() {
    return reviewManager.getSnapshot();
}

function getServerSnapshot() {
    return EMPTY_JOBS;
}

// --------------------------------------------------
// PROVIDER
// --------------------------------------------------

export function ReviewManagerProvider({
    children,
}: {
    children: ReactNode;
}) {
    const jobs = useSyncExternalStore(
        subscribe,
        getSnapshot,
        getServerSnapshot,
    );

    // ----------------------------------------------
    // ENQUEUE
    // ----------------------------------------------

    const enqueueReview = useCallback(
        (input: EnqueueReviewInput) => {
            return reviewManager.enqueue({
                gameId: input.gameId,
                depth: input.depth,
                mainlineSignature: input.mainlineSignature,
                totalMoves: input.totalMoves,
                execute: input.execute,
            });
        },
        [],
    );

    // ----------------------------------------------
    // CANCEL
    // ----------------------------------------------

    const cancelReview = useCallback(
        (jobId: string) => {
            reviewManager.cancel(jobId);
        },
        [],
    );

    // ----------------------------------------------
    // FIND JOB
    // ----------------------------------------------

    const getReviewJob = useCallback(
        (
            gameId: string,
            mainlineSignature: string,
        ) => {
            return jobs.find(
                (job) =>
                    job.gameId === gameId &&
                    job.mainlineSignature === mainlineSignature,
            );
        },
        [jobs],
    );

    // ----------------------------------------------
    // REMOVE COMPLETED / FAILED JOB
    // ----------------------------------------------

    const removeFinishedReview = useCallback(
        (jobId: string) => {
            reviewManager.removeFinished(jobId);
        },
        [],
    );

    // ----------------------------------------------
    // CONTEXT VALUE
    // ----------------------------------------------

    const value = useMemo<ReviewManagerContextValue>(
        () => ({
            jobs,
            enqueueReview,
            cancelReview,
            getReviewJob,
            removeFinishedReview,
        }),
        [
            jobs,
            enqueueReview,
            cancelReview,
            getReviewJob,
            removeFinishedReview,
        ],
    );

    return (
        <ReviewManagerContext.Provider value={value}>
            {children}
        </ReviewManagerContext.Provider>
    );
}

// --------------------------------------------------
// CONSUMER HOOK
// --------------------------------------------------

export function useReviewManager() {
    const context = useContext(ReviewManagerContext);

    if (!context) {
        throw new Error(
            "useReviewManager must be used inside ReviewManagerProvider.",
        );
    }

    return context;
}
