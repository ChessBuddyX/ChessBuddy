import { reviewManager } from "@/backend/lib/game-review/reviewManager";
import { invalidateDashboard } from "./accountRequests";
import toast from "react-hot-toast";

let channel: BroadcastChannel | undefined;
const listeners = new Set<(gameId: string) => void>();

export function onGameDeleted(listener: (gameId: string) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function forget(gameId: string) {
  invalidateDashboard();
  reviewManager.forgetGame(gameId);
  toast.dismiss("review-" + gameId);
  listeners.forEach(listener => listener(gameId));
}

export function gameDeleted(gameId: string) {
  forget(gameId);
  channel?.postMessage(gameId);
}

export function listenForGameDeletions() {
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel("chessbuddy.deleted-games");
    channel.onmessage = ({ data }) => {
      if (typeof data === "string" && /^[a-f0-9]{24}$/.test(data)) forget(data);
    };
  }
  return () => {
    channel?.close();
    channel = undefined;
  };
}
