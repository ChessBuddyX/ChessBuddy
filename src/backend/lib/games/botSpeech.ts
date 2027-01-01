import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { Schema, model, models, type Model } from "mongoose";
import { bots } from "@/lib/bots";
import { voicePacks } from "@/lib/customBots";
import { connectDB } from "../mongodb";

const voices: Record<string, string> = {
  inkadori: "TX3LPaxmHKxFdv7VOQHJ", // Liam
  clawgisaki: "cgSgspJ2msm6clMCkdW9", // Jessica
  fushigill: "onwK4e9ZLuTAKqWW03F9", // Daniel
  flowjo: "JBFqnCBsd6RMkjVDRZzb", // George
  spikuna: "pNInz6obpgDQGcFmaJgB", // Adam
};
const modelId = "eleven_flash_v2_5";
type Clip = { _id: string; audio: Buffer };
const clips = (models.BotSpeech as Model<Clip> | undefined) ?? model<Clip>("BotSpeech",
  new Schema<Clip>({ _id: String, audio: { type: Buffer, required: true } }, { versionKey: false }));

const pending = new Map<string, Promise<Buffer>>();

async function load(key: string, voice: string, text: string) {
  await connectDB();
  const cached = await clips.findById(key);
  if (cached) return cached.audio;
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("Speech is unavailable");
  const client = new ElevenLabsClient({ apiKey });
  const stream = await client.textToSpeech.convert(voice, {
    text, modelId, outputFormat: "mp3_44100_128",
  }, { maxRetries: 0, timeoutInSeconds: 12 });
  const audio = Buffer.from(await new Response(stream).arrayBuffer());
  if (!audio.length) throw new Error("Empty speech response");
  await clips.updateOne({ _id: key }, { $setOnInsert: { audio } }, { upsert: true });
  return audio;
}

// Coalesce simultaneous requests for the same line, including across players.
export function botSpeech(bot: number, text: string) {
  return speech(voices[bots[bot].id], text);
}

export function customBotSpeech(index: number, text: string) {
  return speech(voicePacks[index].id, text);
}

function speech(voice: string, text: string) {
  const key = [modelId, voice, text].join("/");
  const running = pending.get(key);
  if (running) return running;
  const request = load(key, voice, text).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
