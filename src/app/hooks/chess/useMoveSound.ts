"use client";

import { Chess } from "chess.js";
import { useEffect, useRef } from "react";

const clips = ["move-self", "capture", "notify"] as const;
type Clip = typeof clips[number];
let audio: AudioContext | undefined;
let pendingStart: ((ctx: AudioContext) => void) | undefined;
const buffers = new Map<Clip, Promise<AudioBuffer>>();

function load(ctx: AudioContext, clip: Clip) {
  const cached = buffers.get(clip);
  if (cached) return cached;
  const buffer = fetch("/sounds/board/" + clip + ".mp3")
    .then(response => {
      if (!response.ok) throw new Error("Board sound unavailable");
      return response.arrayBuffer();
    })
    .then(bytes => ctx.decodeAudioData(bytes));
  buffers.set(clip, buffer);
  buffer.catch(() => buffers.delete(clip));
  return buffer;
}

// Unlock playback on the first gesture, including when starting a game as Black.
export function useBoardAudio() {
  useEffect(() => {
    if (!window.AudioContext) return;
    function activate() {
      try {
        if (!audio || audio.state === "closed") {
          const ctx = audio = new AudioContext({ latencyHint: "interactive" });
          buffers.clear();
          clips.forEach(clip => load(ctx, clip));
        }
        if (audio.state !== "running") void audio.resume().catch(() => {});
        pendingStart?.(audio);
      } catch {
        // Restricted browsers can still play chess without audio.
      }
    }
    const events = ["pointerdown", "pointerup", "keydown"];
    events.forEach(event => window.addEventListener(event, activate, true));
    return () => events.forEach(event => window.removeEventListener(event, activate, true));
  }, []);
}

// Direct links may need to wait for the first browser gesture.
export function useGameStartSound(gameId: string | undefined) {
  useEffect(() => {
    if (!gameId) return;
    let stale = false;
    function play(ctx: AudioContext) {
      if (pendingStart === play) pendingStart = undefined;
      load(ctx, "notify").then(buffer => {
        if (stale || document.hidden) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start();
      }).catch(() => {});
    }
    if (audio && audio.state !== "closed") play(audio);
    else pendingStart = play;
    return () => {
      stale = true;
      if (pendingStart === play) pendingStart = undefined;
    };
  }, [gameId]);
}

// Accept only a single legal move, so loading, flipping or jumping stays quiet.
export function moveSound(before: string, after: string): Clip | undefined {
  const [placement, turn] = after.split(" ");
  if (before.split(" ")[1] === turn) return;
  try {
    const move = new Chess(before).moves({ verbose: true })
      .find(candidate => candidate.after.startsWith(placement + " " + turn + " "));
    if (!move) return;
    if (move.promotion || /[+#]$/.test(move.san)) return "notify";
    return move.captured ? "capture" : "move-self";
  } catch {
    return;
  }
}

export function useMoveSound(position: string, enabled = true) {
  const previous = useRef(position);
  useEffect(() => {
    const before = previous.current;
    previous.current = position;
    const ctx = audio;
    if (!enabled || before === position || document.hidden || !ctx) return;
    const clip = moveSound(before, position);
    if (!clip) return;
    let stale = false;
    load(ctx, clip).then(buffer => {
      if (stale || document.hidden || ctx.state !== "running") return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    }).catch(() => {});
    return () => { stale = true; };
  }, [position, enabled]);
}
