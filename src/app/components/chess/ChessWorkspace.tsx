
"use client";

import ChessBoard from "@/app/components/chess/ChessBoard";
import MoveHistory from "@/app/components/chess/MoveHistory";
import { useChessGame } from "@/app/hooks/chess/useChessGame";

export default function ChessWorkspace() {
    const {
        fen,
        turn,
        handlePieceDrop,

        nodes,
        currentNodeId,

        goToNode,
        goToFirstMove,
        goToPreviousMove,
        goToNextMove,
        goToLastMove,

        canGoBack,
        canGoForward,

        resetGame,
        promoteVariation,
    } = useChessGame();

    return (
        <section className="w-full">
            {/* Workspace heading */}
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
                    Chess Workspace
                </h1>

                <p className="mt-2 text-sm text-muted">
                    Play chess and review your moves.
                </p>
            </div>

            {/* Chessboard and move history */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">

                {/* Chessboard */}
                <div className="min-w-0 rounded-2xl border border-border bg-surface p-3 sm:p-5">
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="font-semibold text-foreground">
                            Chessboard
                        </h2>

                        <span className="rounded-md bg-background px-3 py-1 text-xs text-muted">
                            {turn === "w" ? "White to move" : "Black to move"}
                        </span>
                    </div>

                    <ChessBoard
                        position={fen}
                        onPieceDrop={handlePieceDrop}
                    />
                </div>

                {/* Move history */}
                <aside className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface">

                    {/* Move history header */}
                    <div className="flex items-center justify-between border-b border-border px-4 py-3">
                        <h2 className="font-semibold text-foreground">
                            Game History
                        </h2>

                        <button
                            type="button"
                            onClick={resetGame}
                            className="cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-background hover:text-foreground"
                        >
                            New Game
                        </button>
                    </div>

                    {/* PGN / variation viewer */}
                    <MoveHistory
                        nodes={nodes}
                        currentNodeId={currentNodeId}
                        goToNode={goToNode}
                        goToFirstMove={goToFirstMove}
                        goToPreviousMove={goToPreviousMove}
                        goToNextMove={goToNextMove}
                        goToLastMove={goToLastMove}
                        canGoBack={canGoBack}
                        canGoForward={canGoForward}
                        openingName="Chessmind Analysis"
                        promoteVariation={promoteVariation}
                    />

                </aside>
            </div>
        </section>
    );
}
