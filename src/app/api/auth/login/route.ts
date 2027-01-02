import { NextRequest, NextResponse } from "next/server";
import { validZone } from "@/types/access";
import argon2 from "argon2";

import { connectDB } from "@/backend/lib/mongodb";
import User from "@/backend/models/User";

import { loginSchema } from "@/backend/lib/validations/auth-validation";
import { createAppError } from "@/backend/lib/errors/createAppError";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";

import { createAuthToken } from "@/backend/lib/auth/createAuthToken";
import { setAuthCookie } from "@/backend/lib/auth/authCookie";

export const POST = withErrorHandler(
    async (request: NextRequest) => {
        await connectDB();

        const body: unknown = await request.json();

        const validation = loginSchema.safeParse(body);

        if (!validation.success) {
            throw createAppError(
                validation.error.issues[0]?.message ??
                    "Invalid login information",
                400
            );
        }

        const { email, password } = validation.data;

        const user = await User.findOne({ email })
            .select("+passwordHash");

        if (!user?.passwordHash) {
            throw createAppError(
                "Invalid email or password",
                401
            );
        }

        const isPasswordValid = await argon2.verify(
            user.passwordHash,
            password
        );

        if (!isPasswordValid) {
            throw createAppError(
                "Invalid email or password",
                401
            );
        }

        const timeZone = validZone(request.headers.get("X-Time-Zone"));
        if (!user.timeZone && timeZone) {
            await User.updateOne({ _id: user._id, timeZone: null }, { $set: { timeZone } });
        }

        const token = await createAuthToken(
            user._id.toString(), user.sessionVersion
        );

        const response = NextResponse.json(
            {
                success: true,
                message: "Login successful",
                user: {
                    id: user._id.toString(),
                    role: user.role ?? "user",
                    username: user.username,
                    email: user.email,
                },
            },
            { status: 200 }
        );

        return setAuthCookie(response, token);
    }
);
