import { simulationCookie } from "@/lib/developer";

import { guestCookie } from "@/lib/guest";

// Pin the storage scope until this tab signs in. A login in another tab
// must never redirect guest preference writes into the player's storage.
export let guestSession = typeof document !== "undefined" && document.cookie.split("; ").includes(guestCookie + "=1");
const temporary = new Map<string, string>();
export function finishGuestSession() {
  guestSession = false;
  temporary.clear();
}

// Capture the scope for the document so a tab leaving a simulation cannot
// accidentally save its last selections into the normal player's preferences.
export const simulationKey = typeof document === "undefined" ? "" :
  document.cookie.split("; ").find(pair => pair.startsWith(simulationCookie + "="))?.split("=")[1] ?? "";
export const playerKey = (key: string) => simulationKey ? "simulation." + simulationKey + "." + key : key;
export const playerStorage = {
  getItem(key: string) { return guestSession ? temporary.get(key) ?? null : localStorage.getItem(playerKey(key)); },
  setItem(key: string, value: string) { if (guestSession) temporary.set(key, value); else localStorage.setItem(playerKey(key), value); },
  removeItem(key: string) { if (guestSession) temporary.delete(key); else localStorage.removeItem(playerKey(key)); },
};
