"use client";

import { useMediaQuery } from "@/app/hooks/useMediaQuery";

import Image from "next/image";
import styles from "./AIAvatar.module.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  GripHorizontal,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import type {
  AvatarCommentary,
} from "@/backend/ai/validation/avatarCommentary-validation";

import type {
  Classification,
} from "@/app/hooks/chess/useMoveClassification";

interface AIAvatarProps {
  moveId: string;
  classification: Classification | null | undefined;
  commentary: AvatarCommentary | null;
  loading?: boolean;
  enabled: boolean;
  docked?: boolean;
  onReplay?: () => void;
  onClose?: () => void;
}

interface FloatingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_WIDTH = 350;
const DEFAULT_HEIGHT = 168;
const MIN_WIDTH = 270;
const MIN_HEIGHT = 136;
const MAX_WIDTH = 560;
const MAX_HEIGHT = 420;
const VIEWPORT_MARGIN = 12;

function getInitialFloatingRect(): FloatingRect {
  if (typeof window === "undefined") {
    return {
      x: 24,
      y: 24,
      width: DEFAULT_WIDTH,
      height: DEFAULT_HEIGHT,
    };
  }

  const width = Math.min(DEFAULT_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2);
  const height = Math.min(
    DEFAULT_HEIGHT,
    window.innerHeight - VIEWPORT_MARGIN * 2,
  );

  return {
    x: Math.max(VIEWPORT_MARGIN, window.innerWidth - width - 24),
    y: Math.max(VIEWPORT_MARGIN, window.innerHeight - height - 24),
    width,
    height,
  };
}

function clampRect(rect: FloatingRect): FloatingRect {
  if (typeof window === "undefined") return rect;

  const maxW = Math.min(MAX_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2);
  const maxH = Math.min(MAX_HEIGHT, window.innerHeight - VIEWPORT_MARGIN * 2);

  const width = Math.max(Math.min(MIN_WIDTH, maxW), Math.min(rect.width, maxW));
  const height = Math.max(
    Math.min(MIN_HEIGHT, maxH),
    Math.min(rect.height, maxH),
  );

  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
  const maxY = Math.max(
    VIEWPORT_MARGIN,
    window.innerHeight - height - VIEWPORT_MARGIN,
  );

  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, rect.x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, rect.y), maxY),
    width,
    height,
  };
}

