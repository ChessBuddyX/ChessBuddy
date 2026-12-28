import mongoose, { Schema, model, models } from "mongoose";

export interface User {
    legendaryBots?: Record<string, string>;
    username: string;
    email: string;
    passwordHash: string;
    createdAt: Date;
    updatedAt: Date;
}

const userSchema = new Schema<User>(
    {
        legendaryBots: { type: Schema.Types.Mixed, select: false },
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

const User =
    (models.User as mongoose.Model<User>) ||
    model<User>("User", userSchema);

export default User;
