"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import styles from "./AppSidebar.module.css";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Crown,
  GraduationCap,
  LayoutDashboard,
  Library,
  LoaderCircle,
  MapPinned,
  Menu,
  Puzzle,
  ScanSearch,
  Sparkles,
  Swords,
  X,
  XCircle,
} from "lucide-react";

import { useReviewManager } from "@/app/providers/ReviewManagerProvider";
import { reviewName } from "@/backend/lib/game-review/config";

interface NavItem {
  label: string;
  href: string;
  icon: typeof Swords;
  badge?: string;
  badgeTone?: "gold" | "purple";
}

const navigationGroups: { title: string; items: NavItem[] }[] = [
  {
    title: "WORKSPACE",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Play Chess", href: "/play", icon: Swords },
      { label: "Analysis", href: "/#analysis", icon: ScanSearch },
      { label: "Learn", href: "/#learn", icon: GraduationCap },
    ],
  },
  {
    title: "LIBRARY",
    items: [
      { label: "My Games", href: "/games", icon: Library },
      {
        label: "Openings",
        href: "/openings",
        icon: BookOpen,
        badge: "21",
        badgeTone: "purple",
      },
      {
        label: "Puzzles",
        href: "/puzzles",
        icon: Puzzle,
        badgeTone: "gold",
      },
    ],
  },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href.startsWith("/#")) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ReviewQueueIndicator({ onNavigate }: { onNavigate: () => void }) {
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
    (job) => job.status === "queued" || job.status === "running",
  );

  const runningCount = activeJobs.filter(
    (job) => job.status === "running",
  ).length;

  const queuedCount = activeJobs.filter(
    (job) => job.status === "queued",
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

  // Expand the modal from the sidebar button's dimensions and position.
  useEffect(() => {
    if (!isOpen) return;

    const origin = originRef.current;
    if (!origin) return;

    const firstFrame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;

      const targetWidth = Math.min(672, window.innerWidth - 32);
      const maxHeight = Math.min(680, window.innerHeight * 0.8);
      const targetHeight = Math.min(panel.scrollHeight, maxHeight);
      const targetLeft = (window.innerWidth - targetWidth) / 2;
      const targetTop = (window.innerHeight - targetHeight) / 2;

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

  // Escape key closes review manager.
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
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
      <button
        type="button"
        onClick={openModal}
        aria-label="Open game reviews"
        aria-expanded={isOpen}
        className={styles.review}
      >
        <div
          ref={triggerRef}
          className={styles.icon}
        >
          {activeJobs.length > 0 ? (
            <LoaderCircle size={14} className="animate-spin" />
          ) : (
            <Clock3 size={18} />
          )}

          {activeJobs.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
              {activeJobs.length}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold leading-tight text-foreground">
            Game Reviews
          </p>
          <p className="mt-0.5 truncate text-[10px] leading-tight text-muted">
            {activeJobs.length === 0
              ? "View review manager"
              : `${runningCount} running · ${queuedCount} queued`}
          </p>
        </div>

        <ChevronRight
          size={13}
          className="shrink-0 text-gold/70"
          aria-hidden="true"
        />
      </button>

      {/* Review Manager Portal */}
      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={`fixed inset-0 z-9999 bg-black/65 backdrop-blur-sm transition-opacity duration-500 ${
              phase === "closing"
                ? "pointer-events-none opacity-0"
                : "pointer-events-auto opacity-100"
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
                        Reviews you start will appear here. You can monitor
                        their progress while navigating through the app.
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
                                  <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <Clock3 size={18} />
                                )}
                              </div>

                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {reviewName(job.depth)} · Depth {job.depth} · Game {job.gameId.slice(-6)}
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
                                {job.status === "running"
                                  ? "Running"
                                  : "Queued"}
                              </span>

                              <button
                                type="button"
                                onClick={() => cancelReview(job.id)}
                                disabled={job.progress.phase === "saving"}
                                aria-label="Cancel review"
                                title="Cancel review"
                                className="cursor-pointer rounded-md p-1.5 text-muted transition-colors hover:bg-red-400/10 hover:text-red-400 disabled:invisible"
                              >
                                <XCircle size={17} />
                              </button>
                            </div>
                          </div>

                          {job.status === "running" ? (
                            <>
                              <div className="mb-2 flex justify-between text-xs text-muted">
                                <span>
                                  Move {job.progress.currentMove} of{" "}
                                  {job.progress.totalMoves}
                                </span>
                                <span className="font-semibold text-foreground tabular-nums">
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
                    className="cursor-pointer rounded-lg border border-border px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-background"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`${styles.logo} ${compact ? "size-8" : "size-9"}`}
      >
        <Image
          src="/favicon.svg"
          alt="ChessBuddy"
          width={28}
          height={28}
          className={compact ? "size-5" : "size-6"}
        />
      </div>

      <div className="min-w-0 leading-none">
        <span
          className={`block font-bold tracking-tight text-foreground ${
            compact ? "text-base" : "text-[17px]"
          }`}
        >
          Chess<span className="text-gold">Buddy</span>
        </span>
        {!compact && (
          <span className="mt-0.5 block font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-purple/85">
            {"Your chess buddy"}
          </span>
        )}
      </div>
    </div>
  );
}

function useNavigationGroups() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const practice = pathname === "/puzzles" && searchParams.get("tab") === "practice";

  return navigationGroups.map((group) => ({
    ...group,
    items: group.items.map((item) => {
      const isPuzzles = item.href === "/puzzles";
      return {
        ...item,
        active: isRouteActive(pathname, item.href),
        badge: isPuzzles ? (practice ? "Practice" : "Daily") : item.badge,
        href: isPuzzles && practice ? "/puzzles?tab=practice" : item.href,
      };
    }),
  }));
}

function NavigationTarget({
  href, active, className, title, children, onNavigate, showModes,
}: {
  href: string;
  active: boolean;
  className: string;
  title?: string;
  children: ReactNode;
  onNavigate?: () => void;
  showModes: boolean;
}) {
  const menuId = useId();
  const menu = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!showModes) return;
    const dismiss = () => menu.current?.hidePopover();
    const scroller = trigger.current?.closest("[data-sidebar-scroll]");
    scroller?.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      scroller?.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [showModes]);

  const props = {
    className,
    title,
    "aria-label": title,
    "aria-current": active ? "page" as const : undefined,
  };
  if (!showModes) {
    return <Link href={href} onClick={onNavigate} {...props}>{children}</Link>;
  }

  return (
    <>
      <button
        {...props}
        ref={trigger}
        type="button"
        popoverTarget={menuId}
        className={`${className} min-h-10 w-full cursor-pointer text-left`}
        onClick={(event) => {
          const panel = menu.current;
          if (!panel) return;
          const rect = event.currentTarget.getBoundingClientRect();
          panel.style.left = `${rect.right + 16}px`;
          panel.style.top = `${Math.max(8, Math.min(rect.top - 6, window.innerHeight - 108))}px`;
        }}
      >
        {children}
      </button>
      <nav
        ref={menu}
        id={menuId}
        popover="auto"
        aria-label="Puzzle modes"
        className="fixed inset-auto m-0 w-44 rounded-xl border border-border bg-surface p-1.5 text-foreground shadow-xl shadow-black/40"
      >
        {[
          { tab: "daily", label: "Daily", icon: CalendarDays },
          { tab: "practice", label: "Practice", icon: MapPinned },
        ].map(({ tab, label, icon: Icon }) => {
          const current = active && (href === "/puzzles?tab=practice" ? "practice" : "daily") === tab;
          return (
            <Link
              key={tab}
              href={`/puzzles?tab=${tab}`}
              aria-current={current ? "page" : undefined}
              onClick={() => menu.current?.hidePopover()}
              className="flex items-center gap-2.5 rounded-lg px-3 text-sm font-medium hover:bg-surface-elevated aria-[current=page]:bg-gold/10 aria-[current=page]:text-gold"
            >
              <Icon size={16} aria-hidden />
              {label}
              {current && <Check className="ml-auto" size={14} aria-hidden />}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

function SidebarContent({ onNavigate, desktop = false, compact = false }: {
  onNavigate: () => void;
  desktop?: boolean;
  compact?: boolean;
}) {
  const groups = useNavigationGroups();
  return (
    <div className={styles.content} data-compact={compact} data-sidebar-scroll>
      <div className={styles.scroll}>
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            {!compact && <h2 className={styles.heading}>{group.title}</h2>}
            <ul className={styles.track}>
              {group.items.map(({ label, icon: Icon, href, active, badge, badgeTone }) => (
                <li key={label}>
                  <NavigationTarget
                    href={href}
                    onNavigate={onNavigate}
                    active={active}
                    showModes={desktop && label === "Puzzles"}
                    title={compact ? (label === "Puzzles" ? `Puzzles · ${badge}` : label) : undefined}
                    className={styles.item}
                  >
                    <span className={styles.icon}>
                      <Icon size={19} strokeWidth={1.9} aria-hidden />
                    </span>
                    {!compact && (
                      <>
                        <span className="truncate">{label}</span>
                        <span className="ml-auto flex shrink-0 items-center gap-1">
                          {badge && (
                            <span className={styles.badge} data-tone={badgeTone}>{badge}</span>
                          )}
                          {(active || (desktop && label === "Puzzles")) && (
                            <ChevronRight size={14} aria-hidden />
                          )}
                        </span>
                      </>
                    )}
                  </NavigationTarget>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className={styles.dock}>
        <ReviewQueueIndicator onNavigate={onNavigate} />
        {!compact && (
          <div className="relative flex items-center gap-3 px-2">
            <span aria-hidden className="absolute right-1 font-serif text-4xl text-foreground/5">♔</span>
            <Crown size={18} className="text-gold" aria-hidden />
            <div>
              <p className="text-xs font-bold">Keep improving</p>
              <p className="text-[11px] text-purple">Sharpen calculation daily</p>
            </div>
          </div>
        )}
        <Link
          href="/puzzles"
          onClick={onNavigate}
          className={styles.daily}
          title="Solve Daily Puzzle"
          aria-label="Solve Daily Puzzle"
        >
          <Sparkles size={16} aria-hidden />
          {!compact && "Solve Daily Puzzle"}
        </Link>
        {!compact && (
          <p className="text-center font-mono text-[10px] text-muted">
            ChessBuddy · Learn. Play. Improve.
          </p>
        )}
      </div>
    </div>
  );
}

export default function AppSidebar() {
  const [compact, setCompact] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);

  useEffect(() => {
    if (!isMenuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen]);

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`cb-nav ${styles.shell} sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden lg:flex ${compact ? "w-16 pt-16" : "w-58"}`}
      >
        <button
          type="button"
          className={`${styles.toggle} absolute top-3 right-3 z-10`}
          aria-expanded={!compact}
          aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCompact(!compact)}
        >
          {compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
        {!compact && (
          <div className="flex h-16 shrink-0 items-center px-3.5">
            <Link href="/" className="transition-opacity hover:opacity-90">
              <BrandMark />
            </Link>
          </div>
        )}
        <SidebarContent desktop compact={compact} onNavigate={closeMenu} />
      </aside>

      {/* Mobile header */}
      <header className="cb-nav fixed inset-x-0 top-0 z-60 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 shadow-sm backdrop-blur-md lg:hidden">
        <Link href="/" aria-label="ChessBuddy home" className="shrink-0">
          <BrandMark compact />
        </Link>

        <button
          type="button"
          onClick={() => setIsMenuOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={isMenuOpen}
          aria-controls="mobile-sidebar"
          className={styles.toggle}
        >
          <Menu size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      {/* Mobile overlay */}
      <div
        onClick={closeMenu}
        aria-hidden="true"
        className={`fixed inset-0 z-70 bg-black/60 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden ${
          isMenuOpen ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />

      {/* Mobile sidebar - slides from right */}
      <aside
        id="mobile-sidebar"
        inert={!isMenuOpen}
        aria-label="Mobile navigation"
        aria-hidden={!isMenuOpen}
        className={`${styles.shell} fixed inset-y-0 right-0 z-80 flex h-dvh w-64 max-w-[85vw] flex-col overflow-hidden border-l border-border bg-surface shadow-2xl transition-transform duration-300 ease-in-out lg:hidden ${
          isMenuOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Link href="/" onClick={closeMenu} aria-label="ChessBuddy home">
            <BrandMark compact />
          </Link>

          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close navigation menu"
            className={styles.toggle}
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <SidebarContent onNavigate={closeMenu} />
      </aside>
    </>
  );
}
