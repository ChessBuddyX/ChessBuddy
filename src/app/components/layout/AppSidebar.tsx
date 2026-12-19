
"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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



function ReviewQueueIndicator({
    onNavigate,
}: {
    onNavigate: () => void;
}) {
    const { jobs, cancelReview } = useReviewManager();

    const [isOpen, setIsOpen] = useState(false);
    const [phase, setPhase] = useState<"opening" | "open" | "closing">("opening");

    const [geometry, setGeometry] = useState({
        left: 0,
        top: 0,
        width: 0,
        height: 0,
        radius: 12,
    });

    const triggerRef = useRef<HTMLDivElement>(null);
    const dialogRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const isClosingRef = useRef(false);

    const originRef = useRef<{
        left: number;
        top: number;
        width: number;
        height: number;
    } | null>(null);

    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const activeJobs = jobs.filter(
        (job) => job.status === "queued" || job.status === "running"
    );

    const runningCount = activeJobs.filter(
        (job) => job.status === "running"
    ).length;

    const queuedCount = activeJobs.filter(
        (job) => job.status === "queued"
    ).length;

    const openModal = () => {
    if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
    }

    isClosingRef.current = false;

    const button = triggerRef.current?.parentElement;
    const rect = button?.getBoundingClientRect();

    if (!rect) return;

    const origin = {
        left: rect.right - 8,
        top: rect.top + rect.height / 2 - 16,
        width: 32,
        height: 32,
    };

    originRef.current = origin;

    setGeometry({
        ...origin,
        radius: 12,
    });

    setPhase("opening");
    setIsOpen(true);

    onNavigate();
};

    const closeModal = () => {
    if (isClosingRef.current) return;

    isClosingRef.current = true;
    setPhase("closing");

    const origin = originRef.current;

    if (!origin) {
        setIsOpen(false);
        return;
    }

    setGeometry({
        ...origin,
        radius: 12,
    });

    if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
    }

    closeTimerRef.current = setTimeout(() => {
        setIsOpen(false);
        isClosingRef.current = false;
        closeTimerRef.current = null;
    }, 900);
};

    // Expand the actual window from the icon's dimensions and position.
    useEffect(() => {
        if (!isOpen) return;

        const origin = originRef.current;

        if (!origin) return;

        const firstFrame = requestAnimationFrame(() => {
            const panel = panelRef.current;

            if (!panel) return;

            const targetWidth = Math.min(672, window.innerWidth - 32);
            const maxHeight = Math.min(680, window.innerHeight * 0.8);

            const targetHeight = Math.min(
                panel.scrollHeight,
                maxHeight
            );

            const targetLeft = (window.innerWidth - targetWidth) / 2;
            const targetTop = (window.innerHeight - targetHeight) / 2;

            // Make sure the browser paints the starting icon-sized window.
            void dialogRef.current?.offsetWidth;

            requestAnimationFrame(() => {
                setGeometry({
                    left: targetLeft,
                    top: targetTop,
                    width: targetWidth,
                    height: targetHeight,
                    radius: 20,
                });

                setPhase("open");
            });
        });

        return () => cancelAnimationFrame(firstFrame);
    }, [isOpen]);

    // Escape key.
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                closeModal();
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    useEffect(() => {
        return () => {
            if (closeTimerRef.current) {
                clearTimeout(closeTimerRef.current);
            }
        };
    }, []);

    return (
        <>
            {/* Sidebar review button */}
            <div className="mb-6 px-4">
                <button
                    type="button"
                    onClick={openModal}
                    aria-label="Open game reviews"
                    aria-expanded={isOpen}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-gold/20 bg-gold/5 px-3 py-2.5 text-left transition-colors hover:border-gold/40 hover:bg-gold/10"
                >
                    {/* Animation originates from this icon */}
                    <div
                        ref={triggerRef}
                        className="relative flex size-8 shrink-0 items-center justify-center rounded-lg bg-gold/10 text-gold"
                    >
                        {activeJobs.length > 0 ? (
                            <LoaderCircle size={17} className="animate-spin" />
                        ) : (
                            <Clock3 size={17} />
                        )}

                        {activeJobs.length > 0 && (
                            <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-gold text-[9px] font-bold text-black">
                                {activeJobs.length}
                            </span>
                        )}
                    </div>

                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground">
                            Game Reviews
                        </p>

                        <p className="mt-0.5 text-[10px] text-muted">
                            {activeJobs.length === 0
                                ? "View review manager"
                                : `${runningCount} running · ${queuedCount} queued`}
                        </p>
                    </div>

                    <Clock3 size={15} className="shrink-0 text-gold" />
                </button>
            </div>

            {/* Review Manager Portal */}
            {isOpen &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        className={`fixed inset-0 z-9999 bg-black/65 backdrop-blur-sm transition-opacity duration-500 ${
    phase === "closing"
        ? "pointer-events-none opacity-0"
        : "pointer-events-auto opacity-100"
} ${
    phase === "closing"
        ? "pointer-events-none opacity-0"
        : "pointer-events-auto opacity-100"
} ${
    phase === "closing"
        ? "pointer-events-none opacity-0"
        : "pointer-events-auto opacity-100"
} ${
                            phase === "opening" || phase === "open"
                                ? "opacity-100"
                                : "opacity-0"
                        }`}
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeModal();
                            }
                        }}
                    >
                        {/* Animated window shell */}
                        <div
                            ref={dialogRef}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="review-manager-title"
                            style={{
                                position: "fixed",
                                left: geometry.left,
                                top: geometry.top,
                                width: geometry.width,
                                height: geometry.height,
                                maxWidth: "calc(100vw - 32px)",
                                maxHeight: "80dvh",
                                borderRadius: geometry.radius,
                                overflow: "hidden",
                                transition: [
                                    "left 900ms cubic-bezier(0.16, 1, 0.3, 1)",
                                    "top 900ms cubic-bezier(0.16, 1, 0.3, 1)",
                                    "width 900ms cubic-bezier(0.16, 1, 0.3, 1)",
                                    "height 900ms cubic-bezier(0.16, 1, 0.3, 1)",
                                    "border-radius 900ms cubic-bezier(0.16, 1, 0.3, 1)",
                                ].join(", "),
                                willChange: "left, top, width, height",
                            }}
                            className="border border-border bg-surface shadow-2xl"
                        >
                            {/* Content fades in after the window expands */}
                            <div
                                ref={panelRef}
                                style={{
                                    width: Math.min(672, window.innerWidth - 32),
                                    opacity: phase === "open" ? 1 : 0,
                                    transition: "opacity 180ms ease 180ms",
                                }}
                                className="flex max-h-[80dvh] flex-col"
                            >
                                {/* Header */}
                                <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-gold/10 text-gold">
                                            <Clock3 size={20} />
                                        </div>

                                        <div>
                                            <h2
                                                id="review-manager-title"
                                                className="text-base font-semibold text-foreground"
                                            >
                                                Review Manager
                                            </h2>

                                            <p className="mt-0.5 text-xs text-muted">
                                                Manage your running and queued reviews
                                            </p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        aria-label="Close review manager"
                                        className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-background hover:text-foreground"
                                    >
                                        <X size={19} />
                                    </button>
                                </div>

                                {/* Summary */}
                                <div className="grid shrink-0 grid-cols-3 gap-3 border-b border-border p-5">
                                    <div className="rounded-xl border border-border bg-background p-3">
                                        <p className="text-xs text-muted">Total active</p>
                                        <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">
                                            {activeJobs.length}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-border bg-background p-3">
                                        <p className="text-xs text-muted">Running</p>
                                        <p className="mt-1 text-2xl font-bold text-gold tabular-nums">
                                            {runningCount}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-border bg-background p-3">
                                        <p className="text-xs text-muted">Queued</p>
                                        <p className="mt-1 text-2xl font-bold text-purple tabular-nums">
                                            {queuedCount}
                                        </p>
                                    </div>
                                </div>

                                {/* Active reviews */}
                                <div className="min-h-0 flex-1 overflow-y-auto p-5">
                                    <div className="mb-4 flex items-center justify-between">
                                        <h3 className="text-sm font-semibold text-foreground">
                                            Active reviews
                                        </h3>

                                        <span className="text-xs text-muted">
                                            Maximum 2 running at a time
                                        </span>
                                    </div>

                                    {activeJobs.length === 0 ? (
                                        <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background p-6 text-center">
                                            <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-gold/10 text-gold">
                                                <Clock3 size={23} />
                                            </div>

                                            <p className="text-sm font-semibold text-foreground">
                                                No active reviews
                                            </p>

                                            <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
                                                Reviews you start will appear here.
                                                You can monitor their progress while
                                                navigating through the app.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {activeJobs.map((job) => (
                                                <div
                                                    key={job.id}
                                                    className="rounded-xl border border-border bg-background p-4"
                                                >
                                                    <div className="mb-3 flex items-start justify-between gap-3">
                                                        <div className="flex min-w-0 items-center gap-3">
                                                            <div
                                                                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                                                                    job.status === "running"
                                                                        ? "bg-gold/10 text-gold"
                                                                        : "bg-purple/10 text-purple"
                                                                }`}
                                                            >
                                                                {job.status === "running" ? (
                                                                    <LoaderCircle size={18} className="animate-spin" />
                                                                ) : (
                                                                    <Clock3 size={18} />
                                                                )}
                                                            </div>

                                                            <div className="min-w-0">
                                                                <p className="truncate text-sm font-semibold text-foreground">
                                                                    Game {job.gameId.slice(-6)}
                                                                </p>

                                                                <p className="mt-1 text-xs text-muted">
                                                                    {job.status === "running"
                                                                        ? job.progress.phase === "saving"
                                                                            ? "Saving review..."
                                                                            : "Analyzing with Stockfish..."
                                                                        : "Waiting for an available worker"}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="flex shrink-0 items-center gap-2">
                                                            <span
                                                                className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                                                                    job.status === "running"
                                                                        ? "bg-gold/10 text-gold"
                                                                        : "bg-purple/10 text-purple"
                                                                }`}
                                                            >
                                                                {job.status === "running" ? "Running" : "Queued"}
                                                            </span>

                                                            <button
                                                                type="button"
                                                                onClick={() => cancelReview(job.id)}
                                                                aria-label="Cancel review"
                                                                title="Cancel review"
                                                                className="rounded-md p-1.5 text-muted transition-colors hover:bg-red-400/10 hover:text-red-400"
                                                            >
                                                                <XCircle size={17} />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {job.status === "running" ? (
                                                        <>
                                                            <div className="mb-2 flex justify-between text-xs text-muted">
                                                                <span>
                                                                    Move {job.progress.currentMove} of {job.progress.totalMoves}
                                                                </span>

                                                                <span className="font-semibold tabular-nums text-foreground">
                                                                    {job.progress.percent}%
                                                                </span>
                                                            </div>

                                                            <div className="h-2 overflow-hidden rounded-full bg-surface-elevated">
                                                                <div
                                                                    className="h-full rounded-full bg-gold transition-all duration-300"
                                                                    style={{
                                                                        width: `${job.progress.percent}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <div className="h-2 overflow-hidden rounded-full bg-surface-elevated">
                                                            <div className="h-full w-1/3 animate-pulse rounded-full bg-purple" />
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Footer */}
                                <div className="flex shrink-0 items-center justify-between border-t border-border px-5 py-3">
                                    <p className="text-[11px] text-muted">
                                        Reviews continue while you navigate the app.
                                    </p>

                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        className="rounded-lg border border-border px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-background"
                                    >
                                        Done
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </>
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

            {/* Review manager */}
            <ReviewQueueIndicator onNavigate={onNavigate} />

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
            <aside className="fixed inset-y-0 left-0 z-50 hidden h-dvh w-57 shrink-0 flex-col border-r border-border bg-surface md:flex">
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

            {/* Mobile sidebar */}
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
