
"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const navigationGroups = [
    {
        title: "WORKSPACE",
        items: [
            { label: "Play Chess", href: "/play", icon: "♟" },
            { label: "Analysis", href: "/#analysis", icon: "⌕" },
            { label: "Learn", href: "/#learn", icon: "♘" },
        ],
    },
    {
        title: "LIBRARY",
        items: [
            { label: "My Games", href: "/games", icon: "▤" },
            { label: "Openings", href: "/#openings", icon: "♜" },
            { label: "Puzzles", href: "/#puzzles", icon: "◇" },
        ],
    },
];

function SidebarContent({
    onNavigate,
}: {
    onNavigate: () => void;
}) {
    return (
        <>
            {/* Navigation */}
            <div className="flex-1 overflow-y-auto px-4 py-6">
                {navigationGroups.map((group) => (
                    <div key={group.title} className="mb-8">
                        <h2 className="mb-3 px-3 text-xs font-semibold tracking-wider text-muted">
                            {group.title}
                        </h2>

                        <nav aria-label={group.title}>
                            <ul className="space-y-1">
                                {group.items.map((item) => (
                                    <li key={item.label}>
                                        <Link
                                            href={item.href}
                                            onClick={onNavigate}
                                            className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-background hover:text-primary"
                                        >
                                            <span
                                                className="flex size-5 items-center justify-center text-lg"
                                                aria-hidden="true"
                                            >
                                                {item.icon}
                                            </span>

                                            <span>{item.label}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>
                    </div>
                ))}
            </div>

            {/* Bottom information */}
            <div className="shrink-0 border-t border-border p-4">
                <div className="rounded-xl bg-background p-4">
                    <div className="mb-2 flex items-center gap-2">
                        <span className="text-lg" aria-hidden="true">
                            ♛
                        </span>

                        <p className="text-sm font-semibold text-foreground">
                            Keep improving
                        </p>
                    </div>

                    <p className="text-xs leading-relaxed text-muted">
                        Practice regularly and learn from every move you make.
                    </p>
                </div>

                <p className="mt-4 text-center text-xs text-muted ">
                    ChessBuddy · Learn. Play. Improve.
                </p>
            </div>
        </>
    );
}

export default function AppSidebar() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const closeMenu = () => setIsMenuOpen(false);

    return (
        <>
            {/* Desktop sidebar */}
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-surface md:flex">

                {/* Desktop branding */}
                <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
                    <Link href="/" className="flex items-center gap-3">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10">
                            <Image
                                src="/favicon.svg"
                                alt="ChessBuddy"
                                width={30}
                                height={30}
                                className="size-8"
                            />
                        </div>

                        <span className="text-xl font-bold tracking-tight text-foreground">
                            ChessBuddy
                        </span>
                    </Link>
                </div>

                <SidebarContent onNavigate={closeMenu} />
            </aside>

            {/* Mobile header */}
            <header className="fixed inset-x-0 top-0 z-60 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 shadow-sm backdrop-blur-md md:hidden">

                {/* Branding on left */}
                <Link href="/" className="flex items-center gap-2">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10">
                        <Image
                            src="/favicon.svg"
                            alt=""
                            width={28}
                            height={28}
                            className="size-7"
                        />
                    </div>

                    <span className="text-lg font-bold tracking-tight text-foreground">
                        ChessBuddy
                    </span>
                </Link>

                {/* Hamburger on right */}
                <button
                    type="button"
                    onClick={() => setIsMenuOpen(true)}
                    aria-label="Open navigation menu"
                    aria-expanded={isMenuOpen}
                    aria-controls="mobile-sidebar"
                    className="flex size-10 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-background"
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="size-5"
                        aria-hidden="true"
                    >
                        <path d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                </button>
            </header>

            {/* Mobile overlay */}
            <div
                onClick={closeMenu}
                aria-hidden="true"
                className={`fixed inset-0 z-70 bg-black/50 transition-opacity duration-300 md:hidden ${
                    isMenuOpen
                        ? "visible opacity-100"
                        : "invisible opacity-0"
                }`}
            />

            {/* Mobile sidebar - slides from right */}
            <aside
                id="mobile-sidebar"
                aria-label="Mobile navigation"
                aria-hidden={!isMenuOpen}
                className={`fixed inset-y-0 right-0 z-80 flex h-dvh w-70 max-w-[85vw] flex-col border-l border-border bg-surface shadow-2xl transition-transform duration-300 ease-in-out md:hidden ${
                    isMenuOpen
                        ? "translate-x-0"
                        : "translate-x-full"
                }`}
            >
                {/* Mobile drawer header */}
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">

                    {/* Logo icon only */}
                    <Link
                        href="/"
                        onClick={closeMenu}
                        aria-label="ChessBuddy home"
                    >
                        <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10">
                            <Image
                                src="/favicon.svg"
                                alt=""
                                width={30}
                                height={30}
                                className="size-8"
                            />
                        </div>
                    </Link>

                    {/* Close button on right */}
                    <button
                        type="button"
                        onClick={closeMenu}
                        aria-label="Close navigation menu"
                        className="flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-background hover:text-foreground"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="size-5"
                            aria-hidden="true"
                        >
                            <path d="m18 6-12 12M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Navigation and footer */}
                <div className="flex min-h-0 flex-1 flex-col">
                    <SidebarContent onNavigate={closeMenu} />
                </div>
            </aside>
        </>
    );
}
