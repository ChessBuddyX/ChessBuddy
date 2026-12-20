"use client";

import { useState } from "react";

type GameMode = "computer" | "friend" | "online";

const gameModes = [
  {
    id: "computer" as const,
    number: "01",
    title: "Play Computer",
    subtitle: "Challenge the engine",
    description:
      "Test your chess skills against an intelligent computer opponent. Choose your strategy and improve with every game.",
    icon: "♟",
    accent: "primary" as const,
    features: ["Adjustable difficulty", "Play at your pace"],
    availability: "READY TO PLAY",
  },
  {
    id: "friend" as const,
    number: "02",
    title: "Play a Friend",
    subtitle: "Chess is better together",
    description:
      "Sit across the board and enjoy a friendly chess match with someone beside you.",
    icon: "♞",
    accent: "purple" as const,
    features: ["Two-player mode", "Shared chessboard"],
    availability: "COMING SOON",
  },
  {
    id: "online" as const,
    number: "03",
    title: "Online Chess",
    subtitle: "Find your next opponent",
    description:
      "Connect with chess players online, compete in exciting matches and put your skills to the test.",
    icon: "♜",
    accent: "primary" as const,
    features: ["Online opponents", "Play from anywhere"],
    availability: "COMING SOON",
  },
];

export default function PlayChessPage() {
  const [selectedMode, setSelectedMode] = useState<GameMode | null>(null);

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-background text-foreground lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      {/* Background decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-primary/10 blur-[120px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-purple/15 blur-[120px]"
      />

      <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between gap-4 px-4 py-5 sm:px-6 lg:min-h-0 lg:px-8 lg:py-6">
        {/* Compact Editorial Header */}
        <header className="mx-auto shrink-0 max-w-2xl text-center">
          <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-3.5 py-1.5">
            <span className="size-1.5 rounded-full bg-green shadow-[0_0_10px_var(--green)]" />

            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary sm:text-[11px]">
              Your next move starts here
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            How do you want to{" "}
            <span className="font-serif text-primary">play?</span>
          </h1>

          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-muted sm:text-sm">
            Choose your opponent, make your move and experience chess your way.
          </p>
        </header>

        {/* Game mode cards */}
        <div className="my-auto grid min-h-0 grid-cols-1 gap-4 md:grid-cols-3 lg:max-h-116 lg:flex-1 lg:gap-5">
          {gameModes.map((mode) => {
            const selected = selectedMode === mode.id;
            const comingSoon = mode.id !== "computer";

            const accentClass =
              mode.accent === "purple"
                ? "border-purple/30 bg-purple/10 text-purple"
                : "border-primary/25 bg-primary/5 text-primary";

            const glowClass =
              mode.accent === "purple" ? "bg-purple/12" : "bg-primary/10";

            return (
              <button
                key={mode.id}
                type="button"
                disabled={comingSoon}
                onClick={() => setSelectedMode(mode.id)}
                aria-pressed={selected}
                className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border p-5 text-left transition-all duration-500 sm:p-6 ${
                  selected
                    ? "border-primary/60 bg-surface-elevated shadow-[0_15px_50px_rgba(0,0,0,0.3)]"
                    : "border-border bg-surface hover:border-primary/35 hover:bg-surface-elevated"
                } ${
                  comingSoon
                    ? "cursor-not-allowed opacity-75"
                    : "cursor-pointer hover:-translate-y-1"
                }`}
              >
                {/* Atmospheric background lighting */}
                <div
                  className={`pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full blur-[90px] transition-all duration-700 ${glowClass} ${
                    selected
                      ? "scale-110 opacity-50"
                      : "opacity-15 group-hover:scale-110 group-hover:opacity-40"
                  }`}
                />

                {/* Oversized decorative chess piece */}
                <div
                  className="pointer-events-none absolute -bottom-10 -right-4 select-none font-serif text-[150px] leading-none text-foreground/2.5 transition-all duration-700 group-hover:-translate-y-2 group-hover:text-foreground/4.5"
                  aria-hidden="true"
                >
                  {mode.icon}
                </div>

                {/* Subtle inner frame */}
                <div className="pointer-events-none absolute inset-2 rounded-[1.35rem] border border-white/2.5" />

                {/* Top row */}
                <div className="relative flex w-full items-center justify-between">
                  <span className="font-mono text-xs tracking-widest text-muted/70">
                    {mode.number} <span className="text-primary/60">/</span> 03
                  </span>

                  <span
                    className={`rounded-full border px-3 py-1 text-[9px] font-bold tracking-[0.16em] ${
                      comingSoon
                        ? "border-border bg-foreground/3 text-muted"
                        : "border-green/25 bg-green/5 text-green"
                    }`}
                  >
                    {mode.availability}
                  </span>
                </div>

                {/* Chess piece */}
                <div
                  className={`relative mt-4 flex size-14 items-center justify-center rounded-2xl border text-3xl shadow-inner transition-all duration-500 sm:mt-5 sm:size-16 sm:text-4xl ${accentClass} ${
                    !comingSoon
                      ? "group-hover:scale-105 group-hover:-rotate-6"
                      : ""
                  }`}
                >
                  {mode.icon}
                  <div className="pointer-events-none absolute inset-0 rounded-2xl border border-white/6" />
                </div>

                {/* Editorial content */}
                <div className="relative mt-4">
                  <p className="mb-1 text-xs font-medium tracking-wide text-primary/90">
                    {mode.subtitle}
                  </p>

                  <h2 className="font-serif text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    {mode.title}
                  </h2>

                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted sm:text-sm">
                    {mode.description}
                  </p>
                </div>

                {/* Features */}
                <div className="relative mt-auto flex flex-wrap gap-1.5 pt-4">
                  {mode.features.map((feature) => (
                    <span
                      key={feature}
                      className="rounded-full border border-border bg-foreground/2.5 px-3 py-1 text-[11px] text-muted transition-colors duration-300 group-hover:border-primary/20"
                    >
                      {feature}
                    </span>
                  ))}
                </div>

                {/* Bottom action */}
                <div className="relative mt-4 flex items-center justify-between border-t border-border/70 pt-3.5">
                  <span
                    className={`text-xs font-semibold transition-colors duration-300 sm:text-sm ${
                      comingSoon
                        ? "text-muted"
                        : "text-foreground group-hover:text-primary"
                    }`}
                  >
                    {comingSoon
                      ? "Coming soon"
                      : selected
                        ? "Ready to play"
                        : "Choose this mode"}
                  </span>

                  <span
                    className={`flex size-9 items-center justify-center rounded-full border text-base transition-all duration-300 ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-foreground/2 text-muted group-hover:border-primary/50 group-hover:bg-primary/10 group-hover:text-primary"
                    }`}
                  >
                    {selected ? "✓" : "↗"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selection information & Bottom decoration */}
        <footer className="mx-auto flex w-full max-w-2xl shrink-0 flex-col items-center gap-3 text-center">
          {selectedMode ? (
            <p aria-live="polite" className="text-xs font-medium text-primary sm:text-sm">
              Play Computer selected. Game setup will be available in the next
              step.
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-muted">
              Select a game mode to get started. More ways to play are coming to
              ChessBuddy.
            </p>
          )}

          <div className="flex w-full max-w-md items-center justify-center gap-4 opacity-50">
            <div className="h-px flex-1 bg-linear-to-r from-transparent to-primary/40" />
            <span className="font-serif text-base text-primary">♔</span>
            <div className="h-px flex-1 bg-linear-to-l from-transparent to-primary/40" />
          </div>
        </footer>
      </div>
    </div>
  );
}
