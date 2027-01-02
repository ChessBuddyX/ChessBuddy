import { Chess } from "chess.js";
import type { GameReview, TacticalMotif, TacticalPlayEvent } from "@/types/game-review";
import { MOTIF_LABELS } from "@/types/game-review";
import type { Focus, GamePosition, ReviewHistory, Signal, TrainingProfile } from "@/lib/learnTraining";
import { replayLine, savedMotifs } from "../game-review/analysis/tactical-play/motifs";

type Opportunity = Pick<TacticalPlayEvent, "fen" | "ply" | "bestMoveUci" | "playedMoveUci">;
type Example = Opportunity & { gameId: string; loss: number; motifs?: TacticalMotif[] };

function position(example: Example): GamePosition | undefined {
  const { gameId, ply, fen, bestMoveUci, playedMoveUci } = example;
  if (bestMoveUci === playedMoveUci) return;
  const [best] = replayLine(fen, [bestMoveUci]);
  const [played] = replayLine(fen, [playedMoveUci]);
  if (!best || !played || new Chess(best.before).isGameOver()) return;
  return {
    id: "game-" + gameId + "-" + ply,
    sourceGameId: gameId, moveNumber: Number(best.before.split(" ")[5]),
    ...(example.motifs?.length && { motifs: example.motifs }),
    fen: best.before, move: bestMoveUci,
    prompt: "Find the move your game review recommended.",
    hint: "Start with the piece on " + best.from + ".",
    explanation: "You played " + played.san + " in the game. The review preferred " + best.san + ".",
  };
}

function bucket() {
  return {
    games: new Set<string>(), missedGames: new Set<string>(), criticalGames: new Set<string>(), samples: [] as number[],
    total: 0, missed: 0, critical: 0, examples: [] as Example[], motifs: new Map<TacticalMotif, number>(),
  };
}

// Reviews arrive newest first. Only the assigned player's decisions count.
function collect(reviews: GameReview[]) {
  const groups = new Map<Focus, ReturnType<typeof bucket>>();
  const patterns = new Map<TacticalMotif, { missed: number; opportunities: number }>();
  function group(focus: Focus) {
    if (!groups.has(focus)) groups.set(focus, bucket());
    return groups.get(focus)!;
  }
  const games = new Set<string>();
  for (const review of reviews) {
    const side = review.playerColor;
    const gameId = String(review.gameId);
    if (review.status !== "completed" || !side || side === "study" || !review[side] || games.has(gameId)) continue;
    const player = review[side];
    games.add(gameId);
    const { development, pieceActivity, spaceControl, tacticalPlay } = player.analysis ?? {};
    function skill(focus: Focus, count: number, score: number) {
      if (!count || !Number.isFinite(score)) return;
      const stats = group(focus);
      stats.games.add(gameId);
      stats.samples.push(score);
    }
    if (development?.sampledPositions) {
      skill("development", development.sampledPositions, development.score);
      skill("safety", development.sampledPositions, development.kingSafety);
    }
    if (pieceActivity) skill("activity", pieceActivity.sampledPositions, pieceActivity.score);
    if (spaceControl) skill("space", spaceControl.sampledPositions, spaceControl.score);
    const end = player.phases?.endgame;
    if (end?.moveCount) skill("endgame", end.moveCount, end.accuracy);

    const seen = new Set<string>();
    for (const event of tacticalPlay?.events ?? []) {
      if (event.color !== side[0] || seen.has(event.nodeId)) continue;
      seen.add(event.nodeId);
      const stats = group(event.type);
      stats.total++;
      stats.games.add(gameId);
      // Count a motif once per decision, including chances the player converted.
      const motifs = new Set(savedMotifs(event).filter(m => m.line === "best").map(m => m.kind));
      for (const kind of motifs) {
        const tally = patterns.get(kind) ?? { missed: 0, opportunities: 0 };
        tally.opportunities++;
        if (event.missedOpportunity) tally.missed++;
        patterns.set(kind, tally);
      }
      if (!event.missedOpportunity) continue;
      stats.missed++;
      stats.missedGames.add(gameId);
      for (const kind of motifs) stats.motifs.set(kind, (stats.motifs.get(kind) ?? 0) + 1);
      if (event.fen?.split(" ")[1] === side[0]) stats.examples.push({
        gameId, fen: event.fen, ply: event.ply, playedMoveUci: event.playedMoveUci,
        bestMoveUci: event.bestMoveUci, loss: event.evaluationLoss, motifs: [...motifs],
      });
    }
    // Critical mistakes may have no tactical tags, particularly in quiet endings.
    for (const moment of review.criticalMoments ?? []) {
      if (moment.sideToMove !== side || moment.fen?.split(" ")[1] !== side[0] || seen.has(moment.nodeId)) continue;
      const move = review.moves?.[moment.ply - 1];
      if (!move || move.nodeId !== moment.nodeId || !["mistake", "blunder"].includes(move.classification)) continue;
      const stats = group(move.phase === "endgame" && end?.moveCount ? "endgame" : "accuracy");
      seen.add(moment.nodeId);
      stats.critical++;
      stats.criticalGames.add(gameId);
      stats.games.add(gameId);
      stats.missedGames.add(gameId);
      stats.examples.push({
        gameId, fen: moment.fen, ply: moment.ply, bestMoveUci: move.bestMoveUci,
        playedMoveUci: moment.moveUci, loss: move.expectedPointsLoss,
      });
    }
  }

  return { groups, games, patterns };
}

