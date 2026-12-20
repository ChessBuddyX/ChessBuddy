"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Crown,
  GraduationCap,
  Library,
  Menu,
  Puzzle,
  ScanSearch,
  Sparkles,
  Swords,
  X,
} from "lucide-react";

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
        badge: "Daily",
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

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl border border-gold/25 bg-linear-to-br from-gold/15 via-surface-elevated to-purple/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ${compact ? "size-9" : "size-10"
          }`}
      >
        <Image
          src="/favicon.svg"
          alt="ChessBuddy"
          width={30}
          height={30}
          className={compact ? "size-6" : "size-7"}
        />
      </div>

      <div className="min-w-0 leading-none">
        <span
          className={`block font-bold tracking-tight text-foreground ${compact ? "text-base" : "text-lg"
            }`}
        >
          Chess<span className="text-black bg-gold p-1 ml-0.5 font-bold">Buddy</span>
        </span>
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {/* Navigation */}
      <div className="relative flex-1 overflow-y-auto px-3.5 py-5">
        {navigationGroups.map((group) => (
          <div key={group.title} className="mb-6 last:mb-2">
            <div className="mb-2.5 flex items-center gap-2 px-2.5">
              <h2 className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted/85">
                {group.title}
              </h2>
              <span className="h-px flex-1 bg-border/60" aria-hidden="true" />
            </div>

            <nav aria-label={group.title}>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(pathname, item.href);

                  return (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={`group relative flex items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 text-sm font-medium transition-all duration-200 ${active
                            ? "border-gold/30 bg-surface-elevated text-foreground shadow-[0_8px_20px_rgba(0,0,0,0.28)]"
                            : "border-transparent text-muted hover:border-border/80 hover:bg-background/70 hover:text-foreground"
                          }`}
                      >
                        {/* Active left glow bar */}
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute top-2 bottom-2 left-0 w-0.5 rounded-r-full bg-gold shadow-[0_0_8px_var(--gold)]"
                          />
                        )}

                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex size-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${active
                                ? "border-gold/35 bg-gold/15 text-gold"
                                : "border-border/70 bg-background/70 text-muted group-hover:border-purple/35 group-hover:text-purple"
                              }`}
                          >
                            <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                          </span>

                          <span
                            className={`truncate ${active ? "font-semibold text-foreground" : ""
                              }`}
                          >
                            {item.label}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {item.badge && (
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${item.badgeTone === "gold"
                                  ? "border-gold/30 bg-gold/10 text-gold"
                                  : "border-purple/30 bg-purple/10 text-purple"
                                }`}
                            >
                              {item.badge}
                            </span>
                          )}

                          {active && (
                            <ChevronRight
                              size={13}
                              className="text-gold"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        ))}
      </div>

      {/* Bottom information card */}
      <div className="relative shrink-0 border-t border-border/80 p-3.5">
        <div className="relative overflow-hidden rounded-2xl border border-purple/25 bg-linear-to-br from-surface-elevated/90 via-background to-background p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 -bottom-4 select-none font-serif text-6xl text-foreground/4"
          >
            ♔
          </span>

          <div className="relative flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-gold">
              <Crown size={14} strokeWidth={2} aria-hidden="true" />
            </span>

            <div>
              <p className="text-xs font-bold text-foreground">Keep improving</p>
              <p className="text-[10px] text-purple">Daily tactical habit</p>
            </div>
          </div>

          <p className="relative mt-2.5 text-[11px] leading-relaxed text-muted">
            Sharpen calculation and review every critical idea on the board.
          </p>

          <Link
            href="/puzzles"
            onClick={onNavigate}
            className="relative mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-gold/35 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold transition-all hover:border-gold hover:bg-primary hover:text-primary-foreground"
          >
            <Sparkles size={12} aria-hidden="true" />
            Solve Daily Puzzle
          </Link>
        </div>

        <p className="mt-3 text-center font-mono text-[10px] tracking-wider text-muted/75">
          ChessBuddy · Learn. Play. Improve.
        </p>
      </div>
    </>
  );
}

export default function AppSidebar() {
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
      <aside className="sticky top-0 hidden h-dvh w-58 shrink-0 flex-col overflow-hidden border-r border-border bg-surface md:flex">
        {/* Subtle ambient corner glows */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -left-14 size-36 rounded-full bg-purple/12 blur-2xl"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-16 size-36 rounded-full bg-gold/8 blur-2xl"
        />

        {/* Desktop branding */}
        <div className="relative flex h-16 shrink-0 items-center border-b border-border/80 px-4">
          <Link href="/" className="transition-opacity hover:opacity-90">
            <BrandMark />
          </Link>
        </div>

        <SidebarContent onNavigate={closeMenu} />
      </aside>

      {/* Mobile header */}
      <header className="fixed inset-x-0 top-0 z-60 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 shadow-sm backdrop-blur-md md:hidden">
        <Link href="/" aria-label="ChessBuddy home">
          <BrandMark compact />
        </Link>

        {/* Hamburger on right */}
        <button
          type="button"
          onClick={() => setIsMenuOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={isMenuOpen}
          aria-controls="mobile-sidebar"
          className="flex size-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-background/70 text-foreground transition-colors hover:border-gold/40 hover:text-gold"
        >
          <Menu size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      {/* Mobile overlay */}
      <div
        onClick={closeMenu}
        aria-hidden="true"
        className={`fixed inset-0 z-70 bg-black/60 backdrop-blur-[2px] transition-opacity duration-300 md:hidden ${isMenuOpen ? "visible opacity-100" : "invisible opacity-0"
          }`}
      />

      {/* Mobile sidebar - slides from right */}
      <aside
        id="mobile-sidebar"
        aria-label="Mobile navigation"
        aria-hidden={!isMenuOpen}
        className={`fixed inset-y-0 right-0 z-80 flex h-dvh w-64 max-w-[85vw] flex-col overflow-hidden border-l border-border bg-surface shadow-2xl transition-transform duration-300 ease-in-out md:hidden ${isMenuOpen ? "translate-x-0" : "translate-x-full"
          }`}
      >
        {/* Mobile drawer header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Link href="/" onClick={closeMenu} aria-label="ChessBuddy home">
            <BrandMark compact />
          </Link>

          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close navigation menu"
            className="flex size-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-background/60 text-muted transition-colors hover:border-gold/40 hover:text-foreground"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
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
