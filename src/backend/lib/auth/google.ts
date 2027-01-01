import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authDestination } from "@/lib/guest";
import { validZone } from "@/types/access";
import { setAuthCookie } from "./authCookie";
import { createAuthToken } from "./createAuthToken";
import { consumeCode, sendCode } from "./email";
import { googleAccount, googleIdentity } from "./googleAccount";

const callback = "/api/auth/callback/google";
const cookie = "cb-google-flow";
const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const random = () => randomBytes(32).toString("base64url");
const common = z.object({
  next: z.string(), page: z.enum(["/login", "/signup"]), timeZone: z.string().optional(),
});
const flow = z.discriminatedUnion("step", [
  common.extend({ step: z.literal("google"), state: z.string(), verifier: z.string(), nonce: z.string() }),
  common.extend({ step: z.literal("email"), identity: googleIdentity }),
]);
type Flow = z.infer<typeof flow>;
type Destination = z.infer<typeof common>;

function config() {
  const { GOOGLE_ID: id, GOOGLE_SECRET: secret, JWT_SECRET: session, APP_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  const url = APP_URL || (VERCEL_PROJECT_PRODUCTION_URL ? "https://" + VERCEL_PROJECT_PRODUCTION_URL
    : "http://localhost:" + (process.env.PORT || "3000"));
  const { origin, protocol, hostname } = new URL(url);
  if (protocol !== "https:" && !(protocol === "http:" && hostname === "localhost" && process.env.NODE_ENV !== "production")) {
    throw new Error("Invalid app origin");
  }
  if (!id || !secret || !session) throw new Error("Google sign-in is not configured");
  return { id, secret, origin, redirect: origin + callback, key: new TextEncoder().encode(session) };
}
type Config = ReturnType<typeof config>;

function redirect(url: URL, clear = true) {
  const response = NextResponse.redirect(url, 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  if (clear) response.cookies.set(cookie, "", { path: callback, maxAge: 0 });
  return response;
}

function returnTo(settings: Config, destination: Destination, message: string) {
  const url = new URL(destination.page, settings.origin);
  url.searchParams.set("google", message);
  url.searchParams.set("next", destination.next);
  return redirect(url, message !== "retry" && message !== "verify");
}

async function remember(response: NextResponse, settings: Config, data: Flow, seconds: number) {
  const token = await new SignJWT(data).setProtectedHeader({ alg: "HS256" })
    .setAudience("cb-google").setIssuedAt().setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .sign(settings.key);
  response.cookies.set(cookie, token, {
    path: callback, httpOnly: true, secure: settings.origin.startsWith("https:"), sameSite: "lax", maxAge: seconds,
  });
  return response;
}

function unavailable() {
  return NextResponse.json({ message: "Google sign-in is unavailable. Please use email." }, { status: 503 });
}

export async function startGoogle(request: NextRequest) {
  let settings: Config;
  try { settings = config(); } catch { return unavailable(); }
  if (request.headers.get("origin") !== settings.origin) return new NextResponse(null, { status: 403 });
  const form = await request.formData();
  const next = authDestination(String(form.get("next") || "/dashboard"));
  const state = random(), nonce = random(), verifier = random();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: settings.id, redirect_uri: settings.redirect, response_type: "code",
    scope: "openid email profile", prompt: "select_account", state, nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256",
  }).toString();
  return remember(redirect(url, false), settings, {
    step: "google", state, nonce, verifier, next: next.length <= 1024 ? next : "/dashboard",
    timeZone: validZone(String(form.get("timeZone") ?? "")),
    page: form.get("mode") === "signup" ? "/signup" : "/login",
  }, 600);
}

async function exchange(settings: Config, code: string, data: Extract<Flow, { step: "google" }>) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      code, code_verifier: data.verifier, client_id: settings.id, client_secret: settings.secret,
      redirect_uri: settings.redirect, grant_type: "authorization_code",
    }),
  });
  if (!response.ok) throw new Error("Google code exchange failed");
  const { id_token } = await response.json();
  const { payload } = await jwtVerify(id_token, keys, {
    algorithms: ["RS256"], audience: settings.id, issuer: ["https://accounts.google.com", "accounts.google.com"],
    requiredClaims: ["exp", "iat", "sub", "nonce"],
  });
  if (payload.nonce !== data.nonce || (payload.azp && payload.azp !== settings.id)) {
    throw new Error("Invalid Google identity");
  }
  return googleIdentity.parse(payload);
}

export async function finishGoogle(request: NextRequest) {
  let settings: Config;
  try { settings = config(); } catch { return unavailable(); }
  if (request.method === "POST" && request.headers.get("origin") !== settings.origin) {
    return new NextResponse(null, { status: 403 });
  }
  let data: Flow;
  try {
    const { payload } = await jwtVerify(request.cookies.get(cookie)?.value ?? "", settings.key, {
      algorithms: ["HS256"], audience: "cb-google", requiredClaims: ["exp"],
    });
    data = flow.parse(payload);
  } catch {
    return returnTo(settings, { page: "/login", next: "/dashboard" }, "expired");
  }
  const params = request.nextUrl.searchParams;
  try {
    let user;
    if (data.step === "google") {
      if (request.method !== "GET" || params.get("state") !== data.state) return returnTo(settings, data, "expired");
      const code = params.get("code");
      if (!code) return returnTo(settings, data, "cancelled");
      const identity = await exchange(settings, code, data);
      user = await googleAccount(identity, data.timeZone);
      if (!user) {
        // Google may have verified an external mailbox only at signup.
        // Confirm current ownership before linking or creating this account.
        await sendCode(identity.email);
        return remember(returnTo(settings, data, "verify"), settings,
          { ...common.parse(data), step: "email", identity }, 120);
      }
    } else {
      if (request.method !== "POST") return returnTo(settings, data, "expired");
      const otp = String((await request.formData()).get("otp") ?? "");
      try {
        if (!/^\d{6}$/.test(otp)) throw new Error("Invalid code");
        await consumeCode(data.identity.email, otp);
      } catch {
        return returnTo(settings, data, "retry");
      }
      user = await googleAccount(data.identity, data.timeZone, true);
    }
    if (!user) throw new Error("Missing user");
    const token = await createAuthToken(user._id.toString(), user.sessionVersion);
    const target = new URL(authDestination(data.next), settings.origin);
    return setAuthCookie(redirect(target), token);
  } catch {
    return returnTo(settings, data, "failed");
  }
}
