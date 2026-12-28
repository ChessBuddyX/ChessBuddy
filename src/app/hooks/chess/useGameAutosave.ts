
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";

import type { VariationTree } from "@/app/hooks/chess/useChessGame";

const AUTOSAVE_DELAY = 800;

type SaveStatus =
    | "initializing"
    | "unsaved"
    | "saved"
    | "saving"
    | "error"
    | "conflict";

interface GameSnapshot {
    title: string;
    nodes: VariationTree;
    currentNodeId: string;
    forwardNodeIds: string[];
}

interface ServerGame {
    __v?: number;
}

interface UseGameAutosaveOptions {
    gameId: string | null;
    initialVersion: number;
    nodes: VariationTree;
    currentNodeId: string;
    forwardNodeIds: string[];
    title?: string;
    autoSave?: boolean;
}

function extractGame(data: unknown): ServerGame {
    if (!data || typeof data !== "object") {
        throw new Error("Invalid server response");
    }

    const response = data as Record<string, unknown>;

    const candidate =
        response.game ??
        (response.data as Record<string, unknown> | undefined)?.game ??
        response.data ??
        response;

    if (!candidate || typeof candidate !== "object") {
        throw new Error("Game data was not returned by the server");
    }

    return candidate as ServerGame;
}

export function useGameAutosave({
    gameId,
    initialVersion,
    nodes,
    currentNodeId,
    forwardNodeIds,
    title = "Untitled game",
    autoSave = true,
}: UseGameAutosaveOptions) {
    const [status, setStatus] = useState<SaveStatus>("saved");

    const versionRef = useRef(initialVersion);

    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const inFlightRef = useRef(false);
    const queuedRef = useRef(false);

    const snapshot = useMemo<GameSnapshot>(
        () => ({
            title,
            nodes,
            currentNodeId,
            forwardNodeIds,
        }),
        [title, nodes, currentNodeId, forwardNodeIds]
    );

    const snapshotString = useMemo(
        () => gameId ? JSON.stringify(snapshot) : "",
        [gameId, snapshot]
    );

    const latestSnapshotRef = useRef(snapshot);
    const latestSnapshotStringRef = useRef(snapshotString);

    // The initially fetched snapshot is already saved in MongoDB.
    const lastSavedSnapshotRef = useRef(snapshotString);

    const flushRef = useRef<() => Promise<void>>(async () => {});

    useEffect(() => {
        latestSnapshotRef.current = snapshot;
        latestSnapshotStringRef.current = snapshotString;
    }, [snapshot, snapshotString]);

    const clearTimer = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const scheduleSave = useCallback(
        (delay = AUTOSAVE_DELAY) => {
            clearTimer();

            timerRef.current = setTimeout(() => {
                timerRef.current = null;
                void flushRef.current();
            }, delay);
        },
        [clearTimer]
    );

    const flush = useCallback(async () => {
        if (!gameId) return;
        if (inFlightRef.current) {
            queuedRef.current = true;
            return;
        }

        const serializedSnapshot =
            latestSnapshotStringRef.current;

        if (serializedSnapshot === lastSavedSnapshotRef.current) {
            return;
        }

        const currentSnapshot = latestSnapshotRef.current;

        inFlightRef.current = true;
        queuedRef.current = false;

        setStatus("saving");

        try {
            const response = await axios.patch(
                `/api/games/${gameId}`,
                {
                    ...currentSnapshot,
                    __v: versionRef.current,
                }
            );

            const savedGame = extractGame(response.data);

            if (typeof savedGame.__v !== "number") {
                throw new Error(
                    "The server did not return the updated game version"
                );
            }

            versionRef.current = savedGame.__v;
            lastSavedSnapshotRef.current = serializedSnapshot;

            const hasNewerChanges =
                latestSnapshotStringRef.current !== serializedSnapshot;

            setStatus(hasNewerChanges ? "unsaved" : "saved");
        } catch (error) {
            const isConflict =
                axios.isAxiosError(error) &&
                error.response?.status === 409;

            setStatus(isConflict ? "conflict" : "error");
        } finally {
            inFlightRef.current = false;

            // Only autosave mode automatically saves changes
            // that were made while another request was running.
            if (
                autoSave &&
                (
                    queuedRef.current ||
                    latestSnapshotStringRef.current !==
                        lastSavedSnapshotRef.current
                )
            ) {
                queuedRef.current = false;
                scheduleSave(0);
            } else {
                queuedRef.current = false;
            }
        }
    }, [gameId, autoSave, scheduleSave]);

    useEffect(() => {
        flushRef.current = flush;
    }, [flush]);

    // Detect changes. Only schedule a request in autosave mode.
    useEffect(() => {
    if (snapshotString === lastSavedSnapshotRef.current) {
        return;
    }

    if (!autoSave) {
        // Don't replace "saving" while a manual save is in progress.
        if (!inFlightRef.current) {
            setStatus("unsaved");
        }

        return;
    }

    scheduleSave();

    return clearTimer;
}, [snapshotString, autoSave, scheduleSave, clearTimer]);

    // Automatic page-hide saving is also limited to autosave mode.
    useEffect(() => {
        if (!autoSave) {
            return;
        }

        const flushPending = () => {
            if (document.visibilityState === "hidden") {
                clearTimer();
                void flushRef.current();
            }
        };

        const handlePageHide = () => {
            clearTimer();
            void flushRef.current();
        };

        document.addEventListener("visibilitychange", flushPending);
        window.addEventListener("pagehide", handlePageHide);

        return () => {
            document.removeEventListener("visibilitychange", flushPending);
            window.removeEventListener("pagehide", handlePageHide);
            clearTimer();
        };
    }, [autoSave, clearTimer]);

    // Explicitly save the latest snapshot.
    const saveNow = useCallback(async () => {
        clearTimer();
        await flushRef.current();
    }, [clearTimer]);

    const retrySave = useCallback(() => {
        if (status !== "error") return;
        void saveNow();
    }, [status, saveNow]);

    return {
        status,
        saveNow,
        retrySave,
        canRetry: status === "error",
    };
}
