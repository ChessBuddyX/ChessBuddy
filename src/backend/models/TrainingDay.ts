import { Schema, model, models, type Model } from "mongoose";

export interface Exercise {
  name: string;
  reason: string;
  href: string;
  fen: string;
  answer: string;
  completedAt?: Date;
}

interface TrainingDay {
  userId: string;
  day: string;
  exercises: Exercise[];
}

const exercise = new Schema<Exercise>({
  name: { type: String, required: true },
  reason: { type: String, required: true },
  href: { type: String, required: true },
  fen: { type: String, required: true },
  answer: { type: String, required: true },
  completedAt: Date,
}, { _id: false });

const schema = new Schema<TrainingDay>({
  userId: { type: String, required: true },
  day: { type: String, required: true },
  exercises: { type: [exercise], required: true },
});
schema.index({ userId: 1, day: 1 }, { unique: true });

export default (models.TrainingDay as Model<TrainingDay> | undefined) ?? model<TrainingDay>("TrainingDay", schema);
