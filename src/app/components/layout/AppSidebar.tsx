"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import styles from "./AppSidebar.module.css";
import { achievementLabel, useSettingsCount, useUnreadAchievementCount } from "../AchievementNotices";
import { NotificationBadge } from "../NotificationBadge";
import { puzzleModes, switchPuzzleMode } from "../puzzles/PuzzleModes";
import Image from "next/image";
import Link from "next/link";
import { useGuest } from "../guest/GuestProvider";
import { LockKeyhole, LogIn } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { memo, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  BookOpen,
  Check,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  Library,
  Menu,
  Puzzle,
  ScanSearch,
  Settings,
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
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Play Chess", href: "/play", icon: Swords },
      { label: "Analysis", href: "/analysis", icon: ScanSearch },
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
          <span className="mt-0.5 block translate-y-[8px] font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-purple/85">
            {"Your chess buddy"}
          </span>
        )}
      </div>
    </div>
  );
}

function useNavigationGroups() {
  const { guest } = useGuest();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = pathname === "/puzzles" ? searchParams.get("tab") : null;
  const mode = puzzleModes.find(item => item.tab === tab) ?? puzzleModes[0];

  return navigationGroups.map((group) => ({
    ...group,
    items: group.items.map((item) => {
      const isPuzzles = item.href === "/puzzles";
      return {
        ...item,
        icon: guest && item.href === "/games" ? LockKeyhole : item.icon,
        active: isRouteActive(pathname, item.href),
        badge: isPuzzles ? (mode.tab === "rush" ? "Rush" : mode.label) : item.badge,
        href: isPuzzles ? `/puzzles?tab=${mode.tab}` : item.href,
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
    return <Link href={href} prefetch={false} onClick={onNavigate} {...props}>{children}</Link>;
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
          const alongside = rect.right + 200 <= window.innerWidth;
          const anchor = alongside ? rect.top - 6 : rect.top - 158;
          const top = Math.max(8, Math.min(anchor, window.innerHeight - 158));
          panel.style.left = `${alongside ? rect.right + 16 : Math.max(8, rect.right - 176)}px`;
          panel.style.top = `${top}px`;
          panel.style.transformOrigin = alongside ? `left ${rect.top + rect.height / 2 - top}px` : "bottom right";
        }}
      >
        {children}
      </button>
      <nav
        ref={menu}
        id={menuId}
        popover="auto"
        aria-label="Puzzle modes"
        className="origin-popover fixed inset-auto m-0 w-44 rounded-xl border border-border bg-surface p-1.5 text-foreground shadow-xl shadow-black/40"
      >
        {puzzleModes.map(({ tab, label, icon: Icon }) => {
          const current = active && href === `/puzzles?tab=${tab}`;
          return (
            <Link
              key={tab}
              href={`/puzzles?tab=${tab}`}
              prefetch={false}
              data-allow-repeat=""
              onNavigate={event => {
                if (!active) return;
                event.preventDefault();
                switchPuzzleMode(tab, `/puzzles?tab=${tab}`);
              }}
              aria-current={current ? "page" : undefined}
              onClick={() => { menu.current?.hidePopover(); onNavigate?.(); }}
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

const SidebarContent = memo(function SidebarContent({ onNavigate, compact = false, desktop = false, unread }: {
  onNavigate: () => void;
  unread: number;
  compact?: boolean;
  desktop?: boolean;
}) {
  const groups = useNavigationGroups();
  const { guest, prompt } = useGuest();
  const settingsCount = useSettingsCount();
  const settingsActive = usePathname().startsWith("/settings");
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
                    title={compact ? (label === "Puzzles" ? `Puzzles · ${badge}` :
                      unread && href === "/dashboard" ? "Dashboard · " + achievementLabel(unread) : label) : undefined}
                    className={styles.item}
                  >
                    <span className={styles.icon}>
                      <Icon size={19} strokeWidth={1.9} aria-hidden />
                      {href === "/dashboard" && <NotificationBadge count={unread} label={achievementLabel(unread)} />}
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
        {guest && <button className={styles.item} aria-label="Guest · Log in or sign up" onClick={() => { onNavigate(); prompt("account"); }}>
          <span className={styles.icon}><LogIn size={19}/></span>
          {!compact && <span className="text-left">Guest · Log in</span>}
        </button>}
        <hr aria-hidden="true" className={styles.divider} />
        <Link href="/settings" prefetch={false} onClick={onNavigate} className={styles.item}
          aria-current={settingsActive ? "page" : undefined}
          aria-label={settingsCount ? "Settings, " + settingsCount + " new rewards" : "Settings"} title={compact ? "Settings" : undefined}>
          <span className={styles.icon}><Settings size={19} aria-hidden /><NotificationBadge count={settingsCount} /></span>
          {!compact && "Settings"}
        </Link>
      </div>
    </div>
  );
});

export default function AppSidebar() {
  const pathname = usePathname();
  const count = useUnreadAchievementCount();
  const unread = pathname === "/dashboard" ? 0 : count;
  const total = unread + useSettingsCount();
  const [compact, setCompact] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const closeMenu = useCallback(() => setIsMenuOpen(false), []);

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
            <Link href="/" prefetch={false} className="transition-opacity hover:opacity-90">
              <BrandMark />
            </Link>
          </div>
        )}
        <SidebarContent desktop compact={compact} unread={unread} onNavigate={closeMenu} />
      </aside>

      {/* Mobile header */}
      <header className={`cb-nav fixed inset-x-0 top-0 z-60 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 shadow-sm backdrop-blur-md lg:hidden ${pathname === "/puzzles" ? styles.puzzleHeader : ""}`}>
        <Link href="/" prefetch={false} aria-label="ChessBuddy home" className="shrink-0">
          <BrandMark compact />
        </Link>

        <button
          type="button"
          onClick={() => setIsMenuOpen(true)}
          aria-label={total ? "Open navigation menu, " + total + " new rewards" : "Open navigation menu"}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-sidebar"
          className={`${styles.toggle} relative`}
        >
          <Menu size={20} strokeWidth={2} aria-hidden="true" />
          <NotificationBadge count={total} />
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
          <Link href="/" prefetch={false} onClick={closeMenu} aria-label="ChessBuddy home">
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

        <SidebarContent unread={unread} onNavigate={closeMenu} />
      </aside>
    </>
  );
}
