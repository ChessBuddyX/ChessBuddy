"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Clock3,
  MessageCircle,
  X,
} from "lucide-react";
import css from "./page.module.css";

import { ToTMascot, type MascotMood, type DgtPalette } from "../components/ToTMascot";

interface MeaningfulClockConcept {
  id: string;
  number: string;
  name: string;
  symbolism: string;
  meaning: string;
  swatchLabels: string[];
  palette: DgtPalette;
  sampleLine: Record<MascotMood, string>;
}

const MOOD_OPTIONS: { id: MascotMood; label: string }[] = [
  { id: "idle", label: "Idle" },
  { id: "thinking", label: "Thinking" },
  { id: "good", label: "Good / Best!" },
  { id: "great", label: "Great!" },
  { id: "brilliant", label: "Brilliant!!" },
  { id: "alert", label: "Blunder!" },
];

const MEANINGFUL_PALETTES: MeaningfulClockConcept[] = [
  {
    id: "kintsugi",
    number: "01",
    name: "Kintsugi Gold",
    symbolism: "Beauty in Imperfection",
    meaning:
      "Inspired by Japanese golden joinery — treating every mistake and repair on the board as part of your mastery, not a flaw.",
    swatchLabels: ["#1E1C1A", "#8C6239", "#E6B34B"],
    palette: {
      body: "#1E1C1A",
      bodyStroke: "#C79646",
      screenTop: "#141210",
      screenBottom: "#0A0908",
      leftLever: "#E6B34B",
      rightLever: "#9B7B56",
      primaryEye: "#E6B34B",
      goodEye: "#9ED49E",
      divider: "#9B7B56",
      barOne: "#E6B34B",
      barTwo: "#F2EAE1",
    },
    sampleLine: {
      idle: "Every scar on the board teaches a sharper move next time.",
      thinking: "Mending the position piece by piece…",
      good: "Golden craftsmanship — clean accuracy!",
      great: "Great move! You found the golden touch.",
      brilliant: "PURE KINTSUGI!! Turning chaos into a masterpiece!!",
      alert: "ERR::CRACK_DETECTED — system smoking from that blunder!",
    },
  },
  {
    id: "staunton-heritage",
    number: "02",
    name: "Staunton Ebony & Ivory",
    symbolism: "Tournament Craft",
    meaning:
      "Rooted in the classic 1849 Staunton pieces: bone ivory, African ebony, and boxwood amber honoring centuries of over-the-board discipline.",
    swatchLabels: ["#E6DFCE", "#181512", "#D49B42"],
    palette: {
      body: "#231F1B",
      bodyStroke: "#D4C6AA",
      screenTop: "#171411",
      screenBottom: "#0B0907",
      leftLever: "#E6DFCE",
      rightLever: "#B88644",
      primaryEye: "#E6DFCE",
      goodEye: "#88C988",
      divider: "#D49B42",
      barOne: "#D49B42",
      barTwo: "#E6DFCE",
    },
    sampleLine: {
      idle: "Respect the classics — develop with purpose.",
      thinking: "Weighing classical principles against concrete tactics…",
      good: "A move any club master would approve!",
      great: "Great move! A classic in the making.",
      brilliant: "GRANDMASTER ART!! Classic sacrifice executed with flair!!",
      alert: "WARNING!! Ebony clock overheating — check that loose piece!",
    },
  },
  {
    id: "lapis-sunstone",
    number: "03",
    name: "Lapis & Sunstone",
    symbolism: "Foresight & Wisdom",
    meaning:
      "Named after the royal lapis lazuli and gold boards of Ur (4,500 years old) — deep cosmic blue for patience and sunstone gold for clarity.",
    swatchLabels: ["#15294E", "#8DB3E2", "#F2C14E"],
    palette: {
      body: "#15294E",
      bodyStroke: "#7BA5D9",
      screenTop: "#0F1E3B",
      screenBottom: "#070E1E",
      leftLever: "#F2C14E",
      rightLever: "#7BA5D9",
      primaryEye: "#F2C14E",
      goodEye: "#7CE0C3",
      divider: "#7BA5D9",
      barOne: "#F2C14E",
      barTwo: "#9CC0EB",
    },
    sampleLine: {
      idle: "Clarity sees three moves past the horizon.",
      thinking: "Consulting royal blue depth lines…",
      good: "Wise calculation — crisp precision!",
      great: "Great move! You saw the idea early.",
      brilliant: "COSMIC VISION!! Shining like ancient sunstone!!",
      alert: "CAUTION!! Short-circuit in foresight — recheck threats!",
    },
  },
  {
    id: "copper-verdigris",
    number: "04",
    name: "Copper & Verdigris",
    symbolism: "Patience & Endurance",
    meaning:
      "Copper oxidizing slowly into sea-green patina — reflecting how quiet positional pressure compounds into victory in long endgames.",
    swatchLabels: ["#3A241C", "#C97A4B", "#48B5A3"],
    palette: {
      body: "#2D1E18",
      bodyStroke: "#C97A4B",
      screenTop: "#132220",
      screenBottom: "#091211",
      leftLever: "#48B5A3",
      rightLever: "#C97A4B",
      primaryEye: "#48B5A3",
      goodEye: "#86E3B7",
      divider: "#C97A4B",
      barOne: "#48B5A3",
      barTwo: "#C97A4B",
    },
    sampleLine: {
      idle: "Let positional pressure build move by move.",
      thinking: "Testing patient endgame maneuvers…",
      good: "Steady bronze-and-patina technique!",
      great: "Great move! That deserves a place in the gallery.",
      brilliant: "ALCHEMY!! Turning tiny edges into a forced win!!",
      alert: "SYSTEM_FAULT!! Steam rising — pressure broke the wrong way!",
    },
  },
  {
    id: "chaturanga-clay",
    number: "05",
    name: "Terracotta & Sandstone",
    symbolism: "Origins of Chaturanga",
    meaning:
      "Earth-toned clay and sandstone honoring 6th-century Chaturanga in ancient India — the four-army battlefield where chess was born.",
    swatchLabels: ["#6E2F26", "#D97D54", "#F2CFA0"],
    palette: {
      body: "#5C2A22",
      bodyStroke: "#E6A57E",
      screenTop: "#241310",
      screenBottom: "#120807",
      leftLever: "#F2CFA0",
      rightLever: "#D97D54",
      primaryEye: "#F2CFA0",
      goodEye: "#B5DF9C",
      divider: "#E6A57E",
      barOne: "#F2CFA0",
      barTwo: "#E6A57E",
    },
    sampleLine: {
      idle: "March the four divisions forward in harmony.",
      thinking: "Surveying the ancient battlefield…",
      good: "Harmonious coordination across the board!",
      great: "Great move! Everything came together.",
      brilliant: "CHARIOT CHARGE!! Worthy of the sages of old!!",
      alert: "ALERT!! Kiln overload — your king fortress breached!",
    },
  },
  {
    id: "chiaroscuro-silver",
    number: "06",
    name: "Chiaroscuro Silver",
    symbolism: "Contrast of Light & Shadow",
    meaning:
      "Drawn from Renaissance chiaroscuro lighting — pure contrast between moonlight silver and ink shadow mirroring White vs Black.",
    swatchLabels: ["#1E2025", "#94A3B8", "#F1F5F9"],
    palette: {
      body: "#22252B",
      bodyStroke: "#CBD5E1",
      screenTop: "#111317",
      screenBottom: "#060709",
      leftLever: "#F1F5F9",
      rightLever: "#64748B",
      primaryEye: "#F1F5F9",
      goodEye: "#93C5FD",
      divider: "#94A3B8",
      barOne: "#F1F5F9",
      barTwo: "#94A3B8",
    },
    sampleLine: {
      idle: "Sharp balance between shadow and light.",
      thinking: "Illuminating the sharpest counterplay…",
      good: "Pure clarity — light prevails cleanly.",
      great: "Great move! You made it look easy.",
      brilliant: "LUMINOUS!! A blinding flash through the shadows!!",
      alert: "GLITCH::SIGNAL_LOST — shadow overtook the position!",
    },
  },
];

