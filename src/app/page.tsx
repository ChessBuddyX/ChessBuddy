"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";

const features = [
  {
    icon: "♟",
    title: "Play Chess",
    description:
      "Play chess on an interactive board with legal move validation.",
  },
  {
    icon: "🌳",
    title: "Explore Variations",
    description:
      "Create alternative move sequences without losing your original continuation.",
  },
  {
    icon: "📚",
    title: "Save Your Games",
    description:
      "Save your games and return to your previous positions whenever you want.",
  },
];

const GAME_MOVES = [
  "c4",
  "e6",
  "Nf3",
  "d5",
  "d4",
  "Nf6",
  "Nc3",
  "Be7",
  "Bg5",
  "O-O",
  "e3",
  "h6",
  "Bh4",
  "b6",
  "cxd5",
  "Nxd5",
  "Bxe7",
  "Qxe7",
  "Nxd5",
  "exd5",
  "Rc1",
  "Be6",
  "Qa4",
  "c5",
  "Qa3",
  "Rc8",
  "Bb5",
  "a6",
  "dxc5",
  "bxc5",
  "O-O",
  "Ra7",
  "Be2",
  "Nd7",
  "Nd4",
  "Qf8",
  "Nxe6",
  "fxe6",
  "e4",
  "d4",
  "f4",
  "Qe7",
  "e5",
  "Rb8",
  "Bc4",
  "Kh8",
  "Qh3",
  "Nf8",
  "b3",
  "a5",
  "f5",
  "exf5",
  "Rxf5",
  "Nh7",
  "Rcf1",
  "Qd8",
  "Qg3",
  "Re7",
  "h4",
  "Rbb7",
  "e6",
  "Rbc7",
  "Qe5",
  "Qe8",
  "a4",
  "Qd8",
  "R1f2",
  "Qe8",
  "R2f3",
  "Qd8",
  "Bd3",
  "Qe8",
  "Qe4",
  "Nf6",
  "Rxf6",
  "gxf6",
  "Rxf6",
  "Kg8",
  "Bc4",
  "Kh8",
  "Qf4",
];

// Generate every legal position from the actual game.
const GAME_STATES = (() => {
  const chess = new Chess();

  const states = [
    {
      fen: chess.fen(),
      san: "",
      from: "",
      to: "",
    },
  ];

  for (const san of GAME_MOVES) {
    const move = chess.move(san);

    states.push({
      fen: chess.fen(),
      san: move.san,
      from: move.from,
      to: move.to,
    });
  }

  return states;
})();

const PIECES: Record<string, string> = {
  p: "♟",
  r: "♜",
  n: "♞",
  b: "♝",
  q: "♛",
  k: "♚",

  P: "♙",
  R: "♖",
  N: "♘",
  B: "♗",
  Q: "♕",
  K: "♔",
};

function getBoard(fen: string) {
  const rows = fen.split(" ")[0].split("/");

  return rows.flatMap((row) => {
    const squares: string[] = [];

    for (const char of row) {
      if (/\d/.test(char)) {
        for (let i = 0; i < Number(char); i++) {
          squares.push("");
        }
      } else {
        squares.push(char);
      }
    }

    return squares;
  });
}

