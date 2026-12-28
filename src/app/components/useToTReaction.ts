"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { Chess } from "chess.js";
import type { MoveAccuracy } from "./chess/ChessBoard";
import type { MascotMood } from "./ToTMascot";

const reactions: Record<MoveAccuracy, MascotMood> = {
  Brilliant: "brilliant",
  Great: "great",
  Best: "good",
  Good: "good",
  Book: "idle",
  Inaccuracy: "thinking",
  Mistake: "alert",
  Blunder: "alert",
  Wrong: "alert",
};

export const ToTReactionContext = createContext<((mood: MascotMood) => void) | null>(null);

export function boardReaction(grade?: MoveAccuracy, position?: string, solved = false): MascotMood | undefined {
  if (position) {
    try {
      if (new Chess(position).isCheckmate()) return "checkmate";
    } catch {
      // A board can be between positions while a game loads.
    }
  }
  return solved ? "celebration" : grade ? reactions[grade] : undefined;
}

export function useToTReaction(grade?: MoveAccuracy, position?: string, solved = false) {
  const setMood = useContext(ToTReactionContext);
  const mood = useMemo(() => boardReaction(grade, position, solved), [grade, position, solved]);

  useEffect(() => {
    if (!setMood || !mood) return;

    setMood(mood);
    return () => setMood("idle");
  }, [mood, setMood]);
}
