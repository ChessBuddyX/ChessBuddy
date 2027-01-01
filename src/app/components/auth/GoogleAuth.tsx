import Link from "next/link";
import { memo } from "react";
import AuthSubmitButton from "./AuthSubmitButton";
import styles from "./Auth.module.css";

export const GoogleAuth = memo(function GoogleAuth({ mode, embedded, status, disabled }: {
  mode: "login" | "signup"; embedded: boolean; status?: string; disabled: boolean;
}) {
  const error = status === "cancelled" ? "Google sign-in was cancelled. You can try again."
    : status === "expired" ? "Your sign-in expired. Please try again."
    : status === "failed" ? "Google sign-in didn’t finish. Try again or use your email." : "";
  return <div className={styles.google}>
    {error && <p role="alert" className="text-sm text-foreground">{error}</p>}
    <form method="post" action="/api/auth/google" onSubmit={event => {
      const form = event.currentTarget;
      const next = embedded ? location.pathname + location.search + location.hash
        : new URLSearchParams(location.search).get("next") || "/dashboard";
      form.querySelector<HTMLInputElement>('[name="next"]')!.value = next;
      form.querySelector<HTMLInputElement>('[name="timeZone"]')!.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
    }}>
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="next" />
      <input type="hidden" name="timeZone" />
      <AuthSubmitButton disabled={disabled}>
        <GoogleIcon />{mode === "signup" ? "Sign up with Google" : "Sign in with Google"}
      </AuthSubmitButton>
    </form>
    <div className={`${styles.divider} flex items-center gap-3 text-xs text-muted`}>
      <span className="h-px flex-1 bg-border" />or continue with email<span className="h-px flex-1 bg-border" />
    </div>
  </div>;
});

export function ConfirmGoogleEmail({ retry }: { retry: boolean }) {
  return <form action="/api/auth/callback/google" method="post" className="space-y-5">
    <h1 className="text-3xl font-bold">Verify your email</h1>
    <p className="text-sm text-muted">Enter the six-digit code sent to your Google account’s email address. It expires in two minutes.</p>
    <label className="block text-sm font-medium">Verification code
      <input name="otp" required inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" maxLength={6}
        className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 tracking-widest" />
    </label>
    {retry && <p role="alert" className="text-sm text-red-500">Incorrect or expired code. Try again or restart sign-in.</p>}
    <AuthSubmitButton>Verify and continue</AuthSubmitButton>
    <Link className="block text-center text-sm font-semibold text-primary" href="/login">Restart sign-in</Link>
  </form>;
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" className="size-5 shrink-0 rounded-full bg-white p-0.5" viewBox="0 0 24 24" fill="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}
