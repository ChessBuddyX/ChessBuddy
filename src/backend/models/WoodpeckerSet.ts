import mongoose, { Schema, model, models } from "mongoose";
import type { TrainingSet } from "@/lib/woodpecker";

export type StoredSet = Omit<TrainingSet, "puzzles"> & {
  userId: mongoose.Types.ObjectId;
  puzzleIds?: string[];
  puzzles?: TrainingSet["puzzles"]; // Legacy snapshots remain playable.
};

const schema = new Schema<StoredSet>({
  userId: { type: Schema.Types.ObjectId, required: true },
  key: { type: String, required: true },
  name: { type: String, required: true },
  puzzleIds: { type: [String], default: undefined },
  puzzles: { type: [{
    _id: false, id: String, source: String, rating: Number, themes: [String],
    fen: String, solution: [String], lastMove: { from: String, to: String },
  }], default: undefined },
  results: [{ _id: false, ms: Number, mistakes: Number, hinted: Boolean }],
}, { timestamps: true, versionKey: false });

schema.index({ userId: 1, key: 1 }, { unique: true });

if (models.WoodpeckerSet && !models.WoodpeckerSet.schema.path("puzzleIds")) {
  mongoose.deleteModel("WoodpeckerSet");
}

export default (models.WoodpeckerSet as mongoose.Model<StoredSet>) ||
  model<StoredSet>("WoodpeckerSet", schema);
