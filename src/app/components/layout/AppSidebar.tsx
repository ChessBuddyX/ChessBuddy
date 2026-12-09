
import Link from "next/link";

const navigationGroups = [
  {
    title: "WORKSPACE",
    items: [
      {
        label: "Play Chess",
        href: "/#play",
        icon: "♟",
      },
      {
        label: "Analysis",
        href: "/#analysis",
        icon: "⌕",
      },
      {
        label: "Learn",
        href: "/#learn",
        icon: "♘",
      },
    ],
  },
  {
    title: "LIBRARY",
    items: [
      {
        label: "My Games",
        href: "/#games",
        icon: "▤",
      },
      {
        label: "Openings",
        href: "/#openings",
        icon: "♜",
      },
      {
        label: "Puzzles",
        href: "/#puzzles",
        icon: "◇",
      },
    ],
  },
];

export default function AppSidebar() {
  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col border-r border-border bg-surface md:flex">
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
      <div className="border-t border-border p-4">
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

        <p className="mt-4 text-center text-xs text-muted">
          Chessmind · Learn. Play. Improve.
        </p>
      </div>
    </aside>
  );
}
