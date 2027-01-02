import { Types } from "mongoose";
import { Chess } from "chess.js";
import Game from "@/backend/models/Game";
import GameReview from "@/backend/models/GameReview";
import LearnProgress from "@/backend/models/LearnProgress";
import Profile, { RoundReceipt, type SkillProfile } from "@/backend/models/UserSkillProfile";
import { historyLimit, practiceHistory, solveTime, type Focus, type PracticeData, type ReviewHistory, type TrainingData, type TrainingRound } from "@/lib/learnTraining";
import type { GameReview as Review } from "@/types/game-review";
import { ANALYSIS_VERSION } from "../game-review/config";
import { adjustHistory, learnProfile } from "./learnProfile";
import { addGame, gameComparisons, removeGame, trainingStarts, type GameDate, type GameEvidence } from "./gameVerification";
import { mastery } from "@/lib/trainingProgress";

const recommendationWindow = 30;
const fields = Object.fromEntries([
  "gameId", "status", "playerColor",
  ...["nodeId", "phase", "bestMoveUci", "classification", "expectedPointsLoss"].map(key => "moves." + key),
  ...["nodeId", "ply", "sideToMove", "fen", "moveUci"].map(key => "criticalMoments." + key),
  ...["white", "black"].flatMap(side => [
    "phases.endgame.accuracy", "phases.endgame.moveCount", "analysis.development.kingSafety",
    ...["development", "pieceActivity", "spaceControl"].flatMap(skill => [
      "analysis." + skill + ".score", "analysis." + skill + ".sampledPositions",
    ]),
    ...["color", "type", "nodeId", "fen", "ply", "playedMoveUci", "bestMoveUci", "missedOpportunity",
      "evaluationLoss", "motifs.line", "motifs.kind", "bestLineUci", "playedLineUci"].map(key => "analysis.tacticalPlay.events." + key),
  ].map(field => side + "." + field)),
].map(key => [key, 1]));

// This is the only migration read of the old exercise progress document.
// A simultaneous tab can win the insert without replacing any subsequent rounds.
async function loadProfile(userId: string): Promise<SkillProfile> {
  const existing = await Profile.findById(userId).lean();
  if (existing) {
    if (existing.ratings || !existing.rounds.length) return existing;
    // A 6.5A profile may already have older receipts without exercise IDs.
    // Replay only the detailed rounds, and never overwrite a concurrent save.
    const { rateRounds } = await import("@/lib/skillRatings");
    const updated = await Profile.findOneAndUpdate({
      _id: userId, "practice.rounds": existing.practice.rounds, ratings: { $exists: false },
    }, { $set: { ratings: rateRounds(existing.rounds) } }, { returnDocument: "after" }).lean();
    return updated ?? loadProfile(userId);
  }
  const legacy = await LearnProgress.findById(userId).select("rounds").lean();
  const rounds = [...new Map(legacy?.rounds?.map(r => [r.id, r])).values()].slice(-historyLimit);
  const ratings = rounds.length ? (await import("@/lib/skillRatings")).rateRounds(rounds) : {};
  return Profile.findByIdAndUpdate(userId, {
    $setOnInsert: { rounds, ratings, practice: practiceHistory(rounds), reviewRevision: 0 },
  }, { upsert: true, returnDocument: "after" }).lean().orFail();
}

// Match ownership before limiting so deleted games never displace eligible examples.
// On migration, stream older reviews in batches and retain only the latest 30 for ranking.
function ownedReviews(player: string, singleGame?: string) {
  const userId = new Types.ObjectId(player);
  return GameReview.aggregate<Review & { owned: GameDate[] }>([
    { $match: { userId, status: "completed", analysisVersion: ANALYSIS_VERSION,
      playerColor: { $in: ["white", "black"] },
      ...(singleGame && { gameId: new Types.ObjectId(singleGame) }) } },
    { $sort: { reviewedAt: -1, _id: -1 } },
    { $project: fields },
    { $lookup: { from: Game.collection.name, localField: "gameId", foreignField: "_id",
      pipeline: [{ $match: { userId } }, { $project: { playedAt: 1, source: 1, "metadata.date": 1 } }], as: "owned" } },
    { $match: { "owned.0": { $exists: true } } },
  ]);
}

