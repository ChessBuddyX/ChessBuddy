"use client";

import { Chess } from "chess.js";
import { useEffect, useRef } from "react";

const moveClips = ["move-self", "capture", "castle", "move-check", "promote"] as const;
type MoveClip = typeof moveClips[number];
type Clip = MoveClip | "illegal" | "notify" | "game-end" | "tenseconds";
let audio: AudioContext | undefined;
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
          moveClips.forEach(clip => load(ctx, clip));
          load(ctx, "illegal");
        }
        if (audio.state !== "running") void audio.resume().catch(() => {});
      } catch {
        // Restricted browsers can still play chess without audio.
      }
    }
    const events = ["pointerdown", "pointerup", "keydown"];
    events.forEach(event => window.addEventListener(event, activate, true));
    return () => events.forEach(event => window.removeEventListener(event, activate, true));
  }, []);
}

function playClip(clip: Clip, delaySeconds = 0) {
  const ctx = audio;
  if (!ctx || document.hidden) return;
  let stale = false;
  load(ctx, clip).then(buffer => {
    if (stale || document.hidden || ctx.state !== "running") return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(ctx.currentTime + delaySeconds);
  }).catch(() => {});
  return () => { stale = true; };
}

export function playIllegalMoveSound() {
  playClip("illegal");
}

export function useGameStartSound(id?: string) {
  useEffect(() => {
    if (id) return playClip("notify");
  }, [id]);
}

export function playBotStartSound() {
  playClip("notify");
  if (audio) {
    load(audio, "game-end");
    load(audio, "tenseconds");
  }
}

export function playBotEndSound(afterMove: boolean) {
  // Leave room for the final move sound before the result.
  playClip("game-end", afterMove ? 0.35 : 0);
}

export function playBotTimeWarning() {
  playClip("tenseconds");
}

// Accept only a single legal move, so loading, flipping or jumping stays quiet.
export function moveSound(before: string, after: string): MoveClip | undefined {
  const [placement, turn] = after.split(" ");
  if (before.split(" ")[1] === turn) return;
  try {
    const move = new Chess(before).moves({ verbose: true })
      .find(candidate => candidate.after.startsWith(placement + " " + turn + " "));
    if (!move) return;
    if (move.promotion) return "promote";
    if (/[+#]$/.test(move.san)) return "move-check";
    if (move.isKingsideCastle() || move.isQueensideCastle()) return "castle";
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
    if (!enabled || before === position || document.hidden || !audio) return;
    const clip = moveSound(before, position);
    if (clip) return playClip(clip);
  }, [position, enabled]);
}
