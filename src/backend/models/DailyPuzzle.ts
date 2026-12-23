
import mongoose, { Schema, model, models } from "mongoose";

import type { DailyPuzzle } from "@/types/puzzle";

const dailyPuzzleItemSchema = new Schema(
  {
    puzzleId: {
      type: Schema.Types.ObjectId,
      ref: "Puzzle",
      required: true,
    },

    order: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    _id: false,
  }
);

const dailyPuzzleSchema = new Schema<DailyPuzzle>(
  {
    dateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    puzzles: {
      type: [dailyPuzzleItemSchema],
      default: [],
      validate: {
        validator: (items: { puzzleId: unknown; order: number }[]) => {
          const ids = items.map((item) => String(item.puzzleId));
          const orders = items.map((item) => item.order);

          return (
            new Set(ids).size === ids.length &&
            new Set(orders).size === orders.length
          );
        },
        message: "Daily puzzles must have unique puzzle IDs and order values.",
      },
    },

    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
      required: true,
    },

    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    minimize: false,
  }
);

// Exactly one daily puzzle set per date.
dailyPuzzleSchema.index(
  { dateKey: 1 },
  { unique: true }
);

dailyPuzzleSchema.index({ status: 1, dateKey: -1 });

const DailyPuzzleModel =
  (models.DailyPuzzle as mongoose.Model<DailyPuzzle>) ||
  model<DailyPuzzle>("DailyPuzzle", dailyPuzzleSchema);

export default DailyPuzzleModel;
