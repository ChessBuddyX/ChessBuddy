import type { ReactNode } from "react";
import Link from "next/link";

interface AuthLayoutProps {
    children: ReactNode;
    mode: "login" | "signup";
}

export default function AuthLayout({
    children,
    mode,
}: AuthLayoutProps) {
    return (
        <main className="min-h-screen bg-background text-foreground">
            <div className="mx-auto grid min-h-screen w-full max-w-7xl lg:grid-cols-2">

                {/* Left branding panel */}
                <section className="relative hidden flex-col justify-between overflow-hidden border-r border-foreground/10 bg-foreground/2.5 p-10 lg:flex xl:p-14">

                    <Link
                        href="/"
                        className="flex w-fit items-center gap-3"
                    >
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-2xl text-white">
                            ♞
                        </span>

                        <span className="text-xl font-bold tracking-tight">
                            Chessmind
                        </span>
                    </Link>

                    <div className="relative z-10 max-w-lg">
                        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-700/20 bg-emerald-700/5 px-3 py-1.5 text-sm text-emerald-800 dark:text-emerald-400">
                            <span className="h-2 w-2 rounded-full bg-emerald-600" />
                            Your chess journey starts here
                        </div>

                        <h1 className="text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
                            Think better.
                            <br />
                            Play smarter.
                            <br />
                            <span className="text-emerald-700 dark:text-emerald-400">
                                Master chess.
                            </span>
                        </h1>

                        <p className="mt-6 max-w-md text-base leading-7 text-foreground/60">
                            Analyze your moves, explore variations,
                            understand your mistakes, and improve
                            your game one move at a time.
                        </p>
                    </div>

                    <div className="relative z-10">
                        <div className="grid grid-cols-3 gap-3">
                            {[
                                { label: "Learn", symbol: "♟" },
                                { label: "Analyze", symbol: "⌕" },
                                { label: "Improve", symbol: "♛" },
                            ].map((item) => (
                                <div
                                    key={item.label}
                                    className="rounded-xl border border-foreground/10 bg-background/70 p-4"
                                >
                                    <div className="text-2xl text-emerald-700 dark:text-emerald-400">
                                        {item.symbol}
                                    </div>

                                    <p className="mt-2 text-sm font-medium">
                                        {item.label}
                                    </p>
                                </div>
                            ))}
                        </div>

                        <p className="mt-8 text-xs text-foreground/40">
                            {/* © {new Date().getFullYear()} Chessmind */}
                             © 2026 Chessmind
                        </p>
                    </div>

                    {/* Decorative chessboard pattern */}
                    <div className="pointer-events-none absolute -right-24 top-1/4 grid rotate-12 grid-cols-4 opacity-[0.035]">
                        {Array.from({ length: 16 }).map((_, index) => (
                            <div
                                key={index}
                                className={`h-20 w-20 ${
                                    (Math.floor(index / 4) + index % 4) % 2 === 0
                                        ? "bg-foreground"
                                        : "bg-transparent"
                                }`}
                            />
                        ))}
                    </div>
                </section>

                {/* Right form panel */}
                <section className="flex min-h-screen flex-col px-5 py-7 sm:px-8 lg:px-12 xl:px-20">

                    {/* Mobile branding */}
                    <div className="mb-12 flex items-center justify-between lg:hidden">
                        <Link
                            href="/"
                            className="flex items-center gap-2.5"
                        >
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-xl text-white">
                                ♞
                            </span>

                            <span className="text-lg font-bold">
                                Chessmind
                            </span>
                        </Link>

                        <Link
                            href={mode === "login" ? "/signup" : "/login"}
                            className="text-sm font-medium text-foreground/60 hover:text-foreground"
                        >
                            {mode === "login" ? "Sign up" : "Log in"}
                        </Link>
                    </div>

                    <div className="flex flex-1 items-center justify-center">
                        <div className="w-full max-w-md">
                            {children}
                        </div>
                    </div>

                    <footer className="pt-10 text-center text-xs text-foreground/40">
                        Built for curious minds and passionate chess players.
                    </footer>
                </section>
            </div>
        </main>
    );
}