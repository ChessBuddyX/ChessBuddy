import { z } from "zod";
import { forest } from "./forest/cast";

// Saved profiles store the position in this list. Keep existing slots stable.
export const voicePacks = [
  { name: "Will", style: "Optimistic", id: "bIHbv24MWmeRgasZH58o", sample: "8caf8f3d-ad29-4980-af41-53f20c72d7a4" },
  { name: "Bella", style: "Warm", id: "hpp4J3VqNfWAUOO0d1Us", sample: "dab0f5ba-3aa4-48a8-9fad-f138fea1126d" },
  { name: "River", style: "Relaxed", id: "SAz9YHcvj6GT2YYXdXww", sample: "e6c95f0b-2227-491a-b3d7-2249240decb7" },
  { name: "Lily", style: "Velvety", id: "pFZP5JQG7iQjIQuC4Bku", sample: "89b68b35-b3dd-4348-a84a-a3c13a3c2b30" },
  { name: "Harry", style: "Fierce", id: "SOYHLrjzK2X1ezoPC6cr", sample: "86d178f6-f4b6-4e0e-85be-3de19f490794" },
  { name: "Roger", style: "Casual", id: "CwhRBWXzGAHq8TQ4Fs17", sample: "58ee3ff5-f6f2-4628-93b8-e38eb31806b0" },
  { name: "Alice", style: "Clear", id: "Xb7hH8MSUJpSbSDYk0k2", sample: "d10f7534-11f6-41fe-a012-2de1e482d336" },
  { name: "Callum", style: "Husky", id: "N2lVS1w4EtoT3dr4eOWO", sample: "ac833bd8-ffda-4938-9ebc-b0f99ca25481" },
  { name: "Sarah", style: "Reassuring", id: "EXAVITQu4vr4xnSDxMaL", sample: "01a3e33c-6e99-4ee7-8543-ff2216a32186" },
  { name: "Bill", style: "Wise", id: "pqHfZKP75CvOlQylNhV4", sample: "d782b3ff-84ba-4029-848c-acf01285524d" },
] as const;

export function voiceSample(index: number) {
  const voice = voicePacks[index];
  return voice && `https://storage.googleapis.com/eleven-public-prod/premade/voices/${voice.id}/${voice.sample}.mp3`;
}
export const openings = ["Adaptive", "King’s pawn", "Queen’s pawn", "Flank"] as const;
export const traits = ["aggression", "defense", "risk", "trades"] as const;
const percent = z.number().int().min(0).max(100);
export const botId = z.string().regex(/^[a-f0-9]{24}$/);
export const botSettings = z.strictObject({
  name: z.string().trim().min(1, "Give your bot a name.").max(24)
    .regex(/^[\p{L}\p{M}\p{N} ._’'-]+$/u, "Use letters, numbers, spaces or basic punctuation."),
  avatar: z.number().int().min(0).max(forest.length - 1),
  voice: z.number().int().min(-1).max(voicePacks.length - 1),
  rating: z.number().int().min(500).max(3000),
  aggression: percent, defense: percent, risk: percent, trades: percent,
  opening: z.enum(openings),
});
export type BotSettings = z.infer<typeof botSettings>;
export type CustomBot = BotSettings & { id: string };
export const initialBot: BotSettings = {
  name: "", rating: 500, avatar: 0, voice: 0, opening: "Adaptive",
  aggression: 50, defense: 50, risk: 50, trades: 50,
};
export const customAction = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), settings: botSettings }),
  z.strictObject({ action: z.literal("update"), id: botId, settings: botSettings }),
  z.strictObject({ action: z.literal("delete"), id: botId }),
  z.strictObject({ action: z.literal("play"), id: botId }),
]);