async function firstPractice(profile: SkillProfile) {
  if (profile.trainingStarts) return profile.trainingStarts;
  const starts = await trainingStarts(profile.rounds, undefined, profile.ratings, profile.recommendations);
  // Pre-6.5E receipts preserve the primary skill, but no puzzle or secondary skill IDs.
  if (profile.practice.rounds > profile.rounds.length) {
    const archived = await RoundReceipt.aggregate<{ _id: Focus; first: Date }>([
      { $match: { userId: profile._id, finishedAt: { $type: "date" } } },
      { $group: { _id: "$focus", first: { $min: "$finishedAt" } } },
    ]);
    for (const { _id: focus, first } of archived) {
      const at = first.getTime();
      if (!starts[focus] || starts[focus].at > at) starts[focus] = { focus, at };
    }
  }
  return starts;
}

// Resolve only the preceding nodes of the few examples selected for practice.
// Cache the result alongside the recommendation, including a confirmed lack
// of history for a first move or a game imported from a standalone position.
async function gameRecommendations(userId: string, recent: Review[]) {
  const recommendations = learnProfile(recent);
  const reviews = new Map(recent.map(review => [String(review.gameId), review]));
  const requests = recommendations.signals.flatMap(signal => signal.examples.flatMap(example => {
    example.initialFen = null;
    const ply = Number(example.id.split("-").at(-1));
    const node = reviews.get(example.sourceGameId)?.moves?.[ply - 2]?.nodeId;
    return node && /^[\w-]+$/.test(node) ? [{ example, node }] : [];
  }));
  if (!requests.length) return recommendations;
  const fields = Object.fromEntries(requests.map(({ node }) => ["nodes." + node + ".move", 1]));
  const games = await Game.find({ userId, _id: { $in: requests.map(r => r.example.sourceGameId) } }, fields).lean();
  const sources = new Map(games.map(game => [String(game._id), game.nodes]));
  for (const { example, node } of requests) {
    const prior = sources.get(example.sourceGameId)?.[node]?.move;
    if (!prior?.before || !prior.lan) continue;
    try {
      const move = new Chess(prior.before).move(prior.lan);
      if (move.after !== example.fen) continue;
      example.initialFen = move.before;
      example.lastMove = { from: move.from, to: move.to };
    } catch {
      // A stale or incomplete move must not prevent the player from training.
    }
  }
  return recommendations;
}

async function snapshot(userId: string, profile: SkillProfile) {
  const cached = profile.analysisVersion === ANALYSIS_VERSION && profile.games && profile.gameEvidence;
  const games: ReviewHistory = { reviewed: 0, byFocus: {} };
  const gameEvidence: GameEvidence = {};
  const starts = await firstPractice(profile);
  const recent: Review[] = [];
  const query = ownedReviews(userId);
  if (cached) query.limit(recommendationWindow);
  for await (const review of query.cursor({ batchSize: recommendationWindow })) {
    if (!cached) {
      const results = adjustHistory(games, review);
      addGame(gameEvidence, starts, String(review.gameId), review.owned?.[0], results);
    }
    if (recent.length < recommendationWindow) recent.push(review);
  }
  return { ...(!cached && { games, gameEvidence }), trainingStarts: starts,
    recommendations: await gameRecommendations(userId, recent), analysisVersion: ANALYSIS_VERSION };
}

export async function trainingData(userId: string): Promise<TrainingData> {
  let profile = await loadProfile(userId);
  while (profile.analysisVersion !== ANALYSIS_VERSION || !profile.games || !profile.recommendations?.recent ||
    profile.recommendations.signals.some(signal => signal.examples.some(e => e.initialFen === undefined)) ||
    !profile.gameEvidence || !profile.trainingStarts) {
    const update = await snapshot(userId, profile);
    // Neither a concurrent review nor a newly trained pattern may be overwritten.
    const saved = await Profile.findOneAndUpdate({ _id: userId, reviewRevision: profile.reviewRevision,
      "practice.rounds": profile.practice.rounds },
      { $set: update, $inc: { reviewRevision: 1 } }, { returnDocument: "after" }).lean();
    profile = saved ?? await loadProfile(userId);
  }
  return { ...profile.recommendations, games: profile.games, ...await practiceData(profile) };
}

async function practiceData(profile: SkillProfile): Promise<PracticeData> {
  const { playerReviews } = await import("./learnRevisions");
  return { practice: profile.practice, rounds: profile.rounds,
    mastered: mastery(profile.ratings, profile.mastered),
    verification: profile.analysisVersion === ANALYSIS_VERSION && profile.gameEvidence && profile.trainingStarts
      ? gameComparisons(profile.gameEvidence, profile.trainingStarts) : [],
    ratings: profile.ratings ?? {}, revisions: await playerReviews(profile) };
}

