import { simulationCookie } from "@/lib/developer";

// Capture the scope for the document so a tab leaving a simulation cannot
// accidentally save its last selections into the normal player's preferences.
export const simulationKey = typeof document === "undefined" ? "" :
  document.cookie.split("; ").find(pair => pair.startsWith(simulationCookie + "="))?.split("=")[1] ?? "";
export const playerKey = (key: string) => simulationKey ? "simulation." + simulationKey + "." + key : key;
export const playerStorage = {
  getItem(key: string) { return localStorage.getItem(playerKey(key)); },
  setItem(key: string, value: string) { localStorage.setItem(playerKey(key), value); },
  removeItem(key: string) { localStorage.removeItem(playerKey(key)); },
};