function clamp(value: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

export default function Home() {
  const experienceRef = useRef<HTMLElement>(null);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);

  // Track progress across the sticky cinematic section.
  // Measure progress over the area available below the sticky 80px navbar.
  useEffect(() => {
    let animationFrame = 0;

    const update = () => {
      cancelAnimationFrame(animationFrame);

      animationFrame = requestAnimationFrame(() => {
        setViewportWidth(window.innerWidth);

        const section = experienceRef.current;
        if (!section) return;

        const stickyTop = 80;
        const stickyHeight = window.innerHeight - stickyTop;
        const scrollableDistance = Math.max(
          1,
          section.offsetHeight - stickyHeight,
        );
        const sectionTop = section.getBoundingClientRect().top - stickyTop;

        const progress = clamp(-sectionTop / scrollableDistance);

        setScrollProgress(progress);
      });
    };

    update();

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      cancelAnimationFrame(animationFrame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  // Phase 1: Board zoom and movement.
  const focusProgress = clamp(scrollProgress / 0.12);

  const isMobile = viewportWidth > 0 && viewportWidth < 768;

  const horizontalOffset = isMobile
    ? 0
    : (1 - focusProgress) * Math.min(160, viewportWidth * 0.12);

  const boardScale = 0.72 + focusProgress * 0.23;

  // Phase 2: Background transition.
  const backgroundProgress = clamp((scrollProgress - 0.08) / 0.16);

  const backgroundBlur = backgroundProgress * 9;

  // Phase 3: Game playback.
  const gameProgress = clamp((scrollProgress - 0.16) / 0.68);

  const currentPly = Math.min(
    GAME_MOVES.length,
    Math.floor(gameProgress * GAME_MOVES.length),
  );

  const currentState = GAME_STATES[currentPly];

  const board = getBoard(currentState.fen);

  const isBrilliantMove = currentPly >= 75 && currentPly <= 77;

  // Phase 4: Board disintegration.
  const disappearanceProgress = clamp((scrollProgress - 0.86) / 0.13);

  const piecesOpacity = 1 - clamp(disappearanceProgress / 0.18);

  const darkSquareProgress = clamp((disappearanceProgress - 0.25) / 0.25);

  const darkSquareOpacity = 1 - clamp((disappearanceProgress - 0.48) / 0.2);

  const lightSquareOpacity = 1 - clamp((disappearanceProgress - 0.76) / 0.24);

  const goldenTransition = clamp((disappearanceProgress - 0.22) / 0.2);

  const isBoardGolden = currentPly >= 75 || disappearanceProgress > 0.2;

  const moveNumber = Math.ceil(currentPly / 2);

  const currentMove = currentPly > 0 ? GAME_MOVES[currentPly - 1] : "";

  const isWhiteMove = currentPly % 2 === 1;

  return (
    <main className="min-h-screen overflow-x-clip bg-background text-foreground">
      {/* NAVIGATION */}

      <header className="sticky top-0 z-50 h-20 border-b border-border bg-background">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-8">
          <Link href="/" className="text-2xl font-bold tracking-tight">
            Chess<span className="text-primary">mind</span>
          </Link>

          <Link
            href="/games"
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            My Games
          </Link>
        </div>
      </header>

      {/* CINEMATIC CHESS EXPERIENCE */}

      <section
        ref={experienceRef}
        className="relative"
        style={{
          height: "900vh",
        }}
      >
        <div
          className="sticky top-20 overflow-hidden"
          style={{
            height: "calc(100svh - 5rem)",
          }}
        >
          {/* Background darkening and blur */}

          <div
            className="pointer-events-none absolute inset-0 z-10 bg-black"
            style={{
              opacity: backgroundProgress * 0.82,
              backdropFilter: `blur(${backgroundBlur}px)`,
              transition: "opacity 0.15s linear",
            }}
          />

          {/* HERO CONTENT */}

          <div
            className="absolute left-0 top-1/2 z-20 w-full px-6 transition-all duration-500 md:w-1/2 lg:px-16"
            style={{
              opacity: 1 - focusProgress,
              filter: `blur(${focusProgress * 8}px)`,
              transform: `translateY(-50%) translateX(${
                -focusProgress * 80
              }px)`,
              pointerEvents: focusProgress > 0.8 ? "none" : "auto",
            }}
          >
            <span className="inline-flex rounded-full border border-primary/30 bg-accent px-4 py-2 text-sm font-medium text-accent-foreground">
              Your personal chess workspace
            </span>

            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight md:mt-7 md:text-6xl">
              Think deeper.
              <br />
              Play smarter.
              <br />
              <span className="text-primary">Master chess.</span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-6 text-muted md:mt-6 md:text-lg md:leading-8">
              Analyze positions, explore different variations, and keep your
              chess games organized in one place. Build your understanding one
              move at a time.
            </p>

            <div className="mt-6 flex flex-wrap gap-4 md:mt-9">
              <Link
                href="/games"
                className="rounded-xl bg-primary px-7 py-3.5 font-semibold text-primary-foreground transition hover:opacity-90"
              >
                Start Playing →
              </Link>

              <Link
                href="/games"
                className="rounded-xl border border-border px-7 py-3.5 font-semibold transition hover:bg-secondary"
              >
                Explore My Games
              </Link>
            </div>
          </div>

          {/* CHESSBOARD */}

          <div
            className="absolute left-1/2 top-1/2 z-20"
            style={{
              width: "min(82vw, 480px, calc(100svh - 190px))",
              transform: `translate3d(
                calc(-50% + ${horizontalOffset}px),
                -50%,
                0
              ) scale(${boardScale})`,
              opacity: isMobile ? focusProgress : 1,
              transition: "transform 0.12s linear, opacity 0.12s linear",
            }}
          >
            <div
              className="rounded-3xl border p-4 shadow-2xl sm:p-5"
              style={{
                backgroundColor: isBoardGolden ? "#17140d" : "var(--surface)",
                borderColor: isBoardGolden ? "#d6a84f" : "var(--border)",
                boxShadow: isBoardGolden
                  ? "0 0 80px rgba(214,168,79,0.3)"
                  : "0 20px 80px rgba(0,0,0,0.3)",
                transition:
                  "background-color 0.5s, border-color 0.5s, box-shadow 0.5s",
              }}
            >
              {/* BOARD HEADER */}

              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p
                    className="font-semibold"
                    style={{
                      color: isBoardGolden ? "#e5bb65" : "var(--foreground)",
                    }}
                  >
                    {isBrilliantMove
                      ? "The Exchange Sacrifice"
                      : "Chess Workspace"}
                  </p>

                  <p className="text-xs text-muted sm:text-sm">
                    Fischer vs. Spassky · 1972
                  </p>
                </div>

                <span
                  className="rounded-lg px-3 py-1 text-xs font-medium"
                  style={{
                    backgroundColor: isBoardGolden
                      ? "#d6a84f"
                      : "var(--accent)",
                    color: isBoardGolden
                      ? "#17140d"
                      : "var(--accent-foreground)",
                    transition: "all 0.5s",
                  }}
                >
                  {isBrilliantMove ? "✦ Brilliant" : "Analysis"}
                </span>
              </div>

              {/* ACTUAL CHESSBOARD */}

              <div
                className="grid grid-cols-8 overflow-hidden rounded-xl"
                style={{
                  backgroundColor: "#d6a84f",
                }}
              >
                {board.map((piece, index) => {
                  const row = Math.floor(index / 8);
                  const col = index % 8;

                  const isLight = (row + col) % 2 === 0;

                  const file = "abcdefgh"[col];
                  const rank = 8 - row;

                  const square = `${file}${rank}`;

                  const isHighlighted =
                    currentState.from === square || currentState.to === square;

                  let backgroundColor = isLight ? "#F0D9B5" : "#B58863";

                  if (isBoardGolden && isBrilliantMove) {
                    backgroundColor = isLight ? "#e9d4a0" : "#c99b42";
                  }

                  if (!isLight && disappearanceProgress > 0.22) {
                    const goldAmount = goldenTransition;

                    backgroundColor = `color-mix(
                                            in srgb,
                                            #d6a84f ${goldAmount * 100}%,
                                            #B58863
                                        )`;
                  }

                  const squareOpacity = isLight
                    ? lightSquareOpacity
                    : darkSquareOpacity;

                  const squareScale = isLight
                    ? lightSquareOpacity
                    : darkSquareOpacity;

                  return (
                    <div
                      key={square}
                      className="relative flex aspect-square items-center justify-center"
                      style={{
                        backgroundColor,
                        opacity: squareOpacity,
                        transform: `scale(${squareScale})`,
                        transition:
                          "background-color 0.4s, opacity 0.45s, transform 0.45s",
                      }}
                    >
                      {/* Last move highlight */}

                      {isHighlighted && (
                        <div
                          className="absolute inset-0"
                          style={{
                            backgroundColor: "rgba(255,215,0,0.3)",
                          }}
                        />
                      )}

                      {/* Chess piece */}

                      <span
                        className="relative z-10 select-none text-[clamp(23px,5vw,42px)] leading-none"
                        style={{
                          opacity: piecesOpacity,
                          transition: "opacity 0.45s",
                          color:
                            piece && piece === piece.toUpperCase()
                              ? "#fffdf5"
                              : "#25201b",
                          textShadow:
                            piece && piece === piece.toUpperCase()
                              ? "0 2px 3px rgba(0,0,0,0.55)"
                              : "0 1px 2px rgba(255,255,255,0.2)",
                        }}
                      >
                        {PIECES[piece] ?? ""}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* BOARD FOOTER */}

              <div className="mt-4 flex items-center justify-between text-xs sm:text-sm">
                <span className="text-muted">
                  {currentPly === 0
                    ? "White to move"
                    : `Move ${moveNumber} · ${isWhiteMove ? "White" : "Black"}`}
                </span>

                <span
                  className="font-semibold"
                  style={{
                    color: isBoardGolden ? "#e5bb65" : "var(--primary)",
                  }}
                >
                  {isBrilliantMove
                    ? "38. Rxf6! ✦"
                    : currentPly >= GAME_MOVES.length
                      ? "1 - 0"
                      : currentMove
                        ? currentMove
                        : "Ready to play"}
                </span>
              </div>
            </div>

            {/* BRILLIANT MOVE DESCRIPTION */}

            <div
              className="mt-5 text-center transition-all duration-700"
              style={{
                opacity: isBrilliantMove ? 1 : 0,
                transform: isBrilliantMove
                  ? "translateY(0)"
                  : "translateY(15px)",
              }}
            >
              <p className="text-xl font-bold tracking-wide text-[#e5bb65]">
                38. Rxf6!
              </p>

              <p className="mt-1 text-sm text-gray-300">
                The Exchange Sacrifice
              </p>
            </div>
          </div>

          {/* SCROLL INDICATOR */}

          <div
            className="absolute bottom-8 left-1/2 z-30 hidden -translate-x-1/2 text-center transition-opacity duration-500 md:block"
            style={{
              opacity: scrollProgress < 0.15 ? 1 : 0,
            }}
          >
            <p className="text-xs tracking-widest text-muted">
              SCROLL TO EXPLORE
            </p>

            <div className="mx-auto mt-3 h-8 w-5 rounded-full border border-muted/50 p-1">
              <div className="mx-auto h-2 w-1 rounded-full bg-primary animate-bounce" />
            </div>
          </div>

          {/* GAME INFORMATION */}

          <div
            className="absolute bottom-10 left-0 z-30 w-full px-6 text-center transition-opacity duration-500"
            style={{
              opacity: scrollProgress > 0.2 && scrollProgress < 0.85 ? 1 : 0,
            }}
          >
            <p className="text-xs font-medium tracking-[0.25em] text-primary">
              WORLD CHAMPIONSHIP · 1972
            </p>

            <p className="mt-2 text-sm text-gray-300">
              Bobby Fischer vs. Boris Spassky
            </p>
          </div>
        </div>
      </section>

      {/* FEATURES */}

      <section className="border-t border-border bg-surface/40">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold">
              Everything you need to study chess
            </h2>

            <p className="mt-4 text-muted">
              A workspace designed to help you understand positions and explore
              your ideas.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.title}
                className="rounded-2xl border border-border bg-surface p-7 transition hover:border-primary/50"
              >
                <div className="text-3xl">{feature.icon}</div>

                <h3 className="mt-5 text-lg font-semibold">{feature.title}</h3>

                <p className="mt-3 text-sm leading-6 text-muted">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-8 text-sm text-muted sm:flex-row lg:px-8">
          <p>© 2026 Chessmind</p>

          <p>Think deeper. Play smarter.</p>
        </div>
      </footer>
    </main>
  );
}
