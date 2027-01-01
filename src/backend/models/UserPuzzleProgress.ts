
import mongoose, { Schema, model, models } from "mongoose";

import type { UserPuzzleProgress } from "@/types/puzzle";

const dailyCompletionSchema = new Schema(
  {
    dateKey: {
      type: String,
      required: true,
    },
    puzzleId: {
      type: Schema.Types.ObjectId,
      ref: "Puzzle",
      required: true,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    _id: false,
  },
);

const journeyProgressSchema = new Schema(
  {
    journeyId: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["locked", "unlocked", "completed"],
      default: "locked",
      required: true,
    },
    completedPuzzleIds: {
      type: [Schema.Types.ObjectId],
      ref: "Puzzle",
      default: [],
    },
    unlockedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const practiceQueueSchema = new Schema(
  {
    rated: { type: Boolean, default: false },
    batchNumber: {
      type: Number,
      default: 0,
      min: 0,
    },
    puzzleIds: {
      type: [Schema.Types.ObjectId],
      ref: "Puzzle",
      default: [],
    },
    completedPuzzleIds: {
      type: [Schema.Types.ObjectId],
      ref: "Puzzle",
      default: [],
    },
    assignedAt: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const userPuzzleProgressSchema = new Schema<UserPuzzleProgress>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    puzzleRating: { type: Number, default: 300 },
    levelDates: { type: Schema.Types.Mixed, select: false },
    unreadRewards: { type: [String], select: false, default: undefined },
    unreadLevels: { type: [Number], select: false, default: undefined },
    practiceDays: { type: Map, of: Number },
    recallDays: { type: Map, of: Number },
    repetitions: {
      type: Map,
      of: new Schema({
        missedAt: { type: Date, required: true },
        dueAt: { type: Date, required: true },
        step: { type: Number, required: true, min: 0, max: 3 },
      }, { _id: false }),
    },
    // Keep the personal portion of aggregate counters attributable on game deletion.
    personalActivity: {
      type: Map,
      of: new Schema({
        failed: Number,
        recalls: { type: Map, of: Number },
      }, { _id: false }),
    },
    personalSolves: {
      type: [new Schema({
        puzzleId: { type: Schema.Types.ObjectId, ref: "Puzzle", required: true },
        house: Number, solvedAt: Date, attempts: Number, hints: Number,
      }, { _id: false })],
      default: [],
    },
    dailyCompletions: {
      type: [dailyCompletionSchema],
      default: [],
    },
    journey: {
      type: [journeyProgressSchema],
      default: [],
    },
    practiceQueue: {
      type: practiceQueueSchema,
      default: () => ({}),
    },
    totalSolved: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAttempted: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    minimize: false,
  },
);

userPuzzleProgressSchema.index(
  { userId: 1 },
  { unique: true },
);

if (models.UserPuzzleProgress && ["unreadLevels", "personalActivity", "levelDates"].some(path => !models.UserPuzzleProgress.schema.path(path))) {
  mongoose.deleteModel("UserPuzzleProgress");
}

const UserPuzzleProgressModel =
  (models.UserPuzzleProgress as mongoose.Model<UserPuzzleProgress>) ||
  model<UserPuzzleProgress>(
    "UserPuzzleProgress",
    userPuzzleProgressSchema,
  );

export default UserPuzzleProgressModel;
