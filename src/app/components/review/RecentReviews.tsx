"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import axios from "axios";
import { ArrowRight } from "lucide-react";
import type { ClassificationCounts } from "@/types/game-review";

type Game = { id: string; title: string; updatedAt: string };
type Side = { accuracy: number; counts: ClassificationCounts };
type Summary = { white: Side; black: Side };

export default function RecentReviews({ games }: { games: Game[] }) {
  const recent = [...games]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const ids = recent.map((g) => g.id).join(",");
  const [results, setResults] = useState<{
    ids: string;
    rows: (Summary | null)[];
    failed: boolean;
  }>();
  const [color, setColor] = useState<"white" | "black">("white");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, timeout: 8000 };
    const requests = ids.split(",").map(async (id) => {
      const { data } = await axios.get<{
        needsAnalysis?: boolean;
        review?: Summary;
      }>(`/api/games/${id}/review`, options);
      if (data.needsAnalysis || !data.review) return null;
      const { white, black } = data.review;
      if (
        ![white, black].every(
          (side) => side?.counts && Number.isFinite(side.accuracy),
        )
      )
        return null;
      return data.review;
    });
    Promise.allSettled(requests).then((items) => {
      if (!controller.signal.aborted)
        setResults({
          ids,
          rows: items.map((item) =>
            item.status === "fulfilled" ? item.value : null,
          ),
          failed: items.some((item) => item.status === "rejected"),
        });
    });
    return () => controller.abort();
  }, [ids]);

  const latest = recent[0];
  if (!latest) return null;
  const samples = recent.flatMap((game, i) => {
    const side = results?.ids === ids && results.rows[i]?.[color];
    return side ? [{ game, ...side }] : [];
  });
  const errors = samples.filter((s) => s.counts.blunder || s.counts.mistake);
  const target = errors[0] ?? samples[0];
  return (
    <section className="mb-6 grid gap-5 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-2">
      <div className="min-w-0">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-purple">
          Last updated
        </h2>
        <p className="my-2 truncate text-lg font-semibold" title={latest.title}>
          {latest.title}
        </p>
        <Link
          href={`/games/${latest.id}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gold hover:underline"
        >
          Resume game <ArrowRight size={16} />
        </Link>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Recent accuracy</h2>
          <div className="flex rounded-lg bg-background p-1">
            {(["white", "black"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className="min-h-10 rounded-md px-3 text-xs font-semibold capitalize text-muted aria-pressed:bg-surface-elevated aria-pressed:text-gold"
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        {results?.ids !== ids ? (
          <p role="status" className="mt-3 animate-pulse text-sm text-muted">
            Checking recent reviews…
          </p>
        ) : (
          <div aria-live="polite" className="mt-2 text-sm text-muted">
            {target ? (
              <>
                <ol
                  className="flex gap-2"
                  aria-label="Accuracy from oldest to newest by last edit"
                >
                  {[...samples].reverse().map((s) => (
                    <li key={s.game.id} className="min-w-0 flex-1">
                      <Link
                        href={`/games/${s.game.id}/review`}
                        title={s.game.title}
                        aria-label={`${s.game.title}, ${color} accuracy ${s.accuracy}%`}
                        className="block py-2 text-xs tabular-nums"
                      >
                        {Math.round(s.accuracy)}%
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-background">
                          <span
                            className="block h-full bg-purple"
                            style={{ width: s.accuracy + "%" }}
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
                <p>
                  {samples.length} reviewed out of {recent.length} recent games
                  · Newest last
                </p>
                <Link
                  className="mt-2 block text-gold hover:underline"
                  href={`/games/${target.game.id}/review`}
                >
                  {errors.length
                    ? `Mistakes or blunders in ${errors.length} of ${samples.length}. Revisit the latest one →`
                    : "Explore the latest review →"}
                </Link>
              </>
            ) : (
              !results.failed && (
                <p>
                  Generate a Game Review to see accuracy for each side here.
                </p>
              )
            )}
            {results.failed && <p>Some recent reviews could not be loaded.</p>}
          </div>
        )}
      </div>
    </section>
  );
}
