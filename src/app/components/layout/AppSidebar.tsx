"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import {
    Swords,
  ScanSearch,
  GraduationCap,
  Library,
  BookOpen,
  Puzzle,
  Crown,
  Menu,
  X,
  LoaderCircle,
  Clock3,
  XCircle,
} from "lucide-react";
import { useReviewManager } from "@/app/providers/ReviewManagerProvider";
const navigationGroups = [
    {
        title: "WORKSPACE",
        items: [
            { label: "Play Chess", href: "/play", icon: Swords },
            { label: "Analysis", href: "/#analysis", icon: ScanSearch },
            { label: "Learn", href: "/#learn", icon: GraduationCap },
        ],
    },
    {
        title: "LIBRARY",
        items: [
            { label: "My Games", href: "/games", icon: Library },
            { label: "Openings", href: "/#openings", icon: BookOpen },
            { label: "Puzzles", href: "/#puzzles", icon: Puzzle },
        ],
    },
];

function ReviewQueueIndicator() {
    const { jobs, cancelReview } = useReviewManager();

    const activeJobs = jobs.filter(
        (job) =>
            job.status === "queued" ||
            job.status === "running",
    );

    if (activeJobs.length === 0) return null;

    return (
        <div className="group relative mb-6 px-4">
            <div className="flex cursor-default items-center gap-3 rounded-lg border border-gold/20 bg-gold/5 px-3 py-2.5 text-sm">
                <div className="relative flex size-8 shrink-0 items-center justify-center rounded-lg bg-gold/10 text-gold">
                    <LoaderCircle
                        size={17}
                        className="animate-spin"
                    />

                    <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-gold text-[9px] font-bold text-black">
                        {activeJobs.length}
                    </span>
                </div>

                <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">
                        Game Reviews
                    </p>

                    <p className="mt-0.5 text-[10px] text-muted">
                        {activeJobs.filter(
                            (job) => job.status === "running",
                        ).length}{" "}
                        running ·{" "}
                        {activeJobs.filter(
                            (job) => job.status === "queued",
                        ).length}{" "}
                        queued
                    </p>
                </div>

                <Clock3
                    size={15}
                    className="shrink-0 text-gold"
                />
            </div>

            {/* Hover panel */}
            <div className="invisible absolute left-4 right-4 top-full z-50 mt-2 translate-y-1 rounded-xl border border-border bg-surface p-3 opacity-0 shadow-2xl transition-all duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
                <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-foreground">
                        Review Queue
                    </h3>

                    <span className="text-[10px] text-muted">
                        Max 2 at a time
                    </span>
                </div>

                <div className="max-h-64 space-y-3 overflow-y-auto">
                    {activeJobs.map((job) => (
                        <div
                            key={job.id}
                            className="rounded-lg border border-border bg-background p-3"
                        >
                            <div className="mb-2 flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-foreground">
                                        Game {job.gameId.slice(-6)}
                                    </p>

                                    <p className="mt-0.5 text-[10px] text-muted">
                                        {job.status === "running"
                                            ? job.progress.phase === "saving"
                                                ? "Saving review..."
                                                : "Analyzing..."
                                            : "Waiting in queue"}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => cancelReview(job.id)}
                                    aria-label="Cancel review"
                                    title="Cancel review"
                                    className="shrink-0 rounded-md p-1 text-muted transition-colors hover:bg-red-400/10 hover:text-red-400"
                                >
                                    <XCircle size={15} />
                                </button>
                            </div>

                            {job.status === "running" ? (
                                <>
                                    <div className="mb-1.5 flex justify-between text-[10px] text-muted">
                                        <span>
                                            Move {job.progress.currentMove} of{" "}
                                            {job.progress.totalMoves}
                                        </span>

                                        <span>
                                            {job.progress.percent}%
                                        </span>
                                    </div>

                                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                                        <div
                                            className="h-full rounded-full bg-gold transition-all duration-300"
                                            style={{
                                                width: `${job.progress.percent}%`,
                                            }}
                                        />
                                    </div>
                                </>
                            ) : (
                                <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                                    <div className="h-full w-1/3 animate-pulse rounded-full bg-purple" />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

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
                                {group.items.map((item) => {
                                    const Icon = item.icon;

                                    return (
                                        <li key={item.label}>
                                            <Link
                                                href={item.href}
                                                onClick={onNavigate}
                                                className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-background hover:text-primary"
                                            >
                                                <Icon
                                                    size={18}
                                                    strokeWidth={1.8}
                                                    className="shrink-0"
                                                    aria-hidden="true"
                                                />

                                                <span>{item.label}</span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </nav>
                    </div>
                ))}
            </div>
                <ReviewQueueIndicator />
            {/* Bottom information */}
            <div className="shrink-0 border-t border-border p-4">
                <div className="rounded-xl bg-background p-4">
                    <div className="mb-2 flex items-center gap-2">
                        <Crown
                            size={19}
                            strokeWidth={1.8}
                            className="text-primary"
                            aria-hidden="true"
                        />

                        <p className="text-sm font-semibold text-foreground">
                            Keep improving
                        </p>
                    </div>

                    <p className="text-xs leading-relaxed text-muted">
                        Practice regularly and learn from every move you make.
                    </p>
                </div>

                <p className="mt-4 text-center text-xs text-muted">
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
            <aside className="sticky top-0 hidden h-screen w-57 shrink-0 flex-col border-r border-border bg-surface md:flex">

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
                    <Menu
                        size={20}
                        strokeWidth={2}
                        aria-hidden="true"
                    />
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
                className={`fixed inset-y-0 right-0 z-80 flex h-dvh w-64 max-w-[85vw] flex-col border-l border-border bg-surface shadow-2xl transition-transform duration-300 ease-in-out md:hidden ${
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
                        <X
                            size={20}
                            strokeWidth={2}
                            aria-hidden="true"
                        />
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