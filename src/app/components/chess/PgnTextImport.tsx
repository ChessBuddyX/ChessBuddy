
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
                data.game ?? data.data?.game ?? data.data ?? data;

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
        <div className="shrink-0 border-b border-[#393834] px-3 py-2">
            <div className="flex items-center gap-2">
                

                <textarea
                    id="pgn-input"
                    value={pgn}
                    onChange={(event) => setPgn(event.target.value)}
                    placeholder="Paste PGN here..."
                    rows={1}
                    disabled={loading}
                    className="min-h-9 flex-1 resize-y rounded-md border border-border bg-background px-2 py-2 text-xs leading-relaxed text-foreground outline-none placeholder:text-muted focus:border-primary disabled:opacity-60"
                />

                <button
                    type="button"
                    onClick={handleImport}
                    disabled={loading || !pgn.trim()}
                    className="shrink-0 cursor-pointer rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? "Importing..." : "Import"}
                </button>
            </div>

            {error && (
                <p className="mt-1 text-xs text-red-400">
                    {error}
                </p>
            )}
        </div>
    );
}
