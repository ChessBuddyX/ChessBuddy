import mongoose, { Schema, model, models } from "mongoose";
import { focuses, type TrainingRound } from "@/lib/learnTraining";

interface LearnProgress {
  _id: mongoose.Types.ObjectId;
  completed: string[];
  rounds?: TrainingRound[];
}

export const roundSchema = new Schema<TrainingRound>({
  id: { type: String, required: true },
  focus: { type: String, enum: focuses, required: true },
  mixed: Boolean,
  finishedAt: String,
  answers: [new Schema({
    id: String, independent: Boolean, hint: Number, mistakes: Number, reviewOf: String, reviewRound: Number,
    focus: { type: String, enum: focuses }, ms: Number,
  }, { _id: false })],
}, { _id: false });

// The player's ID is also the document ID, including for simulated players.
const schema = new Schema<LearnProgress>({
  _id: { type: Schema.Types.ObjectId, required: true },
  completed: { type: [String], default: [] },
  // Legacy source for first-use migration. New rounds live on UserSkillProfile.
  rounds: { type: [roundSchema], default: undefined },
}, { timestamps: true });

if (models.LearnProgress && !models.LearnProgress.schema.path("rounds")) mongoose.deleteModel("LearnProgress");

export default (models.LearnProgress as mongoose.Model<LearnProgress>) ||
  model<LearnProgress>("LearnProgress", schema);
