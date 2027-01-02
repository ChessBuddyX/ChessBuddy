import mongoose, { model, models, Schema, type Types } from "mongoose";
import { focuses, historyLimit, type Focus, type PracticeData, type ReviewHistory, type TrainingProfile } from "@/lib/learnTraining";
import { roundSchema } from "./LearnProgress";
import type { GameEvidence, TrainingStarts } from "../lib/training/gameVerification";

export interface SkillProfile extends Omit<PracticeData, "revisions" | "puzzles" | "verification"> {
  _id: Types.ObjectId;
  reviewRevision: number;
  analysisVersion?: number;
  games?: ReviewHistory;
  recommendations?: TrainingProfile;
  trainingStarts?: TrainingStarts;
  gameEvidence?: GameEvidence;
}

const practiceCounts = { rounds: Number, positions: Number, independent: Number, solveMs: Number, timed: Number };
const reviewCounts = new Schema({
  games: Number, opportunities: Number, missed: Number, criticalMistakes: Number,
  scoreSum: Number, samples: Number,
}, { _id: false });
const ratingSchema = new Schema({
  rating: Number,
  positions: [String],
  history: [new Schema({
    roundId: String, finishedAt: String, before: Number, rating: Number, independent: Number, positions: Number,
  }, { _id: false })],
}, { _id: false });

// One bounded document per player. The player ID is the indexed primary key.
// Only the server writes these derived counts and the recommendation snapshot.
const profileSchema = new Schema<SkillProfile>({
  _id: { type: Schema.Types.ObjectId, required: true },
  practice: {
    ...practiceCounts,
    byFocus: { type: Map, of: new Schema(practiceCounts, { _id: false }) },
  },
  rounds: { type: [roundSchema], validate: (value: unknown[]) => value.length <= historyLimit },
  ratings: { type: Map, of: ratingSchema },
  mastered: { type: [String], enum: focuses, default: undefined },
  reviewRevision: { type: Number, required: true },
  analysisVersion: Number,
  games: { reviewed: Number, byFocus: { type: Map, of: reviewCounts } },
  recommendations: Schema.Types.Mixed,
  trainingStarts: Schema.Types.Mixed,
  gameEvidence: Schema.Types.Mixed,
}, { timestamps: true, minimize: false, versionKey: false });

if (models.UserSkillProfile && !models.UserSkillProfile.schema.path("mastered")) mongoose.deleteModel("UserSkillProfile");
export default (models.UserSkillProfile as mongoose.Model<SkillProfile>) ||
  model<SkillProfile>("UserSkillProfile", profileSchema);

// When a round leaves recent history, retain only its identity and summary.
// The composite primary key also makes retries after eviction harmless.
interface Receipt {
  _id: string;
  userId: Types.ObjectId;
  focus: Focus;
  finishedAt?: Date;
  positions: number;
  independent: number;
  mixed?: boolean;
  solveMs?: number;
}
const receiptSchema = new Schema<Receipt>({
  _id: String,
  userId: { type: Schema.Types.ObjectId, required: true },
  focus: { type: String, enum: focuses, required: true },
  finishedAt: Date,
  positions: Number,
  independent: Number,
  mixed: Boolean, solveMs: Number,
}, { versionKey: false });
receiptSchema.index({ userId: 1, focus: 1, finishedAt: -1 });
receiptSchema.index({ userId: 1, finishedAt: -1 });

if (models.RoundReceipt && !models.RoundReceipt.schema.path("solveMs")) mongoose.deleteModel("RoundReceipt");
export const RoundReceipt = (models.RoundReceipt as mongoose.Model<Receipt>) ||
  model<Receipt>("RoundReceipt", receiptSchema);

// A completed row retains its round number so a delayed write cannot revive it.
const revisionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  exerciseId: { type: String, required: true },
  focus: { type: String, enum: focuses, required: true },
  missedAt: Date,
  step: { type: Number, default: 0 },
  lastRound: { type: Number, default: 0 },
  variation: String,
  dueAt: Date,
}, { versionKey: false });
revisionSchema.index({ userId: 1, exerciseId: 1 }, { unique: true });
revisionSchema.index({ userId: 1, dueAt: 1 });
if (models.LearnRevision && !models.LearnRevision.schema.path("lastRound")) mongoose.deleteModel("LearnRevision");
export const LearnRevision = (models.LearnRevision as mongoose.Model<mongoose.InferSchemaType<typeof revisionSchema>>) ||
  model("LearnRevision", revisionSchema);
