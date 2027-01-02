"use client";

import { apiFetch } from "@/app/clientRequests";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Fingerprint, ShieldCheck } from "lucide-react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import DeveloperConsole from "@/app/test/dev/DeveloperConsole";

const endpoint = "/api/dev/session";

async function send(body: object) {
  const response = await apiFetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" },
    cache: "no-store", body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Verification failed.");
  return data;
}

export function VerifyDeveloper({ username, registered, rpID, unscoped }: {
  username: string; registered: boolean; rpID: string; unscoped: boolean;
}) {
  const [added, setAdded] = useState(false);
  const [ready, setReady] = useState(registered);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    try {
      if (!window.PublicKeyCredential || !window.isSecureContext) {
        throw new Error("Use a browser that supports passkeys on HTTPS or localhost.");
      }
      const { register, options } = await send({
        action: "begin", password: fields.get("password"), code: fields.get("code") ?? undefined,
      });
      const response = register
        ? await startRegistration({ optionsJSON: options })
        : await startAuthentication({ optionsJSON: options });
      const result = await send({ action: "finish", response });
      form.reset();
      if (result.registered) { setAdded(true); setReady(true); }
      else window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to verify access. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="grid min-h-dvh place-items-center p-5">
    <form onSubmit={verify} className="neo-form grid w-full max-w-md gap-5 text-sm shadow-(--neo-raised)">
      <div className="flex items-center gap-2 font-semibold text-purple"><ShieldCheck size={19} /> Developer Console</div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{ready ? "Verify your identity" : "Set up a passkey"}</h1>
        <p className="text-muted">Signed in as <strong className="text-foreground">{username}</strong> on <strong>{rpID}</strong>.
          {" "}{ready ? "Confirm your password and passkey to unlock the console for 15 minutes."
            : "Run this command in your trusted project terminal to get a one-time setup code."}</p>
        {!ready && <code className="block rounded-lg bg-background p-3 break-all">npm run dev:enroll -- {username} {rpID}</code>}
        {added && ready && <p role="status" className="text-green">Passkey registered. Sign in with it to continue.</p>}
      </div>
      <input type="hidden" autoComplete="username" value={username} />
      <label className="grid gap-2">Account password
        <input type="password" autoComplete="current-password" name="password" required maxLength={128}
          className="rounded-lg bg-background p-3" />
      </label>
      {!ready && <label className="grid gap-2">Setup code
        <input type="text" name="code" autoComplete="off" spellCheck={false} required maxLength={64}
          className="rounded-lg bg-background p-3 font-mono" />
      </label>}
      {error && <p role="alert" className="text-rose-400">{error}</p>}
      <button disabled={busy} className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary p-3 font-semibold text-primary-foreground disabled:opacity-60">
        <Fingerprint size={18} />{busy ? "Verifying…" : ready ? "Unlock with passkey" : "Register passkey"}
      </button>
      {(registered || unscoped || added) && <button type="button" disabled={busy}
        className="cursor-pointer text-purple" onClick={() => { setError(""); setReady(!ready); }}>
        {ready ? "Add another passkey" : "Use an existing passkey"}
      </button>}
      <Link href="/settings" className="flex items-center justify-center gap-2 text-muted"><ArrowLeft size={16} /> Back to settings</Link>
    </form>
  </main>;
}

export function ConsoleSession({ expiresAt, users }: { expiresAt: number; users: boolean }) {
  const [locked, setLocked] = useState(false);
  const [lockFailed, setLockFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      if (document.hidden) return;
      try {
        const response = await apiFetch(endpoint, { cache: "no-store", signal: controller.signal });
        if (response.ok && (await response.json()).expiresAt === expiresAt) return;
      } catch { /* Hide the console if the session cannot be confirmed. */ }
      if (!controller.signal.aborted) setLocked(true);
    }
    const timeout = setTimeout(() => setLocked(true), Math.max(0, expiresAt - Date.now()));
    const poll = setInterval(check, 60_000);
    const onRestore = (event: PageTransitionEvent) => { if (event.persisted) void check(); };
    void check();
    window.addEventListener("pageshow", onRestore);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timeout);
      clearInterval(poll);
      controller.abort();
      window.removeEventListener("pageshow", onRestore);
      document.removeEventListener("visibilitychange", check);
    };
  }, [expiresAt]);

  async function lock() {
    setLocked(true);
    setLockFailed(false);
    try {
      await send({ action: "lock" });
      window.location.replace("/settings");
    } catch {
      setLockFailed(true);
    }
  }
  if (locked) return <main className="m-auto grid gap-4 p-6 text-center">
    <h1 className="text-xl font-semibold">{lockFailed ? "Server lock unconfirmed" : "Developer console locked"}</h1>
    {lockFailed ? <>
      <p role="alert">Your session may still be active. Retry or sign out.</p>
      <button className="cursor-pointer text-primary" onClick={lock}>Retry lock</button>
    </> : <button className="cursor-pointer text-primary" onClick={() => window.location.reload()}>Check access again</button>}
    <Link href="/settings">Back to settings</Link>
  </main>;
  return <DeveloperConsole lock={lock} users={users} />;
}