// Use the same eligibility rules for a historical rebuild and a one-game correction.
// Store counts and sums so a replacement can subtract the old result exactly.
export function adjustHistory(history: ReviewHistory, review: GameReview, direction: 1 | -1 = 1) {
  const { groups, games, patterns } = collect([review]);
  const evidence = new Map<Focus | TacticalMotif, { missed: number; opportunities: number; score?: number }>(patterns);
  history.reviewed += direction * games.size;
  for (const [focus, stats] of groups) {
    const entry = history.byFocus[focus] ??= {
      games: 0, opportunities: 0, missed: 0, criticalMistakes: 0, scoreSum: 0, samples: 0,
    };
    entry.games += direction * stats.games.size;
    entry.opportunities += direction * stats.total;
    entry.missed += direction * stats.missed;
    entry.criticalMistakes += direction * stats.critical;
    entry.scoreSum += direction * stats.samples.reduce((sum, score) => sum + score, 0);
    entry.samples += direction * stats.samples.length;
    if (!entry.games) delete history.byFocus[focus];
    if (stats.total || stats.samples.length) {
      evidence.set(focus, { missed: stats.missed, opportunities: stats.total, score: stats.samples[0] });
    }
  }
  return evidence;
}

export function learnProfile(reviews: GameReview[]): TrainingProfile {
  const { groups, games } = collect(reviews);
  const recent: ReviewHistory = { reviewed: games.size, byFocus: {} };
  const ranked: { priority: number; signal: Signal }[] = [];
  for (const [focus, stats] of groups) {
    const { samples, total, missed, examples } = stats;
    const count = stats.games.size;
    const scoreSum = samples.reduce((sum, score) => sum + score, 0);
    recent.byFocus[focus] = {
      games: count, opportunities: total, missed, criticalMistakes: stats.critical,
      scoreSum, samples: samples.length, missedGames: stats.missedGames.size, criticalGames: stats.criticalGames.size,
    };
    let evidence: string;
    let priority: number;
    if (samples.length) {
      const average = scoreSum / samples.length;
      if (average >= 80 && !examples.length) continue;
      evidence = Math.round(average) + "/100 average " + (focus === "endgame" ? "accuracy" : "score");
      priority = (100 - average) / 100 * Math.min(1, count / 3);
    } else {
      if (!missed && !examples.length) continue;
      evidence = missed ? missed + " of " + total + " chances missed"
        : examples.length + (examples.length === 1 ? " critical mistake" : " critical mistakes");
      // Smooth small samples. Repeated misses in different games outweigh an isolated slip.
      priority = (missed + 1) / (total + 2) * Math.min(1, stats.missedGames.size / 3);
    }
    const motif = [...stats.motifs].sort((a, b) => b[1] - a[1])[0];
    const common = motif && motif[1] >= 2 ? motif[0] : undefined;
    if (common) evidence += " · " + MOTIF_LABELS[common] + " × " + motif[1];
    const picks: GamePosition[] = [];
    const positions = new Set<string>();
    for (const example of examples.sort((a, b) =>
      (common ? Number(!!b.motifs?.includes(common)) - Number(!!a.motifs?.includes(common)) : 0) || b.loss - a.loss)) {
      const key = example.fen.split(" ", 4).join(" ");
      if (positions.has(key)) continue;
      const pick = position(example);
      if (!pick) continue;
      positions.add(key);
      picks.push(pick);
      if (picks.length === 3) break;
    }
    ranked.push({ priority: priority + (picks.length ? .2 : 0), signal: { focus, evidence, games: count, motif: common, examples: picks } });
  }
  return { reviewed: games.size, recent, signals: ranked.sort((a, b) => b.priority - a.priority).map(row => row.signal) };
}
