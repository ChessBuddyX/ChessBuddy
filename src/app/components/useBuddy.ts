"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useAccess } from "../AccessSession";
import { levels } from "./puzzles/village";
import { loadRewardProgress } from "../useTheme";

import { buddyKey as key } from "../freePreferences";
let temporary: string | undefined;

export function availableBuddy(name: string, completed = 0, isMember = false) {
  return name === "The Eternal Pawn" && !isMember && !(completed >= levels.length) ? "ToT" : name;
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
  const saved = useSyncExternalStore(subscribe, read, () => "ToT");
  const limited = useAccess()?.limited;
  useEffect(() => {
    if (limited && saved !== "ToT") selectBuddy("ToT");
  }, [limited, saved]);
  return limited === false ? saved : "ToT";
}

export function selectBuddy(name: string) {
  try {
    localStorage.setItem(key, name);
    temporary = undefined;
  } catch { temporary = name; }
  window.dispatchEvent(new Event(key));
}

export function useBuddyProgress(enabled: boolean) {
  const isMember = useAccess()?.isMember;
  const [completed, setCompleted] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!enabled || isMember !== false) return;
    let active = true;
    loadRewardProgress()
      .then(levels => {
        if (!active) return;
        setCompleted(levels);
        setFailed(false);
      })
      .catch(() => {
        if (!active) return;
        setCompleted(undefined);
        setFailed(true);
      });
    return () => { active = false; };
  }, [enabled, isMember, retry]);

  return { completed, isMember, failed: !isMember && failed, retry: () => { setFailed(false); setRetry(value => value + 1); } };
}
