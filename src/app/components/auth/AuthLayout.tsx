import type { ReactNode } from "react";
import Link from "next/link";
import styles from "./Auth.module.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={`${styles.page} bg-background text-foreground`}>
      <div className="mx-auto grid min-h-dvh w-full max-w-7xl lg:grid-cols-2">
        {/* Left branding panel */}
        <section className={`${styles.brand} relative hidden flex-col justify-between overflow-hidden border-r border-foreground/10 bg-foreground/2.5 lg:flex`}>
          <Link href="/" className="flex w-fit items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-2xl text-primary-foreground">
              ♞
            </span>

            <span className="text-xl font-bold tracking-tight">ChessBuddy</span>
          </Link>

          <div className="relative z-10 max-w-lg">
            <div className={`${styles.tagline} mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-sm text-primary`}>
              <span className="h-2 w-2 rounded-full bg-primary" />
              Your chess journey starts here
            </div>

            <h1 className="font-bold leading-tight tracking-tight">
              Think better.
              <br />
              Play smarter.
              <br />
              <span className="text-primary">
                Master chess.
              </span>
            </h1>

            <p className="mt-4 max-w-md text-base leading-6 text-foreground/60">
              Analyze your moves, explore variations, understand your mistakes,
              and improve your game one move at a time.
            </p>
          </div>

          <div className="relative z-10">
            <div className={`${styles.tiles} grid grid-cols-3 gap-3`}>
              {[
                { label: "Learn", symbol: "♟" },
                { label: "Analyze", symbol: "⌕" },
                { label: "Improve", symbol: "♛" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="neo-tile rounded-xl border border-foreground/10 bg-background/70 p-3"
                >
                  <div className="text-2xl text-primary">
                    {item.symbol}
                  </div>

                  <p className="mt-2 text-sm font-medium">{item.label}</p>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs text-foreground/40">
              {/* © {new Date().getFullYear()} ChessBuddy */}© 2026 ChessBuddy
            </p>
          </div>

          {/* Decorative chessboard pattern */}
          <div className="pointer-events-none absolute -right-24 top-1/4 grid rotate-12 grid-cols-4 opacity-[0.035]">
            {Array.from({ length: 16 }).map((_, index) => (
              <div
                key={index}
                className={`h-20 w-20 ${
                  (Math.floor(index / 4) + (index % 4)) % 2 === 0
                    ? "bg-foreground"
                    : "bg-transparent"
                }`}
              />
            ))}
          </div>
        </section>

        {/* Right form panel */}
        <section className={`${styles.panel} flex min-w-0 flex-col items-center px-4 sm:px-8`}>
          <Link href="/" className={`${styles.mobileBrand} flex w-full max-w-[26rem] items-center gap-2 font-bold lg:hidden`}>
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-lg text-primary-foreground">
              ♞
            </span>
            ChessBuddy
          </Link>
          <div className={`${styles.card} neo-form my-auto w-full max-w-[26rem]`}>{children}</div>
          <footer className="text-center text-xs text-foreground/40">
            Built for curious minds and passionate chess players.
          </footer>
        </section>
      </div>
    </main>
  );
}
