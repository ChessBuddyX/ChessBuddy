
"use client";

import { memo, useRef, useState } from "react";
import { useAppRouter } from "@/app/useAppRouter";
import { api } from "@/app/apiClient";
import { FileText } from "lucide-react";
import { Allowance, refreshAccess, useAccess } from "@/app/AccessSession";
import GameImportDialog from "./GameImportDialog";

function PgnTextImport() {
    const remaining = useAccess()?.remaining?.imports;
    const dialog = useRef<HTMLDialogElement>(null);
    const router = useAppRouter();

    const [pgn, setPgn] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleImport() {
        if (loading) return;
        const trimmedPgn = pgn.trim();

        if (!trimmedPgn) {
            setError("Paste a PGN game first.");
            return;
        }

        try {
            setLoading(true);
            setError(null);

            const response = await api.post(
                "/api/games/import",
                { pgn: trimmedPgn }
            );

            void refreshAccess();
            const data = response.data;
            const importedGame =
                data.game ?? data.data?.game ?? data.data ?? data;

            const gameId = importedGame?._id ?? importedGame?.id;

            if (!gameId) {
                throw new Error(
                    "PGN was imported, but no game ID was returned."
                );
            }

            dialog.current?.close();
            router.push(`/games/${gameId}`);
        } catch (err) {
            if (api.isAxiosError(err)) {
                if (err.response?.status === 429) void refreshAccess();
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
        <GameImportDialog dialog={dialog} title="Import PGN" icon={FileText} busy={loading}
            onClose={() => { setPgn(""); setError(null); }}>
            <div className="space-y-3 overflow-y-auto px-4 pb-5 sm:px-6">
                <Allowance feature="imports" />
                <label htmlFor="pgn-input" className="text-xs font-semibold text-muted">Paste a single game in PGN format</label>
                <textarea id="pgn-input" spellCheck={false}
                    value={pgn} onChange={(event) => setPgn(event.target.value)}
                    placeholder="Paste PGN here…" rows={8} disabled={loading}
                    className="mt-2 w-full resize-y rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground outline-none placeholder:text-muted focus:border-primary disabled:opacity-60" />
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <div className="flex justify-end">
                    <button type="button" onClick={() => void handleImport()}
                        disabled={loading || !pgn.trim() || remaining === 0}
                        className="min-h-10 cursor-pointer rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                        {loading ? "Importing…" : "Import PGN"}
                    </button>
                </div>
            </div>
        </GameImportDialog>
    );
}

export default memo(PgnTextImport);
