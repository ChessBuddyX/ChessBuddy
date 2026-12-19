
"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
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
  onReplay?: () => void;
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
  brilliant: "/images/avatar/brilliant.png",
  great: "/images/avatar/great.png",
  best: "/images/avatar/best.png",
  good: "/images/avatar/good.png",
  book: "/images/avatar/book.png",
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
  onReplay,
}: AIAvatarProps) {
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const previousCommentary = useRef<string | null>(null);
  const utteranceId = useRef(0);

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

  if (!enabled) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-gold" />

          <span className="text-xs font-bold text-foreground">
            ChessBuddy
          </span>

          <span className="size-1.5 rounded-full bg-green-500" />
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleVoice}
            title={voiceEnabled ? "Disable voice" : "Enable voice"}
            aria-label={voiceEnabled ? "Disable voice" : "Enable voice"}
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            {voiceEnabled ? (
              <Volume2 size={15} />
            ) : (
              <VolumeX size={15} />
            )}
          </button>

          <button
            type="button"
            onClick={replay}
            disabled={!commentary || loading}
            title="Replay commentary"
            aria-label="Replay commentary"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface hover:text-foreground disabled:opacity-40"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 p-3">
        <div
          className={`flex size-16.5 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-purple/20 bg-linear-to-br from-purple/20 to-gold/10 ${EMOTION_STYLES[emotion]}`}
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
    </section>
  );
}
