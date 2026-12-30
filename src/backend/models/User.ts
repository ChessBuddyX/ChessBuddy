import mongoose, { Schema, model, models } from "mongoose";
import { TRIAL_DAYS, type Usage } from "@/types/access";
import { userRoles, type UserRole } from "@/types/user";

export interface User {
    role: UserRole;
    trialDays?: string[];
    trialHistoryLimit?: number;
    timeZone?: string;
    usage?: Usage;
    legendaryBots?: Record<string, string>;
    botAwards?: Record<string, boolean>;
    username: string;
    email: string;
    passwordHash: string;
    emailVerifiedAt?: Date;
    resetHash?: string;
    resetExpiresAt?: Date;
    resetRequestedAt?: Date;
    sessionVersion?: number;
    createdAt: Date;
    updatedAt: Date;
}

const userSchema = new Schema<User>(
    {
        role: { type: String, enum: userRoles, default: "user", required: true },
        trialDays: { type: [String], default: undefined },
        trialHistoryLimit: { type: Number, default: TRIAL_DAYS },
        emailVerifiedAt: Date,
        resetHash: { type: String, select: false, index: true, sparse: true },
        resetExpiresAt: { type: Date, select: false },
        resetRequestedAt: { type: Date, select: false },
        sessionVersion: { type: Number, default: 0 },
        timeZone: String,
        usage: { period: String, reviews: Number, imports: Number, practice: Number },
        legendaryBots: { type: Schema.Types.Mixed, select: false },
        // Each earned award starts unread. Keep seen keys to make game retries idempotent.
        botAwards: { type: Schema.Types.Mixed, select: false },
        username: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            minlength: 3,
            maxlength: 20,
        },

        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            maxlength: 254,
        },

        passwordHash: {
            type: String,
            required: true,
            select: false,
        },
    },
    {
        timestamps: true,
    }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ username: 1 }, { unique: true });

if (models.User && !models.User.schema.path("resetRequestedAt")) {
    mongoose.deleteModel("User");
}

const User =
    (models.User as mongoose.Model<User>) ||
    model<User>("User", userSchema);

export default User;
