"use client";

import { guestSession, playerStorage } from "@/app/playerStorage";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { useGuest } from "./guest/GuestProvider";
import { useAccess } from "../AccessSession";
import { levels } from "./puzzles/village";
import { buddyNames } from "../buddyChat";
import { allowed, type Overlay } from "@/lib/developer";
import { useTheme, loadRewardProgress } from "../useTheme";
import type { Focus } from "@/lib/learnTraining";

import { buddyKey as key } from "../freePreferences";
let temporary: string | undefined;

export type LessonComparison = { exerciseId: string; played: string };
export type LearnQuestion = LessonComparison | { trainingFocus: Focus };
export type AskLearnQuestion = (question: string, context: LearnQuestion) => void;
export const BuddyQuestionContext = createContext<RefObject<AskLearnQuestion | null> | null>(null);

export function useAskLearnQuestion(): AskLearnQuestion {
  const chat = useContext(BuddyQuestionContext);
  const { guest, prompt } = useGuest();
  return (question, context) => {
    if (guest) prompt("coach");
    else chat?.current?.(question, context);
  };
}

export function availableBuddy(name: string, completed = 0, hasFullAccess = false, settings?: Overlay) {
  const available = (buddy: string) => allowed(settings, "buddy-" + buddyNames.findIndex(b => b === buddy),
    buddy !== "The Eternal Pawn" || hasFullAccess || completed >= levels.length);
  return available(name) ? name : buddyNames.find(available) ?? "";
}

export function chatBuddyName(saved: string, completed?: number, preferences?: Overlay) {
  const active = availableBuddy(saved, completed, false, preferences);
  return buddyNames.find(name => name === active) ?? "ToT";
}

function read() {
  if (temporary) return temporary;
  try { return playerStorage.getItem(key) || "ToT"; }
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
  return guestSession || limited === false ? saved : "ToT";
}

export function selectBuddy(name: string) {
  try {
    playerStorage.setItem(key, name);
    temporary = undefined;
  } catch { temporary = name; }
  window.dispatchEvent(new Event(key));
}

export function useBuddyProgress(enabled: boolean) {
  const hasFullAccess = useAccess()?.hasFullAccess ?? false;
  const theme = useTheme();
  const [completed, setCompleted] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!enabled || hasFullAccess) return;
    let active = true;
    loadRewardProgress("reuse")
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
  }, [enabled, hasFullAccess, retry]);

  return { hasFullAccess, completed: theme.completed ?? completed, preferences: theme.preferences, failed: !hasFullAccess && failed, retry: () => { setFailed(false); setRetry(value => value + 1); } };
}
