"use client";

import { playerStorage } from "@/app/playerStorage";
import { useSyncExternalStore } from "react";

function sizePreference(key: string, min: number, max: number) {
  let sessionSize: number | undefined;

  function read() {
    if (sessionSize !== undefined) return sessionSize;
    try {
      const value = Number(playerStorage.getItem(key));
      if (value >= min && value <= max) return value;
    } catch {
      // Storage is optional.
    }
    return 100;
  }

  function subscribe(notify: () => void) {
    window.addEventListener(key, notify);
    window.addEventListener("storage", notify);
    return () => {
      window.removeEventListener(key, notify);
      window.removeEventListener("storage", notify);
    };
  }

  function set(value: number) {
    const next = Math.min(max, Math.max(min, value));
    try {
      playerStorage.setItem(key, String(next));
      sessionSize = undefined;
    } catch {
      sessionSize = next;
    }
    window.dispatchEvent(new Event(key));
  }

  return { subscribe, read, set };
}

const mascot = sizePreference("chessbuddy.tot.size", 75, 200);
const chatText = sizePreference("chessbuddy.chat.textSize", 90, 150);
export const setToTSize = mascot.set;
export const setChatTextSize = chatText.set;

export function useToTSize() {
  return useSyncExternalStore(mascot.subscribe, mascot.read, () => 100);
}

export function useChatTextSize() {
  return useSyncExternalStore(chatText.subscribe, chatText.read, () => 100);
}