export default function TestToTChatMeaningfulPalettesPage() {
  const [mood, setMood] = useState<MascotMood>("alert");
  const [livePreviewId, setLivePreviewId] = useState<string>("kintsugi");
  const [bubbleOpen, setBubbleOpen] = useState<boolean>(true);

  const liveConcept =
    MEANINGFUL_PALETTES.find((concept) => concept.id === livePreviewId) ??
    MEANINGFUL_PALETTES[0];

  return (
    <main className="relative min-h-dvh overflow-x-clip bg-background px-4 py-8 text-foreground sm:px-6 lg:px-10">
      <div className="relative mx-auto max-w-6xl space-y-8 pb-24">
        {/* Header & mood toolbar */}
        <header className="flex flex-wrap items-end justify-between gap-5 rounded-2xl border border-border bg-surface/90 p-5 sm:p-6">
          <div className="max-w-2xl">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-gold/40 hover:text-gold"
              >
                <ArrowLeft size={14} />
                Back home
              </Link>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/80 px-2.5 py-1 text-[11px] font-semibold text-foreground">
                <Clock3 size={12} />
                DGT Neon · Symbolic Palettes
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              DGT Neon — Meaningful Palettes
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Six independent palettes inspired by chess heritage and
              philosophy. Test{" "}
              <span className="font-semibold text-[#F59E0B]">Blunder!</span> for
              malfunction glitch, rising smoke, and caution eyes, or{" "}
              <span className="font-semibold text-[#38D9C5]">Brilliant!!</span>{" "}
              for heavenly ascension.
            </p>
          </div>

          {/* Global mood selector */}
          <div className="space-y-1.5">
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
              Test Reaction Mood
            </span>
            <div
              role="group"
              aria-label="Mascot mood"
              className="flex flex-wrap gap-1 rounded-xl border border-border bg-background p-1"
            >
              {MOOD_OPTIONS.map((option) => {
                const active = mood === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setMood(option.id)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? option.id === "brilliant"
                          ? "bg-[#38D9C5] text-[#06211d]"
                          : option.id === "alert"
                            ? "bg-[#D9534F] text-white"
                            : "bg-primary text-primary-foreground"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* 6 Palette Concepts Grid */}
        <section
          aria-label="Meaningful DGT Neon palette gallery"
          className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"
        >
          {MEANINGFUL_PALETTES.map((concept) => {
            const isSelected = livePreviewId === concept.id;

            return (
              <article
                key={concept.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-surface transition-all ${
                  isSelected
                    ? "border-gold/60 shadow-[0_12px_36px_rgba(250,204,21,0.12)]"
                    : "border-border hover:border-white/25"
                }`}
              >
                {/* Interactive Stage */}
                <div
                  className={`${css.stageGrid} relative flex items-center justify-between gap-4 border-b border-border/80 px-5 py-7`}
                >
                  <span className="font-mono text-xs font-bold text-muted">
                    {concept.number}
                  </span>

                  {/* Main large showcase */}
                  <div className="size-28 shrink-0 drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)]">
                    <ToTMascot mood={mood} palette={concept.palette} />
                  </div>

                  {/* Actual 56px FAB badge scale preview */}
                  <div className="flex flex-col items-center gap-1.5">
                    <div
                      title="Actual floating button size (56×56px)"
                      className="flex size-14 items-center justify-center rounded-full border border-border/80 bg-[#121216] p-1.5 shadow-lg"
                    >
                      <ToTMascot mood={mood} palette={concept.palette} />
                    </div>
                    <span className="font-mono text-[10px] text-muted">
                      56px FAB
                    </span>
                  </div>
                </div>

                {/* Details */}
                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-bold tracking-tight text-foreground">
                          {concept.name}
                        </h2>
                        <p
                          className="text-xs font-semibold"
                          style={{ color: concept.palette.primaryEye }}
                        >
                          {concept.symbolism}
                        </p>
                      </div>

                      {/* Palette color swatches */}
                      <div
                        className="flex items-center gap-1 rounded-full border border-border bg-background/70 px-2 py-1"
                        aria-label="Color swatches"
                      >
                        {concept.swatchLabels.map((hex) => (
                          <span
                            key={hex}
                            title={hex}
                            className="size-3 rounded-full border border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <p className="rounded-xl border border-border/70 bg-background/55 p-3 text-xs leading-relaxed text-muted">
                      {concept.meaning}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setLivePreviewId(concept.id);
                      setBubbleOpen(true);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                      isSelected
                        ? "border-gold bg-gold/15 text-gold"
                        : "border-border bg-background text-foreground hover:border-white/30 hover:bg-surface-elevated"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check size={14} />
                        Previewing in bottom corner
                      </>
                    ) : (
                      <>
                        <MessageCircle size={14} />
                        Test in corner launcher
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {/* Live Corner Preview */}
      <div className="fixed bottom-4 left-4 z-40 flex flex-col items-start gap-2.5 sm:bottom-6 sm:left-6">
        {bubbleOpen && (
          <div className="w-72 rounded-2xl border border-border bg-surface/95 p-3.5 text-xs shadow-2xl backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="size-8">
                  <ToTMascot mood={mood} palette={liveConcept.palette} />
                </span>
                <div>
                  <p className="font-bold text-foreground">
                    {liveConcept.name}
                  </p>
                  <p
                    className="text-[10px] font-medium"
                    style={{ color: liveConcept.palette.primaryEye }}
                  >
                    {liveConcept.symbolism}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setBubbleOpen(false)}
                aria-label="Hide preview bubble"
                className="cursor-pointer rounded-md p-1 text-muted hover:bg-background hover:text-foreground"
              >
                <X size={14} />
              </button>
            </div>

            <p className="rounded-xl border border-border/80 bg-background/75 p-2.5 leading-relaxed text-muted">
              &ldquo;{liveConcept.sampleLine[mood]}&rdquo;
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setBubbleOpen((prev) => !prev)}
          aria-label={`Toggle preview bubble for ${liveConcept.name}`}
          className="flex size-14 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-[#121216] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.55)] transition-transform hover:scale-105"
        >
          <ToTMascot mood={mood} palette={liveConcept.palette} />
        </button>
      </div>
    </main>
  );
}
