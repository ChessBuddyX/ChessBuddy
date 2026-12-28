import Link from "next/link";
import { ArrowRight } from "lucide-react";

const modes = [
  {
    piece: "♞︎",
    title: "Local match",
    text: "Share a board with a friend on this device.",
    accent: "purple",
  },
  {
    piece: "♜︎",
    title: "Online chess",
    text: "Find an opponent and play online.",
    accent: "gold",
  },
] as const;

export default function PlayChessPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-10 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-widest text-purple">
        Play chess
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
        Take the board
      </h1>

      <Link href="/play/computer" className="group mt-8 flex items-center gap-4 rounded-2xl border border-purple/40 bg-linear-to-r from-purple/15 to-surface p-6 hover:border-purple sm:p-8">
        <span aria-hidden className="text-5xl text-purple">♞</span>
        <div className="flex-1">
          <h2 className="text-xl font-semibold">Play Computer</h2>
          <p className="mt-1 text-sm text-muted">Five opponents · Rapid, Blitz and Bullet</p>
        </div>
        <ArrowRight className="text-purple transition-transform group-hover:translate-x-1" />
      </Link>

      <div className="relative isolate my-8 flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded-2xl border border-gold/25 bg-surface p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-br from-purple/10 via-transparent to-gold/5"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 -z-10 rounded-xl border border-white/5"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 right-[28%] -z-10 hidden select-none font-serif text-[180px] leading-none text-purple/10 lg:block"
        >
          ♛︎
        </span>
        <div>
          <h2 className="font-serif text-xl font-semibold">Analysis board</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
            Play both sides, import a PGN or explore variations with Stockfish.
            Your saved games are here too.
          </p>
        </div>
        <Link
          className="group inline-flex items-center gap-3 rounded-xl bg-gold px-5 py-3 text-sm font-bold text-primary-foreground hover:brightness-110"
          href="/games"
        >
          Open games
          <ArrowRight
            aria-hidden="true"
            size={17}
            className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
          />
        </Link>
      </div>

      <h2 className="mb-4 text-lg font-semibold">Coming soon</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {modes.map(({ piece, title, text, accent }, index) => {
          const purple = accent === "purple";
          return (
            <article
              key={title}
              className={`group relative isolate overflow-hidden rounded-xl border bg-surface p-5 transition-colors duration-300 ${
                purple
                  ? "border-purple/25 hover:border-purple/50"
                  : "border-gold/20 hover:border-gold/45"
              }`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -right-12 -top-16 -z-10 size-44 rounded-full blur-3xl ${
                  purple ? "bg-purple/20" : "bg-gold/10"
                }`}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-1.5 -z-10 rounded-lg border border-white/5"
              />
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -bottom-6 -right-3 -z-10 select-none font-serif text-[116px] leading-none motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:-translate-y-1 ${
                  purple ? "text-purple/10" : "text-gold/5"
                }`}
              >
                {piece}
              </span>

              {/* Keep the original 22px icon row so the card height stays compact. */}
              <div aria-hidden="true" className="flex h-5.5 items-center justify-between">
                <span
                  className={`grid size-8 place-items-center rounded-lg border font-serif text-[23px] leading-none shadow-inner ${
                    purple
                      ? "border-purple/30 bg-purple/10 text-purple"
                      : "border-gold/25 bg-gold/10 text-gold"
                  }`}
                >
                  {piece}
                </span>
                <span className="font-mono text-[11px] tracking-widest text-muted">
                  0{index + 1}{" "}
                  <span className={purple ? "text-purple" : "text-gold"}>/</span>{" "}
                  0{modes.length}
                </span>
              </div>
              <h3 className="mt-4 font-serif text-lg font-semibold leading-6 tracking-tight">
                {title}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
