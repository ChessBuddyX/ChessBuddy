"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";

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

const MAX_PGN_SIZE = 1024 * 1024;

interface ImportResponse {
  message: string;
  game: {
    _id: string;
    title: string;
  };
}

export default function AppSidebar() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");

  async function handlePgnImport(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");

    try {
      if (!file.name.toLowerCase().endsWith(".pgn")) {
        throw new Error("Please select a PGN file.");
      }

      if (file.size === 0) {
        throw new Error("The selected file is empty.");
      }

      if (file.size > MAX_PGN_SIZE) {
        throw new Error("PGN file must be smaller than 1 MB.");
      }

      setImporting(true);

      const pgn = await file.text();

      const response = await axios.post<ImportResponse>(
        "/api/games/import",
        { pgn }
      );

      const gameId = response.data.game?._id;

      if (!gameId) {
        throw new Error("The imported game ID was not returned.");
      }

      router.push(`/games/${gameId}`);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message || "Unable to import PGN."
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      }
    } finally {
      setImporting(false);

      // Allow importing the same file again.
      event.target.value = "";
    }
  }

  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col border-r border-border bg-surface md:flex">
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

            {/* Import PGN - Library action */}
            {group.title === "LIBRARY" && (
              <div className="mt-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pgn"
                  className="hidden"
                  onChange={handlePgnImport}
                  disabled={importing}
                />

                <button
                  type="button"
                  disabled={importing}
                  onClick={() => fileInputRef.current?.click()}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-background hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span
                    className="flex size-5 items-center justify-center text-lg"
                    aria-hidden="true"
                  >
                    {importing ? "…" : "↥"}
                  </span>

                  <span>
                    {importing ? "Importing PGN..." : "Import PGN"}
                  </span>
                </button>

                {error && (
                  <p className="mt-2 px-3 text-xs leading-relaxed text-red-500">
                    {error}
                  </p>
                )}
              </div>
            )}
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