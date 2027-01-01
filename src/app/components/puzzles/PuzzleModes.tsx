import Link from "next/link";
import { startTransition } from "react";
import { CalendarDays, MapPinned, Zap } from "lucide-react";

export const puzzleModes = [
  { tab: "daily", label: "Daily", icon: CalendarDays },
  { tab: "practice", label: "Practice", icon: MapPinned },
  { tab: "rush", label: "Puzzle Rush", icon: Zap },
] as const;

export type PuzzleTab = (typeof puzzleModes)[number]["tab"];

// Both the desktop menu and the mobile tabs can switch modes locally.
export function switchPuzzleMode(tab: PuzzleTab, href: string, onSelect?: (tab: PuzzleTab) => void) {
  // Rapid taps can get ahead of the transition updating useSearchParams.
  const current = new URLSearchParams(window.location.search);
  if ((current.get("tab") ?? "daily") === tab && !(tab === "practice" && current.has("view"))) return;
  startTransition(() => {
    onSelect?.(tab);
    window.history.pushState(null, "", href);
    if (window.scrollY) window.scrollTo({ top: 0, behavior: "instant" });
  });
}

export function PuzzleModes({ active, level, onSelect }: {
  active: PuzzleTab;
  level: string | null;
  onSelect: (tab: PuzzleTab) => void;
}) {
  return (
    <nav aria-label="Puzzle modes"
      className="relative isolate mx-auto grid w-full max-w-sm grid-cols-3 rounded-xl border border-border bg-surface p-1">
      <span aria-hidden className="absolute inset-y-1 left-1 -z-10 w-[calc((100%-.5rem)/3)] rounded-lg bg-surface-elevated shadow-(--neo-inset) motion-safe:transition-transform motion-safe:duration-[650ms] motion-safe:ease-[cubic-bezier(.22,1,.36,1)]"
        style={{ transform: `translateX(${puzzleModes.findIndex(mode => mode.tab === active) * 100}%)` }} />
      {puzzleModes.map(({ tab, label, icon: Icon }) => {
        const href = `/puzzles?tab=${tab}` + (tab === "practice" && level ? `&level=${encodeURIComponent(level)}` : "");
        return <Link key={tab} prefetch={false} data-allow-repeat="" aria-current={active === tab ? "page" : undefined} href={href}
          onNavigate={event => {
            event.preventDefault();
            switchPuzzleMode(tab, href, onSelect);
          }}
          className="flex touch-manipulation items-center justify-center gap-1 whitespace-nowrap rounded-lg text-[13px] font-semibold text-muted motion-safe:transition-colors hover:text-foreground aria-[current]:text-gold">
          <Icon className="hidden min-[360px]:block" aria-hidden size={15} />{label}
        </Link>;
      })}
    </nav>
  );
}
