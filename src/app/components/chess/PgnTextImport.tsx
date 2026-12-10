
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";

export default function PgnTextImport() {
    const router = useRouter();

    const [pgn, setPgn] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleImport() {
        const trimmedPgn = pgn.trim();

        if (!trimmedPgn) {
            setError("Paste a PGN game first.");
            return;
        }

        try {
            setLoading(true);
            setError(null);

            const response = await axios.post(
                "/api/games/import",
                { pgn: trimmedPgn }
            );

            const data = response.data;

            const importedGame =
                data.game ??
                data.data?.game ??
                data.data ??
                data;

            const gameId = importedGame?._id ?? importedGame?.id;

            if (!gameId) {
                throw new Error(
                    "PGN was imported, but no game ID was returned."
                );
            }

            router.push(`/games/${gameId}`);
        } catch (err) {
            if (axios.isAxiosError(err)) {
                setError(
                    err.response?.data?.message ??
                    "Unable to import this PGN."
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
        }
    }

    return (
        <div className="shrink-0 border-b border-[#393834] p-3">
            <label
                htmlFor="pgn-input"
                className="mb-2 block text-sm font-semibold text-[#e5e5e5]"
            >
                Import PGN
            </label>

            <textarea
                id="pgn-input"
                value={pgn}
                onChange={(event) => setPgn(event.target.value)}
                placeholder={`Paste your PGN here...\n\nExample:\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6`}
                rows={5}
                disabled={loading}
                className="w-full resize-y rounded-lg border border-[#45443f] bg-[#1e1e1c] p-3 text-xs leading-relaxed text-[#e5e5e5] outline-none placeholder:text-[#77766f] focus:border-primary disabled:opacity-60"
            />

            {error && (
                <p className="mt-2 text-xs text-red-400">
                    {error}
                </p>
            )}

            <button
                type="button"
                onClick={handleImport}
                disabled={loading || !pgn.trim()}
                className="mt-2 w-full cursor-pointer rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {loading ? "Importing PGN..." : "Import Game"}
            </button>
        </div>
    );
}
