import { validZone } from "@/types/access";
import argon2 from "argon2";
import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/backend/lib/mongodb";
import User from "@/backend/models/User";

import { createAppError } from "@/backend/lib/errors/createAppError";
import { withErrorHandler } from "@/backend/lib/errors/withErrorHandler";
import { verifiedSignupSchema } from "@/backend/lib/validations/auth-validation";
import { consumeCode } from "@/backend/lib/auth/email";

import { setAuthCookie } from "@/backend/lib/auth/authCookie";
import { createAuthToken } from "@/backend/lib/auth/createAuthToken";

export const POST = withErrorHandler(
    async (request: NextRequest) => {
        await connectDB();

        const body: unknown = await request.json().catch(() => null);

        const validation = verifiedSignupSchema.safeParse(body);

        if (!validation.success) {
            throw createAppError(
                validation.error.issues[0]?.message ??
                "Invalid signup information",
                400
            );
        }

        const { username, email, password } = validation.data;

        const existingUser = await User.findOne({
            $or: [
                { email },
                { username: username.toLowerCase() },
            ],
        });

        if (existingUser) {
            throw createAppError(
                "Email or username already exists",
                409
            );
        }

        await consumeCode(email, validation.data.otp);
        const passwordHash = await argon2.hash(password);

        const user = await User.create({
            role: "user",
            trialDays: [],
            emailVerifiedAt: new Date(),
            timeZone: validZone(request.headers.get("X-Time-Zone")),
            username: username.toLowerCase(),
            email,
            passwordHash,
        });

        const token = await createAuthToken(
            user._id.toString()
        );

        const response = NextResponse.json(
            {
                success: true,
                message: "Account created successfully",
                user: {
                    id: user._id.toString(),
                    role: user.role,
                    username: user.username,
                    email: user.email,
                },
            },
            { status: 201 }
        );

        return setAuthCookie(response, token);
    }
);
