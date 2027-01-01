"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useSyncExternalStore,
    type ReactNode,
} from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck } from "lucide-react";
import toast, { Toaster } from "react-hot-toast";
import styles from "./ReviewToast.module.css";
import { invalidateDashboard } from "../accountRequests";
import { listenForGameDeletions } from "../gameDeletion";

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
    ) => ReviewJob | undefined;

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

    useEffect(listenForGameDeletions, []);

    useEffect(() => {
        let previous = getSnapshot();
        return subscribe(() => {
            const current = getSnapshot();
            for (const job of current) {
                if (job.status !== "completed" || previous.includes(job)) continue;
                invalidateDashboard();
                const moves = job.progress.totalMoves;
                toast.custom(notification => (
                    <div {...notification.ariaProps} className={styles.toast} data-visible={notification.visible}>
                        <BadgeCheck className={styles.badge} size={36} aria-hidden />
                        <div className={styles.copy}>
                            <strong>Game review ready</strong>
                            <span>{moves} {moves === 1 ? "move" : "moves"}</span>
                        </div>
                        <Link href={`/games/${encodeURIComponent(job.gameId)}/review`}
                            onClick={() => toast.dismiss(notification.id)}
                            className={styles.action}>
                            View review <ArrowRight size={15} aria-hidden />
                        </Link>
                    </div>
                ), { id: "review-" + job.gameId, duration: 3000 });
            }
            previous = current;
        });
    }, []);

    // ----------------------------------------------
    // ENQUEUE
    // ----------------------------------------------

    const enqueueReview = useCallback(
        (input: EnqueueReviewInput) => {
            // Read the live snapshot so rapid clicks cannot queue a third review.
            const active = getSnapshot().filter(job => job.status === "running" || job.status === "queued");
            const existing = active.find(job => job.gameId === input.gameId &&
                job.mainlineSignature === input.mainlineSignature);
            if (existing) return existing;
            if (active.length >= 2) {
                toast.error("Two reviews are processing. Start another when one finishes.", {
                    id: "review-limit", duration: 3000,
                });
                return;
            }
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
            <Toaster position="top-center" toastOptions={{
                style: { background: "var(--surface)", color: "var(--foreground)", border: "1px solid var(--border)" },
            }} />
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
