"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
    loginSchema,
    signupSchema,
} from "@/backend/lib/validations/auth-validation";


type AuthMode = "login" | "signup";

interface FormValues {
    username: string;
    email: string;
    password: string;
    confirmPassword: string;
}

interface AuthFormProps {
    mode: AuthMode;
}

export default function AuthForm({ mode }: AuthFormProps) {
    const router = useRouter();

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
    const [isLoading, setIsLoading] = useState(false);

    const isSignup = mode === "signup";

    function updateField(
        field: keyof FormValues,
        value: string
    ) {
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

    async function handleSubmit(
        event: React.FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        setErrors({});
        setServerError("");

        // Client-side validation
        const validation = isSignup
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
            return;
        }

        setIsLoading(true);

        try {
            const endpoint = isSignup
                ? "/api/auth/signup"
                : "/api/auth/login";

            const payload = isSignup
                ? validation.data
                : validation.data;

            const response = await fetch(endpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok) {
                setServerError(
                    data.message || "Something went wrong. Please try again."
                );
                return;
            }

            const nextPath = new URLSearchParams(
                window.location.search
            ).get("next");

            const safeNextPath =
                nextPath &&
                    nextPath.startsWith("/") &&
                    !nextPath.startsWith("//") &&
                    !nextPath.startsWith("/login") &&
                    !nextPath.startsWith("/signup")
                    ? nextPath
                    : "/";

            router.replace(safeNextPath);
            router.refresh();
        } catch {
            setServerError(
                "Unable to connect. Please check your internet connection."
            );
        } finally {
            setIsLoading(false);
        }
    }

    const inputClass =
        "w-full rounded-xl border border-foreground/15 bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-foreground/35 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10";

    const labelClass =
        "mb-2 block text-sm font-medium text-foreground/80";

    return (
        <div>
            <div className="mb-8">
                <p className="mb-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                    {isSignup
                        ? "CREATE YOUR ACCOUNT"
                        : "WELCOME BACK"}
                </p>

                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                    {isSignup
                        ? "Join Chessmind"
                        : "Welcome back"}
                </h1>

                <p className="mt-3 text-sm leading-6 text-foreground/55">
                    {isSignup
                        ? "Create an account and start improving your chess."
                        : "Log in to continue your chess journey."}
                </p>
            </div>

            <form
                onSubmit={handleSubmit}
                className="space-y-5"
                noValidate
            >
                {isSignup && (
                    <div>
                        <label
                            htmlFor="username"
                            className={labelClass}
                        >
                            Username
                        </label>

                        <input
                            id="username"
                            type="text"
                            autoComplete="username"
                            placeholder="Choose a username"
                            value={values.username}
                            onChange={(event) =>
                                updateField("username", event.target.value)
                            }
                            className={inputClass}
                            aria-invalid={Boolean(errors.username)}
                        />

                        {errors.username && (
                            <p className="mt-1.5 text-xs text-red-500">
                                {errors.username}
                            </p>
                        )}
                    </div>
                )}

                <div>
                    <label
                        htmlFor="email"
                        className={labelClass}
                    >
                        Email address
                    </label>

                    <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={values.email}
                        onChange={(event) =>
                            updateField("email", event.target.value)
                        }
                        className={inputClass}
                        aria-invalid={Boolean(errors.email)}
                    />

                    {errors.email && (
                        <p className="mt-1.5 text-xs text-red-500">
                            {errors.email}
                        </p>
                    )}
                </div>

                <div>
    <label htmlFor="password" className={labelClass}>
        Password
    </label>

    <div className="relative">
        <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isSignup ? "new-password" : "current-password"}
            placeholder="Enter your password"
            value={values.password}
            onChange={(event) =>
                updateField("password", event.target.value)
            }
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
            {showPassword ? (
                <EyeOffIcon />
            ) : (
                <EyeIcon />
            )}
        </button>
    </div>

    {errors.password && (
        <p className="mt-1.5 text-xs text-red-500">
            {errors.password}
        </p>
    )}
</div>

                {isSignup && (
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
            onClick={() =>
                setShowConfirmPassword((previous) => !previous)
            }
            aria-label={
                showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
            }
            aria-pressed={showConfirmPassword}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-foreground/45 transition hover:text-foreground"
        >
            {showConfirmPassword ? (
                <EyeOffIcon />
            ) : (
                <EyeIcon />
            )}
        </button>
    </div>

    {errors.confirmPassword && (
        <p className="mt-1.5 text-xs text-red-500">
            {errors.confirmPassword}
        </p>
    )}
</div>
                )}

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
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isLoading ? (
                        <>
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                            {isSignup
                                ? "Creating account..."
                                : "Logging in..."}
                        </>
                    ) : (
                        isSignup
                            ? "Create account"
                            : "Log in"
                    )}
                </button>
            </form>

            <div className="mt-7 text-center text-sm text-foreground/55">
                {isSignup
                    ? "Already have an account?"
                    : "Don't have an account?"}

                {" "}

                <Link
                    href={isSignup ? "/login" : "/signup"}
                    className="font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                >
                    {isSignup ? "Log in" : "Sign up"}
                </Link>
            </div>

            <p className="mt-8 text-center text-xs leading-5 text-foreground/40">
                By continuing, you agree to use Chessmind responsibly
                and respectfully.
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