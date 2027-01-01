import { model, models, Schema, type Model } from "mongoose";

interface Challenge {
  _id: string;
  nonce: string;
  resendAt: Date;
  expiresAt: Date;
  fallbackHash?: string;
  tries: number;
}

// A single cooldown spans both stores. Only an outage puts a code digest here.
const schema = new Schema<Challenge>({
  _id: String,
  nonce: String,
  resendAt: Date,
  expiresAt: { type: Date, expires: 0 },
  fallbackHash: String,
  tries: Number,
}, { versionKey: false });

export default (models.SignupChallenge as Model<Challenge> | undefined)
  ?? model<Challenge>("SignupChallenge", schema);
