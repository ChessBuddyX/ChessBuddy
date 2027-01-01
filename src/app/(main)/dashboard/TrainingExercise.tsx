"use client";

import { apiFetch } from "@/app/clientRequests";
import { invalidateDashboard } from "@/app/accountRequests";
import { useRef, useState } from "react";
import { Chess } from "chess.js";
import Link from "next/link";
import ChessBoard from "@/app/components/chess/ChessBoard";
import { CardDialog } from "@/app/components/puzzles/VillageCard";
import type { DashboardData } from "@/app/api/dashboard/route";

export default function TrainingExercise({ drill, close, refresh, onSolved }: {
  drill: DashboardData["training"][number]; close: () => void; refresh: () => void;
  onSolved: (exercise: DashboardData["training"][number]) => void;
}) {
  const [position, setPosition] = useState(drill.fen);
  const [message, setMessage] = useState("");
  const [solved, setSolved] = useState(false);
  const busy = useRef(false);
  const white = drill.fen.split(" ")[1] === "w";

  async function check(move: string, after: string) {
    busy.current = true;
    setMessage("Checking move…");
    try {
      const response = await apiFetch("/api/dashboard", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day: drill.day, slot: drill.slot, move }), keepalive: true,
      });
      if (response.status === 409) { refresh(); close(); return; }
      if (!response.ok) throw new Error();
      if (!(await response.json()).solved) {
        setMessage("Look for a stronger move. Try again.");
        return;
      }
      setPosition(after);
      setSolved(true);
      setMessage("Correct! Exercise complete.");
      invalidateDashboard();
      onSolved(drill);
    } catch {
      setMessage("Couldn’t verify your move. Please try again.");
    } finally {
      busy.current = false;
    }
  }

  return (
    <CardDialog title={drill.name} onDismiss={close}>
      <p className="my-3 text-sm">Find the best move for {white ? "White" : "Black"}.</p>
      <ChessBoard position={position} captureHistory={false} boardOrientation={white ? "white" : "black"}
        isDraggable={!solved} solved={solved} onPieceDrop={(from, to, promotion) => {
          if (busy.current || solved) return false;
          try {
            const board = new Chess(drill.fen);
            const move = board.move({ from, to, promotion: promotion ?? "q" });
            void check(move.lan, board.fen());
            return true;
          } catch { return false; }
        }} />
      <p role="status" className="mt-3 min-h-6 text-sm text-gold">{message}</p>
      <div className="mt-2 flex items-center justify-center gap-4 text-sm">
        {drill.href.startsWith("/games/") && <Link className="text-purple" href={drill.href}>View game</Link>}
        <button type="button" className="rounded-lg bg-primary px-4 py-2 text-primary-foreground" onClick={close}>
          {solved ? "Done" : "Back to training"}
        </button>
      </div>
    </CardDialog>
  );
}
