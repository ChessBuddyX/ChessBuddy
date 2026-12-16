
import type { GameReview, GameReviewMove } from "@/types/game-review";
import mongoose, { Schema, model, models } from "mongoose";

const moveReviewSchema = new Schema<GameReviewMove>(
  {
    nodeId: {
      type: String,
      required: true,
    },
    ply: {
      type: Number,
      required: true,
      min: 1,
    },
    classification: {
      type: String,
      enum: [
        "brilliant",
        "great",
        "best",
        "excellent",
        "good",
        "inaccuracy",
        "mistake",
        "blunder",
        "book",
      ],
      required: true,
    },
    evaluationBeforeWhiteCp: {
      type: Number,
      required: true,
    },
    evaluationAfterWhiteCp: {
      type: Number,
      required: true,
    },
    expectedPointsLoss: {
      type: Number,
      required: true,
      min: 0,
    },
    bestMoveUci: {
      type: String,
      required: true,
    },
    bestLineUci: {
      type: [String],
      default: [],
    },
  },
  {
    _id: false,
  }
);

const classificationCountsSchema = new Schema(
  {
    brilliant: { type: Number, default: 0, min: 0 },
    great: { type: Number, default: 0, min: 0 },
    best: { type: Number, default: 0, min: 0 },
    excellent: { type: Number, default: 0, min: 0 },
    good: { type: Number, default: 0, min: 0 },
    inaccuracy: { type: Number, default: 0, min: 0 },
    mistake: { type: Number, default: 0, min: 0 },
    blunder: { type: Number, default: 0, min: 0 },
    book: { type: Number, default: 0, min: 0 },
  },
  {
    _id: false,
  }
);

const playerReviewSchema = new Schema(
  {
    accuracy: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    counts: {
      type: classificationCountsSchema,
      default: () => ({}),
    },
  },
  {
    _id: false,
  }
);

const gameReviewSchema = new Schema<GameReview>(
  {
    gameId: {
      type: Schema.Types.ObjectId,
      ref: "Game",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    mainlineSignature: {
      type: String,
      required: true,
    },

    engineVersion: {
      type: String,
      required: true,
    },
    analysisVersion: {
      type: Number,
      required: true,
    },
    depth: {
      type: Number,
      required: true,
      min: 1,
    },
    multiPV: {
      type: Number,
      required: true,
      min: 1,
    },

    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
      required: true,
    },

    analyzedPositions: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPositions: {
      type: Number,
      default: 0,
      min: 0,
    },
    failureReason: {
      type: String,
      maxlength: 500,
    },

    white: {
      type: playerReviewSchema,
      default: () => ({}),
    },
    black: {
      type: playerReviewSchema,
      default: () => ({}),
    },

    moves: {
      type: [moveReviewSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
    minimize: false,
  }
);

// One current review per game.
gameReviewSchema.index(
  { gameId: 1 },
  { unique: true }
);

// Useful for finding a user's reviews.
gameReviewSchema.index({
  userId: 1,
  updatedAt: -1,
});

const GameReview =
  (models.GameReview as mongoose.Model<GameReview>) ||
  model<GameReview>("GameReview", gameReviewSchema);

export default GameReview;
