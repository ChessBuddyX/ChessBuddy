"use client";

import { apiFetch } from "@/app/clientRequests";
import Link from "next/link";
import { useState } from "react";
import { authDestination, guestCookie, guestDestination } from "@/lib/guest";

import {
  loginSchema,
  signupSchema,
  emailSchema,
  resetSchema,
} from "@/backend/lib/validations/auth-validation";

type AuthMode = "login" | "signup" | "forgot" | "reset";

interface FormValues {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

interface AuthFormProps {
  mode: AuthMode;
  onSuccess?: () => void;
  onSwitch?: (mode: "login" | "signup") => void;
}

export default function AuthForm({ mode, onSuccess, onSwitch }: AuthFormProps) {
  function destination() {
    return authDestination(new URLSearchParams(window.location.search).get("next"));
  }
  function enterGuest() {
    document.cookie = guestCookie + "=1; Path=/; SameSite=Lax";
    const next = destination();
    window.location.replace(guestDestination(new URL(next, location.origin).pathname) && next !== "/" ? next : "/dashboard");
  }

  const [values, setValues] = useState<FormValues>({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  // Visible state for password and confirm password fields
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isLoading = submitting;

  const isSignup = mode === "signup";
  const forgot = mode === "forgot";
  const reset = mode === "reset";
  const [verifying, setVerifying] = useState(false);
  const [otp, setOtp] = useState("");
  const [done, setDone] = useState(false);
  const [notice, setNotice] = useState("");

  async function sendCode() {
    setSubmitting(true);
    setServerError("");
    try {
      const response = await apiFetch("/api/auth/send-otp", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email }),
      });
      if (!response.ok) {
        setServerError((await response.json()).message || "Unable to send a code.");
        return;
      }
      setOtp("");
      setVerifying(true);
      setNotice("Code sent to " + values.email.trim() + ". It expires in 2 minutes.");
    } catch {
      setServerError("Unable to send the code. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function updateField(field: keyof FormValues, value: string) {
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
      : reset ? resetSchema.safeParse({ ...values, token: new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "" })
      : isSignup
      ? signupSchema.safeParse(values)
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
      if (fieldErrors.token) setServerError(fieldErrors.token);
      return;
    }

    if (isSignup && !verifying) return sendCode();
    if (verifying && !/^\d{6}$/.test(otp)) {
      setServerError("Enter the six-digit code from your email.");
      return;
    }
    setSubmitting(true);

    try {
      const endpoint = "/api/auth/" + (forgot || reset ? mode + "-password" : mode);
      const payload = isSignup ? { ...validation.data, otp } : validation.data;

      const response = await apiFetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        setServerError(
          data.message || "Something went wrong. Please try again.",
        );
        return;
      }

      if (forgot || reset) {
        if (reset) window.history.replaceState(null, "", "/reset-password");
        setValues({ username: "", password: "", confirmPassword: "", email: "" });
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
    "w-full rounded-xl border border-foreground/15 bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-foreground/35 focus:border-primary focus:ring-2 focus:ring-primary/10";

  const labelClass = "mb-2 block text-sm font-medium text-foreground/80";

  if (done) return <div role="status" className="space-y-5">
    <h1 className="text-3xl font-bold">{forgot ? "Check your email" : "Password updated"}</h1>
    <p className="text-sm text-muted">{forgot
      ? "If that email belongs to a ChessBuddy account, a reset link will arrive shortly. It expires in 10 minutes."
      : "Sign in with your new password. Your previous sessions have ended."}</p>
    {forgot && <button className="block text-primary" onClick={() => setDone(false)}>Try another email</button>}
    <Link className="block font-semibold text-primary" href="/login">Back to login</Link>
  </div>;

  const action = verifying ? "Verify and create account" : isSignup ? "Send verification code"
    : forgot ? "Send reset link" : reset ? "Save new password" : "Log in";
  return (
    <div>
      <div className="mb-8">
        <p className="mb-3 text-sm font-medium text-primary">
          {isSignup ? "CREATE YOUR ACCOUNT" : forgot || reset ? "ACCOUNT RECOVERY" : "WELCOME BACK"}
        </p>

        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {verifying ? "Verify your email" : isSignup ? "Join ChessBuddy" : forgot ? "Forgot password?" : reset ? "Reset password" : "Welcome back"}
        </h1>

        <p className="mt-3 text-sm leading-6 text-foreground/55">
          {verifying ? "Enter the six-digit code from ChessBuddy." : forgot ? "Enter your account email to get a password reset link."
            : reset ? "Choose a new password with at least 8 characters." : isSignup
            ? "Create an account and start improving your chess."
            : "Log in to continue your chess journey."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {verifying ? <div className="space-y-3">
          <p role="status" className="break-words text-sm text-muted">{notice}</p>
          <label htmlFor="otp" className={labelClass}>Verification code</label>
          <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            className={inputClass + " tracking-widest"} value={otp}
            onChange={event => { setOtp(event.target.value.replace(/\D/g, "")); setServerError(""); }} />
          <div className="flex justify-between text-sm font-semibold text-primary">
            <button type="button" disabled={isLoading} onClick={sendCode}>Resend code</button>
            <button type="button" disabled={isLoading} onClick={() => { setVerifying(false); setServerError(""); }}>Edit details</button>
          </div>
        </div> : <fieldset disabled={isLoading} className="space-y-5">
        {isSignup && (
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

        {!reset && <div>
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

        {!forgot && <div>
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
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-foreground/45 transition hover:text-foreground"
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>

          {errors.password && (
            <p className="mt-1.5 text-xs text-red-500">{errors.password}</p>
          )}
        </div>}

        {(isSignup || reset) && (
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
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-foreground/45 transition hover:text-foreground"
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
        </fieldset>}
        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-600 dark:text-red-400"
          >
            {serverError}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Please wait…
            </>
          ) : action}
        </button>
      </form>

      {forgot || reset ? <div className="mt-7 text-center text-sm font-semibold text-primary">
        {reset && <Link href="/forgot-password" className="mb-3 block">Request a new link</Link>}
        <Link href="/login">Back to login</Link>
      </div> : <div className="mt-7 text-center text-sm text-foreground/55">
        {isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
        {onSwitch ? <button type="button" className="font-semibold text-primary hover:underline" onClick={() => onSwitch(isSignup ? "login" : "signup")}>
          {isSignup ? "Log in" : "Sign up"}
        </button> : <button type="button"
          onClick={() => location.assign((isSignup ? "/login" : "/signup") + location.search)}
          className="font-semibold text-primary hover:underline"
        >
          {isSignup ? "Log in" : "Sign up"}
        </button>}
      </div>}
      {!forgot && !reset && !onSuccess && <button type="button" onClick={enterGuest} disabled={isLoading}
        className="mt-5 w-full rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-surface-elevated">
        Continue as Guest
      </button>}

      <p className="mt-8 text-center text-xs leading-5 text-foreground/40">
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
