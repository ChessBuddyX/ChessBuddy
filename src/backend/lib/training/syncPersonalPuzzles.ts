import type { Types } from "mongoose";
import type { GameReview } from "@/types/game-review";
import type { MainlineData } from "@/backend/lib/games/getMainline";
import type { GameMetadata } from "@/types/chess/game";
import Puzzle from "@/backend/models/Puzzle";
import Progress from "@/backend/models/UserPuzzleProgress";
import GameReviewModel from "@/backend/models/GameReview";
import { firstEligibleHouse, housesSolved, personalCandidates, PERSONAL_INTERVAL, weaknessWeights } from "./personal";

export async function syncPersonalPuzzles(
  review: GameReview & { _id: Types.ObjectId },
  mainline: MainlineData,
  metadata?: GameMetadata,
) {
  const owner = { userId: review.userId, sourceGameId: review.gameId, source: "mistake" } as const;
  const history = review.playerColor && review.playerColor !== "study"
    ? await GameReviewModel.find({
        userId: review.userId, status: "completed", playerColor: { $in: ["white", "black"] },
      }).sort({ reviewedAt: -1 }).limit(30).select(["playerColor",
        ...["white", "black"].flatMap((side) =>
          ["color", "missedOpportunity", "playedMoveUci", "bestMoveUci", "motifs.kind", "motifs.line"]
            .map((key) => side + ".analysis.tacticalPlay.events." + key)),
      ].join(" ")).lean()
    : [];
  const picks = personalCandidates(review, mainline, metadata, weaknessWeights(history));
  const [progress, existing] = picks.length ? await Promise.all([
    Progress.findOne({ userId: review.userId }).select("practiceQueue").lean(),
    Puzzle.find({ ...owner, isActive: true }).select("availableHouse sourceNodeId rating").lean(),
  ]) : [null, []];
  const completed = housesSolved(progress?.practiceQueue);
  let created = 0;
  for (const puzzle of picks) {
    const previous = existing.find((item) => item.sourceNodeId === puzzle.sourceNodeId);
    const earliest = previous?.rating === puzzle.rating && previous.availableHouse
      ? previous.availableHouse : completed + PERSONAL_INTERVAL;
    const result = await Puzzle.updateOne(
      { ...owner, sourceNodeId: puzzle.sourceNodeId },
      {
        $set: {
          ...puzzle, sourceReviewId: review._id, isActive: true,
          availableHouse: firstEligibleHouse(puzzle.rating, earliest) ?? earliest,
        },
      },
      { upsert: true, runValidators: true },
    );
    created += result.upsertedCount;
  }
  await Puzzle.updateMany({
    ...owner, isActive: true,
    sourceNodeId: { $nin: picks.map((pick) => pick.sourceNodeId) },
  }, { $set: { isActive: false } });
  return { candidates: picks.length, created, updated: picks.length - created };
}
