"use client";

import { playerStorage } from "@/app/playerStorage";
import { useSyncExternalStore } from "react";

const key = "chessbuddy.tot.size";
let sessionSize: number | undefined;

function read() {
  if (sessionSize !== undefined) return sessionSize;
  try {
    const value = Number(playerStorage.getItem(key));
    if (value >= 75 && value <= 200) return value;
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

export function useToTSize() {
  return useSyncExternalStore(subscribe, read, () => 100);
}

export function setToTSize(value: number) {
  try {
    playerStorage.setItem(key, String(value));
    sessionSize = undefined;
  } catch {
    sessionSize = value;
  }
  window.dispatchEvent(new Event(key));
}
