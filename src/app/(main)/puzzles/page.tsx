"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { LoaderCircle, Puzzle, RefreshCw } from "lucide-react";
import { Chess } from "chess.js";

import ChessBoard from "@/app/components/chess/ChessBoard";

interface PuzzleData {
  id: string;
  fen: string;
  rating: number;
  themes: string[];
  plays: number;
  solution: string[];
  initialPly: number;
}

export default function PuzzlesPage() {
  const [puzzle, setPuzzle] = useState<PuzzleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const chessRef = useRef<Chess | null>(null);
  const solutionIndexRef = useRef(0);
  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [position, setPosition] = useState("");
  const [status, setStatus] = useState("Find the best move.");

  const fetchPuzzle = useCallback(async () => {
    try {
      if (replyTimerRef.current) {
        clearTimeout(replyTimerRef.current);
        replyTimerRef.current = null;
      }

      setLoading(true);
      setError(null);
      setPuzzle(null);

      const { data } = await axios.get<PuzzleData>("/api/puzzles/daily");

      const chess = new Chess(data.fen);

      chessRef.current = chess;
      solutionIndexRef.current = 0;

      setPuzzle(data);
      setPosition(chess.fen());
      setStatus("Find the best move.");
    } catch {
      setError("Couldn't load today's puzzle. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPuzzle();

    return () => {
      if (replyTimerRef.current) {
        clearTimeout(replyTimerRef.current);
      }
    };
  }, [fetchPuzzle]);

  const handlePieceDrop = useCallback(
    (from: string, to: string): boolean => {
      if (!puzzle || !chessRef.current) return false;

      const expectedMove = puzzle.solution[solutionIndexRef.current];

      if (!expectedMove) return false;

      // Validate the player's move using UCI notation.
      if (from + to !== expectedMove.slice(0, 4)) {
        setStatus("Incorrect move. Try again.");
        return false;
      }

      const chess = chessRef.current;

      try {
        // Execute the player's move.
        chess.move({
          from,
          to,
          ...(expectedMove[4] ? { promotion: expectedMove[4] } : {}),
        });
      } catch {
        setStatus("Invalid move. Try again.");
        return false;
      }

      setPosition(chess.fen());

      // Advance to the opponent's response.
      solutionIndexRef.current++;

      if (solutionIndexRef.current >= puzzle.solution.length) {
        setStatus("Puzzle solved!");
        return true;
      }

      setStatus("Correct! Opponent is responding...");

      const opponentMove = puzzle.solution[solutionIndexRef.current];

      // Prevent another move while the opponent is responding.
      replyTimerRef.current = setTimeout(() => {
        try {
          chess.move({
            from: opponentMove.slice(0, 2),
            to: opponentMove.slice(2, 4),
            ...(opponentMove[4] ? { promotion: opponentMove[4] } : {}),
          });

          setPosition(chess.fen());

          solutionIndexRef.current++;

          if (solutionIndexRef.current >= puzzle.solution.length) {
            setStatus("Puzzle solved!");
          } else {
            setStatus("Find the next move.");
          }
        } catch {
          setStatus("Something went wrong with this puzzle.");
        } finally {
          replyTimerRef.current = null;
        }
      }, 600);

      return true;
    },
    [puzzle],
  );

  const orientation =
    puzzle?.fen.split(" ")[1] === "w" ? "white" : "black";

  return (
    <div className="min-h-full p-6 text-foreground">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-2 text-gold">
            <Puzzle size={20} />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              ChessBuddy Training
            </span>
          </div>

          <h1 className="text-3xl font-bold">Daily Puzzle</h1>

          <p className="mt-2 text-sm text-muted">
            Sharpen your tactical vision with a new challenge.
          </p>
        </div>

        {loading ? (
          <div className="flex min-h-96 items-center justify-center">
            <LoaderCircle className="animate-spin text-gold" size={32} />
          </div>
        ) : error ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center">
            <p className="text-red-400">{error}</p>

            <button
              onClick={fetchPuzzle}
              className="mt-4 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-black"
            >
              Try again
            </button>
          </div>
        ) : puzzle ? (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,650px)_minmax(250px,1fr)]">
            {/* Chessboard */}
            <div className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted">Your turn</p>

                  <p className="mt-1 font-semibold">
                    {orientation === "white" ? "White" : "Black"} to move
                  </p>
                </div>

                <span className="rounded-full border border-gold/20 bg-gold/10 px-3 py-1 text-xs text-gold">
                  Daily Challenge
                </span>
              </div>

              <ChessBoard
                position={position}
                boardOrientation={orientation}
                isDraggable={true}
                onPieceDrop={handlePieceDrop}
              />

              {/* Puzzle Status */}
              <div className="mt-5 rounded-xl border border-border bg-surface-elevated p-4">
                <p
                  className={`text-sm font-medium ${
                    status === "Puzzle solved!"
                      ? "text-green-400"
                      : status.startsWith("Incorrect")
                        ? "text-red-400"
                        : "text-foreground"
                  }`}
                >
                  {status}
                </p>
              </div>
            </div>

            {/* Puzzle Information */}
            <div className="space-y-5">
              <div className="rounded-2xl border border-border bg-surface p-5">
                <p className="text-sm text-muted">Puzzle Rating</p>

                <p className="mt-2 text-4xl font-bold text-gold">
                  {puzzle.rating}
                </p>

                <p className="mt-1 text-xs text-muted">Difficulty rating</p>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5">
                <h2 className="mb-4 font-semibold">Themes</h2>

                <div className="flex flex-wrap gap-2">
                  {puzzle.themes.map((theme) => (
                    <span
                      key={theme}
                      className="rounded-full border border-purple/20 bg-purple/10 px-3 py-1.5 text-xs text-purple"
                    >
                      {theme.replace(/([A-Z])/g, " $1")}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5">
                <h2 className="font-semibold">Puzzle Statistics</h2>

                <p className="mt-3 text-sm text-muted">
                  Solved attempts:{" "}
                  <span className="font-medium text-foreground">
                    {puzzle.plays.toLocaleString()}
                  </span>
                </p>

                <p className="mt-2 text-xs text-muted">
                  Puzzle ID: {puzzle.id}
                </p>
              </div>

              <button
                onClick={fetchPuzzle}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm font-medium transition hover:bg-surface"
              >
                <RefreshCw size={16} />
                Reload Daily Puzzle
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}