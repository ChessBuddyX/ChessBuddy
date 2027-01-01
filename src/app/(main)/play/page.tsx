import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import { guestCookie } from "@/lib/guest";

export const metadata = { title: "Play" };

export default async function PlayChessPage() {
  const guest = (await cookies()).get(guestCookie)?.value === "1";
  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-10 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-widest text-purple">
        Play chess
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
        Take the board
      </h1>

      {!guest && <>
        <Link href="/play/computer" className="group mt-8 flex items-center gap-4 rounded-2xl border border-purple/40 bg-linear-to-r from-purple/15 to-surface p-6 hover:border-purple sm:p-8">
          <span aria-hidden className="text-5xl text-purple">♞</span>
          <div className="flex-1">
            <h2 className="text-xl font-semibold">Play Computer</h2>
            <p className="mt-1 text-sm text-muted">Five opponents · Rapid, Blitz and Bullet</p>
          </div>
          <ArrowRight className="text-purple transition-transform group-hover:translate-x-1" />
        </Link>

        <Link href="/play/custom" className="group mt-4 flex items-center gap-4 rounded-2xl border border-gold/30 bg-linear-to-r from-gold/10 to-surface p-6 hover:border-gold sm:p-8">
          <SlidersHorizontal size={35} className="shrink-0 text-gold" />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold">Play with customized bots</h2>
            <p className="mt-1 text-sm text-muted">Create your own opponent. Choose a voice, playing style and rating from 500 to 3000.</p>
          </div>
          <ArrowRight className="shrink-0 text-gold transition-transform group-hover:translate-x-1" />
        </Link>
      </>}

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
            Find saved games in My Games.
          </p>
        </div>
        <Link
          className="group inline-flex items-center gap-3 rounded-xl bg-gold px-5 py-3 text-sm font-bold text-primary-foreground hover:brightness-110"
          href="/analysis"
        >
          Open analysis
          <ArrowRight
            aria-hidden="true"
            size={17}
            className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
          />
        </Link>
      </div>

      <Link href="/play/local" className="mb-8 flex items-center gap-4 rounded-2xl border border-border bg-surface p-6 hover:border-primary">
        <span aria-hidden className="text-5xl text-primary">♞</span>
        <div className="flex-1"><h2 className="text-xl font-semibold">Local match</h2>
          <p className="mt-1 text-sm text-muted">Share a board with a friend on this device.</p></div>
        <ArrowRight size={20} />
      </Link>
      <p className="text-sm text-muted">Coming soon · Online chess</p>
    </div>
  );
}
