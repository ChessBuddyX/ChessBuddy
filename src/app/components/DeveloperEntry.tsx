"use client";

import { apiFetch } from "@/app/clientRequests";
import { simulationKey } from "../playerStorage";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAppRouter } from "@/app/useAppRouter";

function checkRole(signal: AbortSignal) {
  return apiFetch("/api/dev/session", { cache: "no-store", signal })
    .then(response => response.ok ? response.json() : null)
    .then(status => !signal.aborted && status?.developer === true)
    .catch(() => false);
}

export function DeveloperShortcut() {
  const path = usePathname();
  const router = useAppRouter();
  useEffect(() => {
    if (simulationKey || ["/login", "/signup", "/forgot-password", "/reset-password", "/dev"].includes(path)) return;
    const controller = new AbortController();
    async function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || !event.ctrlKey || !event.shiftKey || event.altKey ||
          event.metaKey || event.code !== "KeyD") return;
      event.preventDefault();
      if (await checkRole(controller.signal)) router.push("/dev");
    }
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("keydown", shortcut);
      controller.abort();
    };
  }, [path, router]);
  return null;
}

// The initiating tab already has its own destination. Only other tabs reload.
let navigating = false;

export function SimulationBanner() {
  const [role, setRole] = useState("");
  const [error, setError] = useState(false);
  const path = usePathname();
  useEffect(() => {
    const sync = () => {
      const current = document.cookie.split("; ").find(pair => pair.startsWith("cb-simulation="))?.split("=")[1] ?? "";
      if (!navigating && current !== simulationKey) location.reload();
    };
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("cb-scope") : null;
    if (channel) channel.onmessage = sync;
    const controller = new AbortController();
    async function check() {
      sync();
      if (!simulationKey) return;
      try {
        const response = await apiFetch("/api/dev/simulation", { signal: controller.signal, cache: "no-store" });
        const result = await response.json();
        if (!controller.signal.aborted) setRole(result.role ?? "Expired");
      } catch { if (!controller.signal.aborted) setRole("Unavailable"); }
    }
    void check();
    const interval = simulationKey ? setInterval(check, 15000) : undefined;
    return () => {
      controller.abort();
      clearInterval(interval);
      channel?.close();
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  if (!role) return null;
  return <aside role="status" className="fixed inset-x-0 bottom-0 z-[9999] flex flex-wrap items-center justify-center gap-3 bg-primary p-2 text-xs font-semibold text-primary-foreground">
    Simulation · {role}{role === "Guest" && " (local play)"}
    {path !== "/dev" && <a href="/dev" className="underline">Simulation tools</a>}
    <button className="cursor-pointer rounded border px-3 py-1" onClick={async () => {
      try {
        const response = await apiFetch("/api/dev/simulation", { method: "POST" });
        if (!response.ok) throw new Error();
        notifyScopeChange();
        location.replace("/dev#account-simulation");
      } catch { setError(true); }
    }}>Exit simulation</button>
    {error && <span role="alert">Could not exit. Try again.</span>}
  </aside>;
}

export function notifyScopeChange() {
  navigating = true;
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("cb-scope");
  channel.postMessage("changed");
  channel.close();
}
