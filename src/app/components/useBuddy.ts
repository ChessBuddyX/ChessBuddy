"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { levels } from "./puzzles/village";

const key = "chessbuddy.buddy";
let temporary: string | undefined;

export function availableBuddy(name: string, completed = 0) {
  return name === "The Eternal Pawn" && !(completed >= levels.length) ? "ToT" : name;
}

function read() {
  if (temporary) return temporary;
  try { return localStorage.getItem(key) || "ToT"; }
  catch { return "ToT"; }
}

function subscribe(update: () => void) {
  window.addEventListener(key, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(key, update);
    window.removeEventListener("storage", update);
  };
}

export function useBuddy() {
  return useSyncExternalStore(subscribe, read, () => "ToT");
}

export function selectBuddy(name: string) {
  try {
    localStorage.setItem(key, name);
    temporary = undefined;
  } catch { temporary = name; }
  window.dispatchEvent(new Event(key));
}

export function useBuddyProgress(enabled: boolean) {
  const [completed, setCompleted] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch("/api/puzzles/progress?view=themes", { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("Unable to load progress");
        return response.json();
      })
      .then(data => { if (!controller.signal.aborted) setCompleted(data.completedLevels); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [enabled, retry]);

  return { completed, failed, retry: () => { setFailed(false); setRetry(value => value + 1); } };
}
