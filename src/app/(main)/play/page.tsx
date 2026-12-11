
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
        accent: "purple",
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
        accent: "gold",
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
        accent: "purple",
        features: ["Online opponents", "Play from anywhere"],
        availability: "COMING SOON",
    },
];

export default function PlayChessPage() {
    const [selectedMode, setSelectedMode] =
        useState<GameMode | null>(null);

    return (
        <main className="relative min-h-full overflow-hidden bg-background text-foreground">
            {/* Background decoration */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-40 -top-40 h-100 w-100 rounded-full bg-purple-400/5 blur-[120px]"
            />

            <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-40 -left-40 h-100 w-100 rounded-full bg-yellow-400/5 blur-[120px]"
            />

            <div className="relative mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-10 lg:py-16">

                {/* Header */}
                <div className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
                    <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-300/20 bg-purple-300/5 px-4 py-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-purple-300 shadow-[0_0_10px_#b99bff]" />

                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-purple-200 sm:text-xs">
                            Your next move starts here
                        </span>
                    </div>

                    <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                        How do you want to{" "}
                        <span className="text-purple-300">
                            play?
                        </span>
                    </h1>

                    <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-muted sm:text-base">
                        Choose your opponent, make your move
                        and experience chess your way.
                    </p>
                </div>

                {/* Game mode cards */}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 xl:gap-6">
                    {gameModes.map((mode) => {
                        const selected =
                            selectedMode === mode.id;

                        const comingSoon =
                            mode.id !== "computer";

                        return (
                            <button
                                key={mode.id}
                                type="button"
                                disabled={comingSoon}
                                onClick={() =>
                                    setSelectedMode(mode.id)
                                }
                                aria-pressed={selected}
                                className={`
                                    group relative flex min-h-90 flex-col overflow-hidden
                                    rounded-2xl border p-6 text-left
                                    transition-all duration-300
                                    sm:p-7
                                    ${
                                        selected
                                            ? "border-purple-300/70 bg-[#20182c] shadow-[0_0_35px_rgba(185,155,255,0.10)]"
                                            : "border-white/10 bg-[#151020] hover:border-purple-300/40 hover:bg-[#20182c]"
                                    }
                                    ${
                                        comingSoon
                                            ? "cursor-not-allowed opacity-75"
                                            : "cursor-pointer hover:-translate-y-1"
                                    }
                                `}
                            >
                                {/* Decorative glow */}
                                <div
                                    className={`
                                        pointer-events-none absolute -right-16 -top-16
                                        h-48 w-48 rounded-full blur-[75px]
                                        transition-opacity duration-300
                                        ${
                                            mode.accent === "gold"
                                                ? "bg-yellow-400/10"
                                                : "bg-purple-400/10"
                                        }
                                        ${
                                            selected
                                                ? "opacity-100"
                                                : "opacity-50 group-hover:opacity-100"
                                        }
                                    `}
                                />

                                {/* Top row */}
                                <div className="relative flex w-full items-center justify-between">
                                    <span className="font-mono text-xs tracking-widest text-muted">
                                        / {mode.number}
                                    </span>

                                    <span
                                        className={`
                                            rounded-full border px-3 py-1.5
                                            text-[9px] font-bold tracking-widest
                                            ${
                                                comingSoon
                                                    ? "border-white/10 bg-white/5 text-muted"
                                                    : "border-green-400/20 bg-green-400/5 text-green-300"
                                            }
                                        `}
                                    >
                                        {mode.availability}
                                    </span>
                                </div>

                                {/* Icon */}
                                <div
                                    className={`
                                        relative mt-8 flex h-18 w-18
                                        items-center justify-center rounded-2xl
                                        border text-5xl
                                        transition-all duration-300
                                        ${
                                            mode.accent === "gold"
                                                ? "border-yellow-300/20 bg-yellow-300/5 text-yellow-300"
                                                : "border-purple-300/20 bg-purple-300/5 text-purple-200"
                                        }
                                        ${
                                            !comingSoon
                                                ? "group-hover:scale-105 group-hover:-rotate-3"
                                                : ""
                                        }
                                    `}
                                >
                                    {mode.icon}
                                </div>

                                {/* Content */}
                                <div className="relative mt-7">
                                    <p className="mb-2 text-xs font-medium text-purple-300">
                                        {mode.subtitle}
                                    </p>

                                    <h2 className="text-2xl font-bold tracking-tight text-foreground">
                                        {mode.title}
                                    </h2>

                                    <p className="mt-3 text-sm leading-7 text-muted">
                                        {mode.description}
                                    </p>
                                </div>

                                {/* Features */}
                                <div className="relative mt-auto flex flex-wrap gap-2 pt-7">
                                    {mode.features.map((feature) => (
                                        <span
                                            key={feature}
                                            className="rounded-lg border border-white/[0.07] bg-white/3 px-3 py-2 text-[11px] text-muted"
                                        >
                                            {feature}
                                        </span>
                                    ))}
                                </div>

                                {/* Bottom action */}
                                <div className="relative mt-6 flex items-center justify-between border-t border-white/8 pt-5">
                                    <span
                                        className={`
                                            text-sm font-semibold
                                            ${
                                                comingSoon
                                                    ? "text-muted"
                                                    : "text-purple-200"
                                            }
                                        `}
                                    >
                                        {comingSoon
                                            ? "Coming soon"
                                            : selected
                                                ? "Selected"
                                                : "Select game mode"}
                                    </span>

                                    <span
                                        className={`
                                            flex h-9 w-9 items-center justify-center
                                            rounded-full border text-lg
                                            transition-all duration-300
                                            ${
                                                selected
                                                    ? "border-purple-300 bg-purple-300 text-[#151020]"
                                                    : "border-white/10 text-muted"
                                            }
                                        `}
                                    >
                                        {selected ? "✓" : "→"}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Selection information */}
                <div className="mx-auto mt-8 max-w-2xl text-center">
                    {selectedMode ? (
                        <p
                            aria-live="polite"
                            className="text-sm text-purple-200"
                        >
                            Play Computer selected. Game setup
                            will be available in the next step.
                        </p>
                    ) : (
                        <p className="text-xs leading-6 text-muted">
                            Select a game mode to get started.
                            More ways to play are coming to Chessmind.
                        </p>
                    )}
                </div>

                {/* Bottom decoration */}
                <div className="mx-auto mt-12 flex max-w-md items-center justify-center gap-4 opacity-50">
                    <div className="h-px flex-1 bg-linear-to-r from-transparent to-purple-300/40" />

                    <span className="text-lg text-purple-300">
                        ♔
                    </span>

                    <div className="h-px flex-1 bg-linear-to-l from-transparent to-purple-300/40" />
                </div>
            </div>
        </main>
    );
}
