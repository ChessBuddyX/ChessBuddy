"use client";

import { playerStorage } from "./playerStorage";
import { useSyncExternalStore } from "react";
import { z } from "zod";
import type { GameMetadata, GameSource } from "@/types/chess/game";
import { useAccess } from "./AccessSession";

export const sites = ["Chess.com", "Lichess"] as const;
const savedAccounts = z.partialRecord(z.enum(sites), z.object({
  name: z.string().max(50),
  sample: z.literal(false),
  ratings: z.record(z.string(), z.number()),
  hidden: z.array(z.string()),
}));

export const accountsKey = (username: string) => "chessbuddy.profile." + username + ".accounts";
export const accountsChanged = "chessbuddy.accountsChanged";

export function readAccounts(key: string): z.infer<typeof savedAccounts> {
  try { return savedAccounts.parse(JSON.parse(playerStorage.getItem(key) ?? "{}")); }
  catch { return {}; }
}

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(accountsChanged, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(accountsChanged, notify);
  };
}

export function useChessComName() {
  const username = useAccess()?.username;
  return useSyncExternalStore(subscribe,
    () => username ? readAccounts(accountsKey(username))["Chess.com"]?.name : undefined,
    () => undefined);
}

type Participants = {
  source?: GameSource;
  playerColor?: "white" | "black";
  metadata?: Pick<GameMetadata, "white" | "black">;
};

// Older imports stored the searched player's color. Only computer games
// have a trusted playerColor independent of the linked Chess.com profile.
export function detectSide(game: Participants | undefined, profileName?: string) {
  if (game?.source === "bot") return game.playerColor;
  if (!game?.metadata) return;
  const name = profileName?.trim().toLowerCase();
  if (!name) return;
  const white = game.metadata.white?.trim().toLowerCase() === name;
  const black = game.metadata.black?.trim().toLowerCase() === name;
  if (white !== black) return white ? "white" : "black";
}
