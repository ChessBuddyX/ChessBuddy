import mongoose, { Schema, model, models } from "mongoose";

interface LearnProgress {
  _id: mongoose.Types.ObjectId;
  completed: string[];
}

// The player's ID is also the document ID, including for simulated players.
const schema = new Schema<LearnProgress>({
  _id: { type: Schema.Types.ObjectId, required: true },
  completed: { type: [String], default: [] },
}, { timestamps: true });

export default (models.LearnProgress as mongoose.Model<LearnProgress>) ||
  model<LearnProgress>("LearnProgress", schema);
