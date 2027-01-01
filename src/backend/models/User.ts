import mongoose, { Schema, model, models } from "mongoose";
import { TRIAL_DAYS, type Usage } from "@/types/access";
import { userRoles, type UserRole } from "@/types/user";
import { areas, type Area } from "@/lib/userDirectory";

type Passkey = { id: string; publicKey: string; counter: number };
interface DevAccess {
    credential?: Passkey & { rpID?: string };
    credentials?: (Passkey & { rpID: string })[];
    enrollment?: { rpID: string; hash: string; expiresAt: Date };
    challenge?: { value: string; binding: string; expiresAt: Date; register: boolean };
    session?: { hash: string; expiresAt: Date };
    attempts?: { count: number; until: Date };
    events?: { at: Date; action: string }[];
}

const devAccessSchema = new Schema<DevAccess>({
    credential: { id: String, publicKey: String, counter: Number, rpID: String },
    credentials: [{ _id: false, id: String, publicKey: String, counter: Number, rpID: String }],
    enrollment: { rpID: String, hash: String, expiresAt: Date },
    challenge: { value: String, binding: String, expiresAt: Date, register: Boolean },
    session: { hash: String, expiresAt: Date },
    attempts: { count: Number, until: Date },
    events: [{ _id: false, at: Date, action: String }],
}, { _id: false });

export interface User {
    role: UserRole;
    trialDays?: string[];
    trialHistoryLimit?: number;
    timeZone?: string;
    usage?: Usage;
    presence?: { area: Area; seen: Date };
    devAccess?: DevAccess;
    developer?: import("@/lib/developer").DeveloperData;
    legendaryBots?: Record<string, string>;
    botAwards?: Record<string, boolean>;
    username: string;
    email: string;
    passwordHash?: string;
    googleSubject?: string;
    emailVerifiedAt?: Date;
    resetHash?: string;
    resetExpiresAt?: Date;
    resetRequestedAt?: Date;
    resetAttemptsLeft?: number;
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
        resetHash: { type: String, select: false },
        resetExpiresAt: { type: Date, select: false },
        resetRequestedAt: { type: Date, select: false },
        resetAttemptsLeft: { type: Number, select: false },
        sessionVersion: { type: Number, default: 0 },
        timeZone: String,
        usage: { period: String, reviews: Number, imports: Number, practice: Number },
        presence: { type: new Schema({ area: { type: String, enum: areas }, seen: Date }, { _id: false }), select: false },
        devAccess: { type: devAccessSchema, select: false },
        developer: { type: Schema.Types.Mixed, select: false },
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

        googleSubject: { type: String, select: false },
        passwordHash: {
            type: String,
            required: function (this: User): boolean { return !this.googleSubject; },
            select: false,
        },
    },
    {
        timestamps: true,
    }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ username: 1 }, { unique: true });
userSchema.index({ googleSubject: 1 }, { unique: true, sparse: true });

if (models.User && (!models.User.schema.path("googleSubject") || !models.User.schema.path("resetAttemptsLeft") || !models.User.schema.path("presence") ||
    !models.User.schema.path("role")?.options.enum?.includes("admin"))) {
    mongoose.deleteModel("User");
}

const User =
    (models.User as mongoose.Model<User>) ||
    model<User>("User", userSchema);

export default User;
