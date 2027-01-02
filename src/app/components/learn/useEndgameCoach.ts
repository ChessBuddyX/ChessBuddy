import { useEffect, useMemo, useState } from "react";
import type { Chess, Move } from "chess.js";
import { openingTable, withRepetitions, type EndgameTable, type Outcome } from "@/lib/endgameTablebase";
import { reviewEndgameMove } from "@/lib/endgameFeedback";
import { lookupTable } from "./endgameLookup";

type Response = { fen: string; attempt: number; table: EndgameTable | null };

// A late lookup can populate the cache, but can never label a different board.
function useProbe(fen: string | undefined, attempt: number) {
  const local = useMemo(() => fen ? openingTable(fen) : undefined, [fen]);
  const [response, setResponse] = useState<Response>();
  useEffect(() => {
    if (!fen || local) return;
    let active = true;
    lookupTable(fen).then(table => {
      if (active) setResponse({ fen, attempt, table });
    });
    return () => { active = false; };
  }, [fen, local, attempt]);
  if (!fen || local) return local;
  return response?.fen === fen && response.attempt === attempt ? response.table : undefined;
}

export function useEndgameCoach(game: Chess, history: Move[], enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const playerTurn = history.length % 2 === 0;
  const previousIndex = history.length - (playerTurn ? 2 : 1);
  const played = enabled ? history[previousIndex] : undefined;
  const final: Outcome | undefined = !enabled ? undefined : game.isCheckmate()
    ? playerTurn ? "loss" : "win"
    : game.isDraw() ? "draw" : undefined;
  const fen = enabled && playerTurn && !final ? game.fen() : undefined;
  const current = useProbe(fen, attempt);
  // Always grade from the board before the learner moved. Stockfish may already
  // have replied by the time that request resolves.
  const previous = useProbe(played?.before, attempt);
  const table = useMemo(() => current && fen ? withRepetitions(current, fen, history) : undefined,
    [current, fen, history]);
  const review = useMemo(() => {
    if (!played || !previous) return;
    const prior = withRepetitions(previous, played.before, history.slice(0, previousIndex));
    return reviewEndgameMove(prior, played, playerTurn ? undefined : final);
  }, [played, previous, history, previousIndex, playerTurn, final]);
  const outcome = final ?? (playerTurn ? table?.outcome : review?.after);
  return {
    outcome, review, table, final,
    unavailable: current === null || previous === null,
    retry: () => setAttempt(value => value + 1),
  };
}
