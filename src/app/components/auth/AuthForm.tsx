"use client";

import { apiFetch } from "@/app/clientRequests";
import Link from "next/link";
import { useEffect, useState } from "react";
import { authDestination, guestCookie, guestDestination } from "@/lib/guest";
import AuthSubmitButton from "./AuthSubmitButton";
import styles from "./Auth.module.css";
import { ConfirmGoogleEmail, GoogleAuth } from "./GoogleAuth";

import {
  loginSchema,
  signupSchema,
  verifiedSignupSchema,
  emailSchema,
  resetSchema,
} from "@/backend/lib/validations/auth-validation";

type AuthMode = "login" | "signup" | "forgot" | "reset";

const emptyValues = { username: "", email: "", otp: "", password: "", confirmPassword: "" };
const resendSeconds = 60;

interface AuthFormProps {
  mode: AuthMode;
  google?: string;
  onSuccess?: () => void;
  onSwitch?: (mode: "login" | "signup") => void;
}

export default function AuthForm({ mode, google, onSuccess, onSwitch }: AuthFormProps) {
  function destination() {
    return authDestination(new URLSearchParams(window.location.search).get("next"));
  }
  function enterGuest() {
    document.cookie = guestCookie + "=1; Path=/; SameSite=Lax";
    const next = destination();
    window.location.replace(guestDestination(new URL(next, location.origin).pathname) && next !== "/" ? next : "/dashboard");
  }

  const [values, setValues] = useState(emptyValues);

  // Visible state for password and confirm password fields
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isLoading = submitting;

  const [codeRequested, setCodeRequested] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const waitingToResend = resendIn > 0;
  const [done, setDone] = useState(false);
  const isSignup = mode === "signup";
  const verifyingSignup = isSignup && codeRequested;
  const forgot = mode === "forgot" && !codeRequested;
  const reset = mode === "reset" || (mode === "forgot" && codeRequested);
  const showCredentials = !codeRequested && (mode === "login" || mode === "signup");

  useEffect(() => {
    if (!waitingToResend) return;
    // Mobile browsers may pause timers while the player checks their inbox.
    const deadline = Date.now() + resendSeconds * 1000;
    const tick = () => setResendIn(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [waitingToResend]);

  async function sendCode() {
    setSubmitting(true);
    setServerError("");
    try {
      const response = await apiFetch(isSignup ? "/api/auth/send-otp" : "/api/auth/forgot-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email }),
      });
      if (!response.ok) {
        setServerError((await response.json()).message || "Unable to send a code.");
        return;
      }
      updateField("otp", "");
      setCodeRequested(true);
      setResendIn(resendSeconds);
    } catch {
      setServerError("Unable to send the code. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function editDetails() {
    setCodeRequested(false);
    setResendIn(0);
    setServerError("");
    setErrors({});
    if (!isSignup) {
      setValues({ ...emptyValues, email: values.email });
      setShowPassword(false);
      setShowConfirmPassword(false);
    }
  }

  function updateField(field: keyof typeof emptyValues, value: string) {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: "",
    }));

    setServerError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    setErrors({});
    setServerError("");

    // Client-side validation
    const validation = forgot ? emailSchema.safeParse(values)
      : reset ? resetSchema.safeParse(values)
      : verifyingSignup ? verifiedSignupSchema.safeParse(values)
      : isSignup ? signupSchema.safeParse(values)
      : loginSchema.safeParse(values);

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};

      validation.error.issues.forEach((issue) => {
        const field = String(issue.path[0]);

        if (!fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      });

      setErrors(fieldErrors);
      return;
    }

    if (forgot || (isSignup && !codeRequested)) return sendCode();
    setSubmitting(true);

    try {
      const endpoint = "/api/auth/" + (reset ? "reset-password" : mode);

      const response = await apiFetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        body: JSON.stringify(validation.data),
      });

      const data = await response.json();

      if (!response.ok) {
        setServerError(
          mode === "login" && response.status === 401
            ? "Invalid email or password."
            : data.message || "Something went wrong. Please try again.",
        );
        return;
      }

      if (reset) {
        setValues(emptyValues);
        setResendIn(0);
        setDone(true);
        return;
      }
      if (onSuccess) onSuccess();
      else window.location.replace(destination());
    } catch {
      setServerError(
        "Unable to connect. Please check your internet connection.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "block w-full rounded-xl border border-foreground/15 bg-background px-3 py-1.5 text-base text-foreground outline-none transition placeholder:text-foreground/35 focus:border-primary focus:ring-2 focus:ring-primary/10 sm:text-sm";

  const labelClass = "mb-1 block text-[13px] leading-4 font-medium text-foreground/80";

  if (google === "verify" || google === "retry") return <ConfirmGoogleEmail retry={google === "retry"} />;
  if (done) return <div role="status" className="space-y-5">
    <h1 className="text-3xl font-bold">Password updated</h1>
    <p className="text-sm text-muted">Sign in with your new password. Your previous sessions have ended.</p>
    <Link className="block font-semibold text-primary" href="/login">Back to login</Link>
  </div>;

  const action = verifyingSignup ? "Verify and create account" : isSignup ? "Send verification code"
    : forgot ? "Send reset code" : reset ? "Save new password" : "Log in";
  return (
    <div className={styles.form}>
      <div className={showCredentials ? styles.intro : undefined}>
        {mode !== "login" && <p className={`${styles.eyebrow} mb-1 text-xs font-semibold text-primary`}>
          {isSignup ? "CREATE YOUR ACCOUNT" : "ACCOUNT RECOVERY"}
        </p>}

        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px] sm:leading-8">
          {verifyingSignup ? "Verify your email" : isSignup ? "Join ChessBuddy" : forgot ? "Forgot password?" : reset ? "Reset password" : "Welcome back"}
        </h1>

        <p className={`${styles.description} mt-1 text-[13px] leading-[18px] text-foreground/55`}>
          {verifyingSignup ? "Enter the six-digit code from ChessBuddy." : forgot ? "Enter your account email to get a six-digit code. You can also use it to set your first password after Google sign-in."
            : reset ? "Enter your six-digit code and choose a password with at least 8 characters." : isSignup
            ? "Create an account and start improving your chess."
            : "Log in to continue your chess journey."}
        </p>
      </div>

      {showCredentials &&
        <GoogleAuth mode={mode} status={google} embedded={!!onSuccess} disabled={isLoading} />}
      <form onSubmit={handleSubmit} noValidate>
        <fieldset disabled={isLoading} className={`min-w-0 ${showCredentials ? styles.credentials : ""}`}>
        {isSignup && !codeRequested && (
          <div>
            <label htmlFor="username" className={labelClass}>
              Username
            </label>

            <input
              id="username"
              type="text"
              autoComplete="username"
              placeholder="Choose a username"
              value={values.username}
              onChange={(event) => updateField("username", event.target.value)}
              className={inputClass}
              aria-invalid={Boolean(errors.username)}
            />

            {errors.username && (
              <p className="mt-1.5 text-xs text-red-500">{errors.username}</p>
            )}
          </div>
        )}

        {!codeRequested && <div>
          <label htmlFor="email" className={labelClass}>
            Email address
          </label>

          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={(event) => updateField("email", event.target.value)}
            className={inputClass}
            aria-invalid={Boolean(errors.email)}
          />

          {errors.email && (
            <p className="mt-1.5 text-xs text-red-500">{errors.email}</p>
          )}
        </div>}

        {(verifyingSignup || reset) && <div className="space-y-3">
          {codeRequested && <p role="status" className="wrap-anywhere text-sm text-muted">
            {isSignup
              ? "Code sent to " + values.email.trim() + ". It expires in 2 minutes."
              : "If " + values.email.trim() + " is registered, check your inbox for a code. It expires in 10 minutes."}
          </p>}
          <div>
            <label htmlFor="otp" className={labelClass}>{reset ? "Reset code" : "Verification code"}</label>
            <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              className={inputClass + " tracking-widest"} value={values.otp} aria-invalid={Boolean(errors.otp)}
              onChange={event => updateField("otp", event.target.value.replace(/\D/g, ""))} />
            {errors.otp && <p className="mt-1.5 text-xs text-red-500">{errors.otp}</p>}
          </div>
          {codeRequested && <div className="flex justify-between text-sm font-semibold text-primary">
            <button type="button" disabled={waitingToResend} className="cursor-pointer disabled:cursor-not-allowed disabled:text-muted" onClick={sendCode}>
              {resendIn ? "Resend in " + resendIn + "s" : "Resend code"}
            </button>
            <button type="button" className="cursor-pointer disabled:cursor-not-allowed" onClick={editDetails}>{isSignup ? "Edit details" : "Change email"}</button>
          </div>}
        </div>}

        {!forgot && !verifyingSignup && <div>
          <label htmlFor="password" className={labelClass}>
            {reset ? "New password" : "Password"}
          </label>

          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isSignup || reset ? "new-password" : "current-password"}
              placeholder="Enter your password"
              value={values.password}
              onChange={(event) => updateField("password", event.target.value)}
              className={`${inputClass} pr-12`}
              aria-invalid={Boolean(errors.password)}
            />

            <button
              type="button"
              onClick={() => setShowPassword((previous) => !previous)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center text-foreground/45 transition hover:text-foreground disabled:cursor-not-allowed"
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>

          {errors.password && (
            <p className="mt-1.5 text-xs text-red-500">{errors.password}</p>
          )}
        </div>}

        {((isSignup && !codeRequested) || reset) && (
          <div>
            <label htmlFor="confirmPassword" className={labelClass}>
              Confirm password
            </label>

            <div className="relative">
              <input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={values.confirmPassword}
                onChange={(event) =>
                  updateField("confirmPassword", event.target.value)
                }
                className={`${inputClass} pr-12`}
                aria-invalid={Boolean(errors.confirmPassword)}
              />

              <button
                type="button"
                onClick={() => setShowConfirmPassword((previous) => !previous)}
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                aria-pressed={showConfirmPassword}
                className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center text-foreground/45 transition hover:text-foreground disabled:cursor-not-allowed"
              >
                {showConfirmPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>

            {errors.confirmPassword && (
              <p className="mt-1.5 text-xs text-red-500">
                {errors.confirmPassword}
              </p>
            )}
          </div>
        )}

        {mode === "login" && <Link href="/forgot-password" onClick={event => event.currentTarget.closest("dialog")?.close()}
          className="block text-right text-sm font-semibold text-primary">Forgot password?</Link>}
        </fieldset>
        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-600 dark:text-red-400"
          >
            {serverError}
          </div>
        )}

        <AuthSubmitButton disabled={isLoading}>
          {isLoading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Please wait…
            </>
          ) : action}
        </AuthSubmitButton>
      </form>

      {forgot || reset ? <div className="text-center text-sm font-semibold text-primary">
        {mode === "reset" && <Link href="/forgot-password" className="mb-3 block">Request a new code</Link>}
        {mode === "forgot" && <p className="mb-3 font-normal text-muted">
          Haven’t signed up? You won’t receive a code.{" "}
          <Link href="/signup" className="font-semibold text-primary">Create an account</Link>
        </p>}
        <Link href="/login">Back to login</Link>
      </div> : <div className="text-center text-sm text-foreground/55">
        {isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
        {onSwitch ? <button type="button" className="cursor-pointer font-semibold text-primary hover:underline" onClick={() => onSwitch(isSignup ? "login" : "signup")}>
          {isSignup ? "Log in" : "Sign up"}
        </button> : <button type="button"
          onClick={() => location.assign((isSignup ? "/login" : "/signup") + location.search)}
          className="cursor-pointer font-semibold text-primary hover:underline"
        >
          {isSignup ? "Log in" : "Sign up"}
        </button>}
      </div>}
      {!forgot && !reset && !onSuccess && <button type="button" onClick={enterGuest} disabled={isLoading}
        className={`${styles.guest} w-full cursor-pointer rounded-xl border border-border px-4 py-1.5 text-sm font-semibold hover:bg-surface-elevated disabled:cursor-not-allowed`}>
        Continue as Guest
      </button>}

      <p className="text-center text-xs leading-4 text-foreground/40">
        By continuing, you agree to use ChessBuddy responsibly and respectfully.
      </p>
    </div>
  );
}
function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="m3 3 18 18" />
      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
      <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15.5 15.5 0 0 1-3 3.8" />
      <path d="M6.2 6.2C3.5 8.1 2 12 2 12s3.6 7 10 7a10.8 10.8 0 0 0 4-.8" />
    </svg>
  );
}
