import { useEffect, useState } from "react";
import { opponentDelay } from "@/lib/tactics";

export type Playback = "opening" | "reply" | "moving" | "ready";

// Keep the same board mounted while moving from the previous FEN to the
// puzzle. Give the piece time to arrive before enabling moves or the clock.
export function usePlayback(hasOpening: boolean) {
  const [phase, setPhase] = useState<Playback>("opening");
  const playback = phase === "opening" && !hasOpening ? "ready" : phase;
  useEffect(() => {
    if (playback === "ready") return;
    // 370 ms is the longest transition offered by ChessBoard.
    const delay = playback === "moving" ? 370 : opponentDelay[playback];
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(() => setPhase(playback === "moving" ? "ready" : "moving"), delay);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [playback]);
  return { playback, setPhase };
}
