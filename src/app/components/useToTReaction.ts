"use client";

import { createContext, useContext, useEffect } from "react";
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

export function useToTReaction(grade?: MoveAccuracy) {
  const setMood = useContext(ToTReactionContext);

  useEffect(() => {
    if (!setMood || !grade) return;

    setMood(reactions[grade]);
    return () => setMood("idle");
  }, [grade, setMood]);
}
