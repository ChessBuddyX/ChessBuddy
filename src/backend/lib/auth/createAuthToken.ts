import { SignJWT } from "jose";
import { randomUUID } from "node:crypto";

export async function createAuthToken(userId: string) {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET is not configured");
    }

    return new SignJWT({ userId })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setJti(randomUUID())
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(new TextEncoder().encode(secret));
}
