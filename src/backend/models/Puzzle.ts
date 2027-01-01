
import mongoose, { Schema, model, models } from "mongoose";

import type { Puzzle } from "@/types/puzzle";

const puzzleSchema = new Schema<Puzzle>(
  {
    title: {
      type: String,
      trim: true,
      maxlength: 150,
    },

    // Position where the player starts solving.
    fen: {
      type: String,
      required: true,
    },

    // Position before the opponent's initial setup move.
    initialFen: {
      type: String,
      default: null,
    },

    // Opponent's move that leads to the puzzle position.
    lastMove: {
      from: {
        type: String,
        default: null,
      },
      to: {
        type: String,
        default: null,
      },
    },

    sideToMove: {
      type: String,
      enum: ["w", "b"],
      required: true,
    },

    solutionMoves: {
      type: [String],
      required: true,
      validate: {
        validator: (moves: string[]) => moves.length > 0,
        message: "A puzzle must have at least one solution move.",
      },
    },

    plays: { type: Number, min: 0 },
    rating: {
      type: Number,
      default: 1200,
      min: 100,
      max: 4000,
    },

    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      default: "medium",
      required: true,
    },

    themes: {
      type: [String],
      default: [],
    },

    source: {
      type: String,
      enum: ["library", "mistake"],
      required: true,
      default: "library",
    },

    // Personal mistake puzzle ownership.
    availableHouse: { type: Number, min: 1 },
    verified: Boolean,
    dailyKey: String,
    personal: {
      type: new Schema({
        white: String, black: String, gameId: String, nodeId: String,
        moveNumber: Number, played: String, best: String, focus: String,
        explanation: String, depth: Number,
      }, { _id: false }),
      default: undefined,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    externalId: {
      type: String,
      default: null,
    },

    sourceGameId: {
      type: Schema.Types.ObjectId,
      ref: "Game",
      default: null,
    },

    sourceReviewId: {
      type: Schema.Types.ObjectId,
      ref: "GameReview",
      default: null,
    },

    sourceNodeId: {
      type: String,
      default: null,
    },

    sourcePly: {
      type: Number,
      min: 1,
      default: null,
    },

    playedMoveUci: {
      type: String,
      default: null,
    },

    classification: {
      type: String,
      enum: [
        "brilliant",
        "great",
        "best",
        "good",
        "inaccuracy",
        "mistake",
        "blunder",
        "book",
      ],
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    minimize: false,
  }
);

// Normal library puzzles.
puzzleSchema.index({ source: 1, isActive: 1, rating: 1 });

// A user's mistake from a particular game node should only be generated once.
puzzleSchema.index(
  {
    userId: 1,
    sourceGameId: 1,
    sourceNodeId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      source: "mistake",
    },
  }
);

puzzleSchema.index({ userId: 1, createdAt: -1 });
puzzleSchema.index({ userId: 1, source: 1, isActive: 1, availableHouse: 1 });

// Prevent duplicate external puzzles.
puzzleSchema.index(
  { externalId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      externalId: { $type: "string" },
    },
  }
);

// Evict only an obsolete in-memory model left by a development reload.
const cachedPuzzle = models.Puzzle?.schema;
if (cachedPuzzle && !cachedPuzzle.path("verified")) {
  mongoose.deleteModel("Puzzle");
}

const Puzzle =
  (models.Puzzle as mongoose.Model<Puzzle>) ||
  model<Puzzle>("Puzzle", puzzleSchema);

export default Puzzle;