const invalidate = {
  $unset: { analysisVersion: 1, recommendations: 1 },
  $inc: { reviewRevision: 1 },
};

// Invalidate before touching the source. If a write is interrupted, the next read
// can always rebuild from the reviews. Unrelated practice changes have a separate counter.
async function prepareChange(userId: string, gameId: string) {
  const prior = await Profile.findByIdAndUpdate(userId, invalidate, { returnDocument: "before" })
    .select("analysisVersion reviewRevision games gameEvidence trainingStarts practice.rounds").lean();
  if (prior?.analysisVersion !== ANALYSIS_VERSION || !prior.games || !prior.gameEvidence || !prior.trainingStarts) return;
  const [before] = await ownedReviews(userId, gameId);
  if (before && !removeGame(prior.gameEvidence, prior.trainingStarts, String(before.gameId))) return;
  if (before) adjustHistory(prior.games, before, -1);
  return { history: prior.games, revision: prior.reviewRevision + 1, evidence: prior.gameEvidence,
    starts: prior.trainingStarts, rounds: prior.practice.rounds };
}

export async function changeReview<T>(userId: string, gameId: string, write: () => Promise<T>): Promise<T> {
  const change = await prepareChange(userId, gameId).catch(error => {
    console.error("Unable to prepare skill history update", error);
  });
  let committed = false;
  try {
    const result = await write();
    if (change) {
      try {
        const [after] = await ownedReviews(userId, gameId);
        if (after) addGame(change.evidence, change.starts, String(after.gameId), after.owned[0], adjustHistory(change.history, after));
        const updated = await Profile.updateOne({ _id: userId, reviewRevision: change.revision, "practice.rounds": change.rounds }, {
          $set: { games: change.history, gameEvidence: change.evidence, analysisVersion: ANALYSIS_VERSION },
          $inc: { reviewRevision: 1 },
        });
        committed = updated.matchedCount === 1;
      } catch (error) {
        // Don't report a failed save or interrupt game deletion after the source write succeeded.
        console.error("Unable to update skill history, invalidating the snapshot", error);
      }
    }
    return result;
  } finally {
    // An overlapping import, edit or cache refresh makes a local delta ambiguous.
    // Invalidate the competing snapshot instead of applying either change twice.
    if (!committed) await Profile.updateOne({ _id: userId }, invalidate)
      .catch(error => console.error("Unable to invalidate skill history", error));
  }
}

export async function saveTrainingRound(userId: string, input: TrainingRound): Promise<PracticeData> {
  const { rateRounds } = await import("@/lib/skillRatings");
  const { library } = await import("../puzzles/woodpecker");
  const { playerReviews } = await import("./learnRevisions");
  const round = { ...input, finishedAt: new Date().toISOString() };
  for (;;) {
    const profile = await loadProfile(userId);
    const { rounds, practice } = profile;
    const owner = profile._id.toString();
    if (rounds.some(item => item.id === round.id) ||
        (practice.rounds > historyLimit && await RoundReceipt.exists({ _id: owner + ":" + round.id }))) {
      return practiceData(profile);
    }
    // Write the unique receipt BEFORE eviction. Even after a crash the ID is
    // always in recent history, the archive, or both. Concurrent evictions are safe.
    if (rounds.length === historyLimit) {
      await playerReviews(profile);
      const oldest = rounds[0];
      await RoundReceipt.updateOne({ _id: owner + ":" + oldest.id }, {
        $setOnInsert: { userId, focus: oldest.focus, finishedAt: oldest.finishedAt,
          positions: oldest.answers.length, independent: oldest.answers.filter(a => a.independent).length,
          mixed: oldest.mixed, solveMs: solveTime(oldest) },
      }, { upsert: true });
    }
    const next = practiceHistory([round], practice);
    const ratings = rateRounds([round], profile.ratings, library);
    const mastered = mastery(ratings, mastery(profile.ratings, profile.mastered));
    const starts = await trainingStarts([round], await firstPractice(profile), undefined, profile.recommendations);
    const saved = await Profile.findOneAndUpdate({ _id: userId, "practice.rounds": practice.rounds }, {
      $set: { practice: next, ratings, mastered, trainingStarts: starts },
      $push: { rounds: { $each: [round], $slice: -historyLimit } },
    }, { returnDocument: "after" }).select("rounds practice ratings mastered analysisVersion gameEvidence trainingStarts").lean();
    if (saved) return practiceData(saved);
  }
}
