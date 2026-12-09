"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";

interface ImportResponse {
    message: string;
    game: {
        _id: string;
        title: string;
    };
}

const MAX_PGN_SIZE = 1024 * 1024;

export default function PgnImportButton() {
    const router = useRouter();

    const fileInputRef = useRef<HTMLInputElement>(null);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleFileChange(
        event: React.ChangeEvent<HTMLInputElement>
    ) {
        const file = event.target.files?.[0];

        if (!file) return;

        setError("");

        try {
            if (!file.name.toLowerCase().endsWith(".pgn")) {
                throw new Error("Please select a .pgn file.");
            }

            if (file.size === 0) {
                throw new Error("The selected file is empty.");
            }

            if (file.size > MAX_PGN_SIZE) {
                throw new Error("PGN file must be smaller than 1 MB.");
            }

            setLoading(true);

            // Read the PGN file as text.
            const pgn = await file.text();

            // Send PGN text to the backend.
            const response = await axios.post<ImportResponse>(
                "/api/games/import",
                { pgn }
            );

            const gameId = response.data.game?._id;

            if (!gameId) {
                throw new Error(
                    "The server did not return the imported game."
                );
            }

            // Open the imported game.
            router.push(`/games/${gameId}`);
        } catch (err) {
            if (axios.isAxiosError(err)) {
                setError(
                    err.response?.data?.message ||
                        "Unable to import PGN."
                );
            } else {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Something went wrong."
                );
            }
        } finally {
            setLoading(false);

            // Allow selecting the same file again.
            event.target.value = "";
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <input
                ref={fileInputRef}
                type="file"
                accept=".pgn"
                className="hidden"
                onChange={handleFileChange}
            />

            <button
                type="button"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {loading ? "Importing..." : "Import PGN"}
            </button>

            {error && (
                <p className="text-sm text-red-500">
                    {error}
                </p>
            )}
        </div>
    );
}