const CLASSIFICATION_LABELS: Record<Classification, string> = {
  brilliant: "Brilliant move!",
  great: "Great move!",
  best: "Best move!",
  good: "Good move",
  book: "Book move",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

const AVATAR_IMAGES: Record<Classification, string> = {
  brilliant: "/images/avatar/great.png",
  great: "/images/avatar/great.png",
  best: "/images/avatar/best.png",
  good: "/images/avatar/good.png",
  book: "/images/avatar/good.png",
  inaccuracy: "/images/avatar/inaccuracy.png",
  mistake: "/images/avatar/mistake.png",
  blunder: "/images/avatar/blunder.png",
};

const EMOTION_STYLES: Record<
  AvatarCommentary["emotion"],
  string
> = {
  excited: "animate-avatar-excited",
  impressed: "animate-avatar-impressed",
  happy: "animate-avatar-happy",
  calm: "animate-avatar-calm",
  concerned: "animate-avatar-concerned",
  disappointed: "animate-avatar-disappointed",
  shocked: "animate-avatar-shocked",
};

export default function AIAvatar({
  moveId,
  classification,
  commentary,
  loading = false,
  enabled,
  docked = false,
  onReplay,
  onClose,
}: AIAvatarProps) {
  const inline = useMediaQuery("(max-width: 1023px)");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [rect, setRect] = useState<FloatingRect>(getInitialFloatingRect);

  const previousCommentary = useRef<string | null>(null);
  const utteranceId = useRef(0);
  const interactionRef = useRef<{
    mode: "drag" | "resize-se" | "resize-e" | "resize-s";
    startX: number;
    startY: number;
    startRect: FloatingRect;
  } | null>(null);

  const emotion = commentary?.emotion ?? "calm";

  const label = classification
    ? CLASSIFICATION_LABELS[classification]
    : "ChessBuddy";

  const avatarImage = classification
    ? AVATAR_IMAGES[classification]
    : AVATAR_IMAGES.good;

  const cancelSpeech = useCallback(() => {
    utteranceId.current += 1;

    if (
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    cancelSpeech();
    setSpeaking(false);
  }, [cancelSpeech]);

  const speak = useCallback(
    (text: string) => {
      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        return;
      }

      stopSpeaking();

      const currentUtteranceId = utteranceId.current;
      const utterance = new SpeechSynthesisUtterance(text);

      utterance.rate = 0.95;
      utterance.pitch = 1.1;
      utterance.volume = 1;

      utterance.onstart = () => {
        if (currentUtteranceId === utteranceId.current) {
          setSpeaking(true);
        }
      };

      utterance.onend = () => {
        if (currentUtteranceId === utteranceId.current) {
          setSpeaking(false);
        }
      };

      utterance.onerror = () => {
        if (currentUtteranceId === utteranceId.current) {
          setSpeaking(false);
        }
      };

      window.speechSynthesis.speak(utterance);
    },
    [stopSpeaking],
  );

  // Stop the previous move's voice when the selected move changes.
  useEffect(() => {
    cancelSpeech();
    previousCommentary.current = null;

    return () => {
      cancelSpeech();
    };
  }, [moveId, enabled, cancelSpeech]);

  // Automatically speak new commentary when it arrives.
  useEffect(() => {
    if (!voiceEnabled || !enabled || !commentary?.commentary) {
      return;
    }

    if (previousCommentary.current === commentary.commentary) {
      return;
    }

    previousCommentary.current = commentary.commentary;
    speak(commentary.commentary);
  }, [commentary, voiceEnabled, enabled, speak]);

  // Stop speech when the avatar unmounts.
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [stopSpeaking]);

  // Keep the floating window within viewport bounds on resize and handle drag/resize pointer moves.
  useEffect(() => {
    if (!enabled || docked) return;

    const handleWindowResize = () => {
      setRect((previous) => clampRect(previous));
    };

    const handlePointerMove = (event: PointerEvent) => {
      const current = interactionRef.current;
      if (!current) return;

      const dx = event.clientX - current.startX;
      const dy = event.clientY - current.startY;
      const base = current.startRect;

      if (current.mode === "drag") {
        setRect(
          clampRect({
            ...base,
            x: base.x + dx,
            y: base.y + dy,
          }),
        );
        return;
      }

      const maxW = Math.min(
        MAX_WIDTH,
        window.innerWidth - base.x - VIEWPORT_MARGIN,
      );
      const maxH = Math.min(
        MAX_HEIGHT,
        window.innerHeight - base.y - VIEWPORT_MARGIN,
      );

      const nextWidth =
        current.mode === "resize-s"
          ? base.width
          : Math.max(MIN_WIDTH, Math.min(maxW, base.width + dx));
      const nextHeight =
        current.mode === "resize-e"
          ? base.height
          : Math.max(MIN_HEIGHT, Math.min(maxH, base.height + dy));

      setRect({
        ...base,
        width: nextWidth,
        height: nextHeight,
      });
    };

    const handlePointerUp = () => {
      interactionRef.current = null;
    };

    window.addEventListener("resize", handleWindowResize);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);

    return () => {
      window.removeEventListener("resize", handleWindowResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [enabled, docked]);

  const startInteraction = (
    mode: "drag" | "resize-se" | "resize-e" | "resize-s",
    event: React.PointerEvent,
  ) => {
    event.preventDefault();
    interactionRef.current = {
      mode,
      startX: event.clientX,
      startY: event.clientY,
      startRect: rect,
    };
  };

  const toggleVoice = () => {
    if (voiceEnabled) {
      stopSpeaking();
    }

    setVoiceEnabled((previous) => !previous);
  };

  const replay = () => {
    if (commentary?.commentary && !loading) {
      speak(commentary.commentary);
      onReplay?.();
    }
  };

  if (!enabled || typeof document === "undefined") return null;

  const controls = (
    <div className={docked ? styles.actions : "flex shrink-0 items-center gap-0.5"}>
      <button
        type="button"
        onClick={toggleVoice}
        title={voiceEnabled ? "Disable voice" : "Enable voice"}
        aria-label={voiceEnabled ? "Disable voice" : "Enable voice"}
        className="cursor-pointer rounded-md p-1.5 text-muted transition-colors hover:bg-background hover:text-foreground"
      >
        {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
      </button>

      <button
        type="button"
        onClick={replay}
        disabled={!commentary || loading}
        title="Replay commentary"
        aria-label="Replay commentary"
        className="cursor-pointer rounded-md p-1.5 text-muted transition-colors hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        <RotateCcw size={13} />
      </button>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          title="Disable AI Avatar"
          aria-label="Disable AI Avatar"
          className="cursor-pointer rounded-md p-1.5 text-muted transition-colors hover:bg-red-400/10 hover:text-red-400"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );

  if (docked) {
    return (
      <section className={styles.coach} aria-label="ChessBuddy coach">
        <Image src={avatarImage} width={64} height={64} alt=""
          className={loading ? "animate-pulse" : EMOTION_STYLES[emotion]} />
        <div className={styles.message} aria-live="polite">
          <strong>Coach <span>{loading ? "Thinking..." : classification ? label : ""}</span></strong>
          <p key={moveId}>{loading ? "Let me take a look at that move..." :
            commentary?.commentary ?? "Play a move to hear my thoughts!"}</p>
        </div>
        {controls}
      </section>
    );
  }

  const panel = (
    <section
      aria-label="ChessBuddy AI Avatar window"
      style={inline ? undefined : {
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
      }}
      className="cb-avatar lg:fixed lg:z-50 flex flex-col overflow-hidden rounded-2xl border border-gold/30 bg-surface/95 shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-md"
    >
      {/* Draggable header bar */}
      <div
        onPointerDown={(event) => {
          if (inline || (event.target as HTMLElement).closest("button")) return;
          startInteraction("drag", event);
        }}
        className="flex shrink-0 cursor-grab items-center justify-between border-b border-border/80 bg-surface-elevated/70 px-3 py-2 select-none active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-2">
          <GripHorizontal
            size={14}
            className="shrink-0 text-muted/70"
            aria-hidden="true"
          />
          <span className="truncate text-xs font-bold text-foreground">
            Buddy
          </span>
          <span className="size-1.5 shrink-0 rounded-full bg-green-500" />
        </div>

        {controls}
      </div>

      {/* Resizable content body */}
      <div className="flex min-h-0 flex-1 items-center gap-3 overflow-y-auto p-3.5">
        <div
          className={`flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-purple/25 bg-linear-to-br from-purple/20 to-gold/10 ${EMOTION_STYLES[emotion]}`}
        >
          {loading ? (
            <span className="animate-pulse text-3xl">♟</span>
          ) : (
            <Image
              src={avatarImage}
              alt={`ChessBuddy expression: ${classification ?? "good"}`}
              width={80}
              height={80}
              priority
              className="h-full w-full object-contain"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span className="text-xs font-bold text-gold">
              {loading ? "Thinking..." : label}
            </span>

            {speaking && (
              <span className="flex items-center gap-0.5">
                {[0, 1, 2].map((item) => (
                  <span
                    key={item}
                    className="h-3 w-1 animate-pulse rounded-full bg-purple"
                    style={{
                      animationDelay: `${item * 120}ms`,
                    }}
                  />
                ))}
              </span>
            )}
          </div>

          <p className="text-xs leading-relaxed text-muted">
            {loading
              ? "Let me take a look at that move..."
              : commentary?.commentary ??
                "Play a move to hear my thoughts!"}
          </p>
        </div>
      </div>

      {/* Right edge resize handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize width"
        onPointerDown={(event) => startInteraction("resize-e", event)}
        className="absolute inset-y-3 right-0 w-1.5 cursor-ew-resize"
      />

      {/* Bottom edge resize handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize height"
        onPointerDown={(event) => startInteraction("resize-s", event)}
        className="absolute inset-x-3 bottom-0 h-1.5 cursor-ns-resize"
      />

      {/* Bottom-right corner resize grip */}
      <div
        aria-label="Resize AI Avatar window"
        title="Drag to resize"
        onPointerDown={(event) => startInteraction("resize-se", event)}
        className="absolute right-0 bottom-0 flex size-5 cursor-nwse-resize items-end justify-end p-1 text-muted/65 transition-colors hover:text-gold"
      >
        <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden="true">
          <path
            d="M11 5L5 11M11 9L9 11"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </section>
  );

  return inline ? panel : createPortal(panel, document.body);
}
