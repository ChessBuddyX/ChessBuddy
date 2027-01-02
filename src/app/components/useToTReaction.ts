"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { Chess } from "chess.js";
import { woodpeckerPraise } from "../buddyChat";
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

export type BuddyReaction = { mood: MascotMood; praise?: number };
export const ToTReactionContext = createContext<((reaction: BuddyReaction) => void) | null>(null);

export function boardReaction(grade?: MoveAccuracy, position?: string, solved: boolean | "woodpecker" = false): MascotMood | undefined {
  if (position) {
    try {
      if (new Chess(position).isCheckmate()) return "checkmate";
    } catch {
      // A board can be between positions while a game loads.
    }
  }
  if (solved === "woodpecker") return "great";
  return solved ? "celebration" : grade ? reactions[grade] : undefined;
}

export function useToTReaction(grade?: MoveAccuracy, position?: string, solved: boolean | "woodpecker" = false) {
  const setReaction = useContext(ToTReactionContext);
  const mood = useMemo(() => boardReaction(grade, position, solved), [grade, position, solved]);

  useEffect(() => {
    if (!setReaction || !mood) return;
    // Pick once per finish, even if saving the result opens a record dialog.
    const praise = solved === "woodpecker" && mood === "great"
      ? Math.floor(Math.random() * woodpeckerPraise.ToT.length) : undefined;
    setReaction({ mood, praise });
    return () => setReaction({ mood: "idle" });
  }, [mood, setReaction, solved]);
}
