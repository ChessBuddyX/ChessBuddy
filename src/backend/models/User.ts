import mongoose, { Schema, model, models } from "mongoose";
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
    presence?: { area: Area; seen: Date };
    devAccess?: DevAccess;
    developer?: import("@/lib/developer").DeveloperData;
    legendaryBots?: Record<string, string>;
    botAwards?: Record<string, boolean>;
    username: string;
    email: string;
    passwordHash: string;
    createdAt: Date;
    updatedAt: Date;
}

const userSchema = new Schema<User>(
    {
        role: { type: String, enum: userRoles, default: "user", required: true },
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

if (models.User && (!models.User.schema.path("presence") ||
    !models.User.schema.path("role")?.options.enum?.includes("admin"))) {
    mongoose.deleteModel("User");
}

const User =
    (models.User as mongoose.Model<User>) ||
    model<User>("User", userSchema);

export default User;
