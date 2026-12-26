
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

const UserPuzzleProgressModel =
  (models.UserPuzzleProgress as mongoose.Model<UserPuzzleProgress>) ||
  model<UserPuzzleProgress>(
    "UserPuzzleProgress",
    userPuzzleProgressSchema,
  );

export default UserPuzzleProgressModel;
