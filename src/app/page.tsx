
"use client";

import { Chess } from "chess.js";
import Lenis from "lenis";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, PointerEvent } from "react";
import { useEffect, useRef, useState } from "react";

/* ---------------------------------
   FEATURES
--------------------------------- */

const features = [
  {
    icon: "♟",
    title: "Play Chess",
    description:
      "Play chess on an interactive board with legal move validation.",
    detail:
      "Play through positions, make legal moves, and experience chess in your own workspace.",
    points: ["Interactive chessboard", "Legal move validation", "Smooth gameplay"],
  },
  {
    icon: "♞",
    title: "Explore Variations",
    description:
      "Create alternative move sequences without losing your original continuation.",
    detail:
      "Explore different possibilities from any position. Your original game continuation stays محفوظ.",
    points: ["Create move branches", "Switch between variations", "Preserve your main line"],
  },
  {
    icon: "♜",
    title: "Save Your Games",
    description:
      "Save your games and return to your previous positions whenever you want.",
    detail:
      "Keep your chess games organized and revisit your saved positions whenever you want.",
    points: ["Save your progress", "Revisit previous positions", "Manage your games"],
  },
];

/* ---------------------------------
   FISCHER VS SPASSKY GAME
--------------------------------- */

const GAME_MOVES = [
  "c4", "e6", "Nf3", "d5", "d4", "Nf6",
  "Nc3", "Be7", "Bg5", "O-O", "e3", "h6",
  "Bh4", "b6", "cxd5", "Nxd5", "Bxe7", "Qxe7",
  "Nxd5", "exd5", "Rc1", "Be6", "Qa4", "c5",
  "Qa3", "Rc8", "Bb5", "a6", "dxc5", "bxc5",
  "O-O", "Ra7", "Be2", "Nd7", "Nd4", "Qf8",
  "Nxe6", "fxe6", "e4", "d4", "f4", "Qe7",
  "e5", "Rb8", "Bc4", "Kh8", "Qh3", "Nf8",
  "b3", "a5", "f5", "exf5", "Rxf5", "Nh7",
  "Rcf1", "Qd8", "Qg3", "Re7", "h4", "Rbb7",
  "e6", "Rbc7", "Qe5", "Qe8", "a4", "Qd8",
  "R1f2", "Qe8", "R2f3", "Qd8", "Bd3", "Qe8",
  "Qe4", "Nf6", "Rxf6", "gxf6", "Rxf6", "Kg8",
  "Bc4", "Kh8", "Qf4",
];

/* ---------------------------------
   GENERATE GAME POSITIONS
--------------------------------- */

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

/* ---------------------------------
   CHESS PIECES
--------------------------------- */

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

/* ---------------------------------
   HELPERS
--------------------------------- */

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

function squareFor(index: number) {
  return `${"abcdefgh"[index % 8]}${8 - Math.floor(index / 8)}`;
}

/* ---------------------------------
   HOME PAGE
--------------------------------- */

export default function Home() {
  const experienceRef = useRef<HTMLElement>(null);
const [activeFeature, setActiveFeature] = useState<number | null>(null);

const [hoveredFeature, setHoveredFeature] = useState<number | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);


  /* ---------------------------------
     LENIS SMOOTH SCROLL
  --------------------------------- */

  useEffect(() => {
    const previousScrollRestoration =
      window.history.scrollRestoration;

    window.history.scrollRestoration = "manual";

    const mediaQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const handleReducedMotion = () => {
      if (mediaQuery.matches) {
        window.scrollTo({
          top: 0,
          left: 0,
          behavior: "instant",
        });
      }
    };

    if (mediaQuery.matches) {
      handleReducedMotion();

      return () => {
        window.history.scrollRestoration =
          previousScrollRestoration;
      };
    }

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1,
      anchors: true,
    });

    lenis.scrollTo(0, {
      immediate: true,
    });

    return () => {
      lenis.destroy();

      window.history.scrollRestoration =
        previousScrollRestoration;
    };
  }, []);

  /* ---------------------------------
     CINEMATIC SCROLL TRACKING
  --------------------------------- */

  useEffect(() => {
  let frame = 0;

  const update = () => {
    cancelAnimationFrame(frame);

    frame = requestAnimationFrame(() => {
      const section = experienceRef.current;

      if (!section) return;

      const stickyTop =
        window.innerWidth < 768 ? 68 : 80;

      const stickyHeight =
        window.innerHeight - stickyTop;

      const distance = Math.max(
        1,
        section.offsetHeight - stickyHeight
      );

      const sectionTop =
        section.getBoundingClientRect().top - stickyTop;

      const progress = clamp(-sectionTop / distance);

      setScrollProgress((previous) =>
        Math.abs(previous - progress) >= 0.001
          ? progress
          : previous
      );
    });
  };

  const handleResize = () => {
    setViewportWidth(window.innerWidth);
    update();
  };

  window.addEventListener("scroll", update, {
    passive: true,
  });

  window.addEventListener("resize", handleResize);

  // Initial viewport width is read during the first resize event.
  // No synchronous state update inside the effect.
  handleResize();

  return () => {
    cancelAnimationFrame(frame);

    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", handleResize);
  };
}, []);

  /* ---------------------------------
   SECTION REVEAL ANIMATION
--------------------------------- */

useEffect(() => {
  const elements = document.querySelectorAll<HTMLElement>(
    ".chessmind-page [data-scroll-reveal]"
  );

  if (!("IntersectionObserver" in window)) {
    elements.forEach((element) => {
      element.classList.add("is-visible");
    });

    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const element = entry.target as HTMLElement;

        if (entry.isIntersecting) {
          element.classList.add("is-visible");
        } else {
          element.classList.remove("is-visible");
        }
      });
    },
    {
      threshold: 0.15,
      rootMargin: "0px 0px -8% 0px",
    }
  );

  elements.forEach((element) => observer.observe(element));

  return () => observer.disconnect();
}, []);


  /* ---------------------------------
     SCROLL ANIMATION PHASES
  --------------------------------- */

  const isMobile =
    viewportWidth > 0 && viewportWidth < 768;

  const heroProgress = clamp(scrollProgress / 0.13);

  // Keep the existing game playback timing.
  const smoothStep = (value: number) =>
    value * value * (3 - 2 * value);
  // Board emergence starts immediately when scrolling begins.
  const rawEmergeProgress = clamp(scrollProgress / 0.18);
  const emergeProgress = smoothStep(rawEmergeProgress);


  const rawBoardProgress = clamp((scrollProgress - 0.10) / 0.18);
  const boardProgress = smoothStep(rawBoardProgress);

  const gameProgress = clamp(
    (scrollProgress - 0.23) / 0.59
  );
  // Text appears as the board emerges.
const analysisTextProgress = smoothStep(
  clamp((scrollProgress - 0.17) / 0.10)
);

// Game information appears when playback begins.
const gameTextProgress = smoothStep(
  clamp((scrollProgress - 0.23) / 0.08)
);

  const currentPly = Math.min(
    GAME_MOVES.length,
    Math.floor(gameProgress * GAME_MOVES.length)
  );

  const currentState = GAME_STATES[currentPly];

  const board = getBoard(currentState.fen);

  const moveNumber = Math.ceil(currentPly / 2);

  const currentMove =
    currentPly > 0 ? GAME_MOVES[currentPly - 1] : "";

  const isWhiteMove = currentPly % 2 === 1;

  const exitProgress = clamp(
    (scrollProgress - 0.84) / 0.16
  );

  /* ---------------------------------
     BOARD TRANSFORMATIONS
  --------------------------------- */

  const boardScale = isMobile ? 0.92 : 0.88;

  const boardOpacity =
    (0.62 + boardProgress * 0.38) *
    (1 - exitProgress);

  // Initially recessed and tilted backward.
  // Gradually straightens as the board emerges.
  const boardRotation = (1 - emergeProgress) * 48;

  // Negative depth places the board behind its initial plane.
  // Scrolling brings it forward.
  const boardDepth = isMobile
    ? -180 + emergeProgress * 180
    : -420 + emergeProgress * 420;

  const isBrilliantMove =
    currentPly >= 75 && currentPly <= 77;

  const boardStyle: CSSProperties = {
    transform: `
      perspective(1400px)
      rotateX(${boardRotation}deg)
      rotateZ(0deg)
      translateZ(${boardDepth}px)
      scale(${boardScale})
    `,
    opacity: boardOpacity,
    zIndex: 1,
    filter: `brightness(${0.58 + emergeProgress * 0.42})`,
  };

  const showHero = 1 - heroProgress;



  /* ---------------------------------
     HERO POSITION
  --------------------------------- */

  const heroStyle: CSSProperties = {
    top: "50%",
    left: "50%",
    width: "100%",
    opacity: showHero,
    textAlign: "center",
    zIndex: 20,
    transform: `
      translate3d(-50%, calc(-50% - ${heroProgress * 65}px), 0)
    `,
    filter: `blur(${heroProgress * 5}px)`,
  };

  /* ---------------------------------
     FEATURE CARD INTERACTIONS
  --------------------------------- */

  const handleFeaturePointerMove = (
    event: PointerEvent<HTMLElement>
  ) => {
    if (event.pointerType !== "mouse") return;

    const rect = event.currentTarget.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;

    const rotateY = (x - 0.5) * 18;
const rotateX = (0.5 - y) * 16;

    event.currentTarget.style.setProperty(
      "--tilt-x",
      `${rotateX}deg`
    );

    event.currentTarget.style.setProperty(
      "--tilt-y",
      `${rotateY}deg`
    );
  };

  const handleFeaturePointerLeave = (
    event: PointerEvent<HTMLElement>
  ) => {
    event.currentTarget.style.setProperty("--tilt-x", "0deg");
    event.currentTarget.style.setProperty("--tilt-y", "0deg");
  };

  /* ---------------------------------
     RENDER
  --------------------------------- */

  return (
    <main className= "chessmind-page">

      {/* EXPANDING LOGO INTRO */}

      <div className="hero-intro" aria-hidden="true">
        <div className="hero-intro-reveal">
          <Image
            src="/favicon.svg"
            alt=""
            width={110}
            height={110}
            priority
            className="hero-intro-logo-image"
          />

          <svg
            className="logo-edge-light"
            viewBox="0 0 900 900"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              pathLength="1"
              d="
                M 205 884
                L 205 852 218 840 253 833 259 810
                304 743 303 731 288 726 288 704
                311 700 320 690 350 604 362 544
                370 550 374 532 388 551 380 526
                380 499 390 470 412 447 434 438
                464 437 490 445 479 436 441 431
                417 436 390 462 388 449 378 458
                385 383 384 294 377 287 327 286
                319 270 327 277 326 259 368 251
                346 186 351 185 352 147 363 134
                356 127 367 123 395 77 399 86
                402 72 429 58 422 36 432 26
                432 4 455 0 475 15 470 58
                508 82 525 114 557 147 557 171
                531 250 569 257 580 271 569 287
                524 287 511 297 518 458 504 458
                513 470 521 489 523 525 572 682
                585 700 607 702 614 712 609 727
                592 734 592 744 631 800 644 834
                677 841 694 862 687 887 672 898
                584 897 574 870 574 842 559 827
                527 827 497 790 484 760 482 617
                422 616 420 757 406 790 376 827
                340 827 326 841 326 868 316 899
                217 896 Z
              "
            />
          </svg>
        </div>
      </div>

      {/* NAVIGATION */}

      <header className="chess-nav">
        <Link
          href="/"
          className="chess-logo"
          aria-label="ChessBuddy home"
        >
          <Image
            src="/favicon.svg"
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 object-contain"
          />

          Chess
          <span className="ml-1 bg-primary p-1 text-black!">
            Buddy
          </span>
        </Link>

        <div className="nav-right">
          <span className="nav-status">
            <span className="status-dot" />
            YOUR CHESS WORKSPACE
          </span>

          <Link href="/play" className="nav-button">
            Dashboard <span>↗</span>
          </Link>
        </div>
      </header>

      {/* CINEMATIC SCROLL EXPERIENCE */}

      <section
        ref={experienceRef}
        className="cinematic-experience"
        aria-label="ChessBuddy cinematic introduction"
        style={{
          height: isMobile ? "650vh" : "850vh",
        }}
      >
        <div className="cinematic-sticky">

          <div
            className="chess-scene-background"
            style={{
              backgroundImage: "url('/images/chess-hero.webp')",
              opacity: 1 - boardProgress * 0.85,
            }}
          />

          <div className="scene-overlay" />

          {/* HERO TYPOGRAPHY */}

          <div className="hero-content" style={heroStyle}>
            <div className="hero-eyebrow hero-scatter scatter-1">
              <span className="status-dot" />
              YOUR PERSONAL CHESS WORKSPACE
            </div>

            <h1 className="hero-title hero-scatter scatter-2">
              CHESS<span>BUDDY</span>
            </h1>

            <p className="hero-description hero-scatter scatter-3">
              Do not just play the game.
              <br />
              <em>Understand every move.</em>
            </p>
          </div>

          {/* CORNER SPECIFICATIONS */}

          <div
            className="scene-spec spec-top-left hero-scatter scatter-4"
            style={{ opacity: showHero }}
          >
            <span>01 / PLATFORM</span>
            <strong>Chess Workspace</strong>
          </div>

          <div
            className="scene-spec spec-top-right hero-scatter scatter-5"
            style={{ opacity: showHero }}
          >
            <span>02 / ENGINE</span>
            <strong>Stockfish Analysis</strong>
          </div>

          <div
            className="scene-spec spec-bottom-left hero-scatter scatter-6"
            style={{ opacity: showHero }}
          >
            <span>03 / EXPERIENCE</span>
            <strong>Play · Analyze · Explore</strong>
          </div>

          <div
            className="scene-spec spec-bottom-right hero-scatter scatter-7"
            style={{ opacity: showHero }}
          >
            <span>04 / YOUR NEXT MOVE</span>
            <strong>Starts here.</strong>
          </div>



          {/* EXISTING CHESSBOARD — SCROLL-DRIVEN DEPTH */}

          <div
            className="animated-board-container"
            style={boardStyle}
            role="group"
          >
            <div
  className="board-heading"
  style={{
    opacity: analysisTextProgress,
    transform: `translateY(${(1 - analysisTextProgress) * 12}px)`,
  }}
>
  <div>
    <span className="board-overline">
      LIVE GAME ANALYSIS
    </span>

    <h2>
      {isBrilliantMove
        ? "The exchange sacrifice"
        : "A game in motion"}
    </h2>
  </div>

  <span className="analysis-pill">
    <span className="status-dot" />
    {isBrilliantMove ? "KEY MOVE" : "ANALYZING"}
  </span>
</div>

            <div className="board-3d-frame">
              <div
                className="actual-chessboard"
                aria-label={`Chess position after ${currentPly} half-moves`}
              >
                {/* BOARD SQUARES */}

                {board.map((piece, index) => {
                  const row = Math.floor(index / 8);
                  const col = index % 8;
                  const square = squareFor(index);

                  const isLight = (row + col) % 2 === 0;

                  const highlighted =
                    currentState.from === square ||
                    currentState.to === square;

                  return (
                    <div
                      key={square}
                      className={`
                        board-square
                        ${isLight ? "light-square" : "dark-square"}
                        ${highlighted ? "last-move-square" : ""}
                      `}
                      aria-hidden="true"
                    />
                  );
                })}

                {/* CHESS PIECES */}

                {board.map((piece, index) => {
                  if (!piece) return null;

                  const row = Math.floor(index / 8);
                  const col = index % 8;

                  const isWhite = piece === piece.toUpperCase();
                  const destination = squareFor(index);

                  const isMoving =
                    currentState.to === destination &&
                    currentPly > 0;

                  const fromCol = currentState.from
                    ? "abcdefgh".indexOf(currentState.from[0])
                    : col;

                  const fromRow = currentState.from
                    ? 8 - Number(currentState.from[1])
                    : row;

                  const pieceStyle = {
                    left: `${col * 12.5}%`,
                    top: `${row * 12.5}%`,
                    "--piece-from-x": `${(fromCol - col) * 100}%`,
                    "--piece-from-y": `${(fromRow - row) * 100}%`,
                  } as CSSProperties;

                  return (
                    <div
                      key={`${currentPly}-${destination}`}
                      className={`
                        board-piece
                        ${isWhite ? "white-piece" : "black-piece"}
                        ${isMoving ? "moving-piece" : ""}
                      `}
                      style={pieceStyle}
                      aria-hidden="true"
                    >
                      {PIECES[piece]}
                    </div>
                  );
                })}

                {/* BOARD COORDINATES */}

                <div className="board-coordinates files">
                  {"abcdefgh".split("").map((file) => (
                    <span key={file}>{file}</span>
                  ))}
                </div>

                <div className="board-coordinates ranks">
                  {"87654321".split("").map((rank) => (
                    <span key={rank}>{rank}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* BOARD FOOTER */}

            <div
  className="board-footer"
  style={{
    opacity: gameTextProgress,
    transform: `translateY(${(1 - gameTextProgress) * 10}px)`,
  }}
>
  <span>
    {currentPly === 0
      ? "White to move"
      : `Move ${moveNumber} · ${isWhiteMove ? "White" : "Black"}`}
  </span>

  <strong>
    {isBrilliantMove
      ? "38. Rxf6!"
      : currentMove || "Starting position"}
  </strong>
</div>

            {isBrilliantMove && (
              <div className="brilliant-label">
                ✦ THE EXCHANGE SACRIFICE
              </div>
            )}
          </div>

          {/* SCROLL INDICATOR */}

          <div
            className="scroll-indicator"
            style={{ opacity: showHero }}
          >
            <span>SCROLL TO EXPLORE</span>
            <div className="scroll-line" />
          </div>

          {/* GAME DETAILS */}

          <div
            className="game-caption"
            style={{
              opacity: gameTextProgress * (1 - exitProgress),
            }}
            aria-live="off"
          >
            <span>WORLD CHAMPIONSHIP · 1972</span>

            <p>Bobby Fischer vs. Boris Spassky</p>

            <p className="game-caption-move">
              {currentPly > 0
                ? `Move ${moveNumber}: ${currentMove}`
                : "The game begins"}
            </p>
          </div>

          {/* SCROLL PROGRESS */}

          <div
            className="game-progress"
            role="progressbar"
            aria-label="Chess game playback progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(gameProgress * 100)}
          >
            <div
              className="game-progress-fill"
              style={{
                width: `${gameProgress * 100}%`,
              }}
            />
          </div>

        </div>
      </section>

      {/* FEATURES */}

      <section
        className="chess-features"
        aria-label="ChessBuddy features"
      >
        <div
          className="features-inner"
          data-scroll-reveal
        >
          <div className="features-heading">
            <span className="section-label">
              THE CHESSBUDDY WORKSPACE
            </span>

            <h2>
              More than a game.
              <br />
              A way to <em>understand.</em>
            </h2>

            <p>
              Play, analyze, and explore your games.
              Keep every idea and continuation in one place.
            </p>
          </div>

          <div className="feature-grid">
  {features.map((feature, index) => {
    const isActive = activeFeature === index;

    return (
            <article
        key={feature.title}
        className={`feature-item feature-card-reveal ${
          hoveredFeature === index ? "feature-hovered" : ""
        } ${
          hoveredFeature !== null && hoveredFeature !== index
            ? "feature-dimmed"
            : ""
        } ${isActive ? "feature-active" : ""}`}
        style={{
          "--card-delay": `${index * 180}ms`,
        } as CSSProperties}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") {
            setHoveredFeature(index);
          }
        }}
        onPointerMove={(event) => {
          handleFeaturePointerMove(event);

          const rect = event.currentTarget.getBoundingClientRect();

          event.currentTarget.style.setProperty(
            "--mouse-x",
            `${event.clientX - rect.left}px`
          );

          event.currentTarget.style.setProperty(
            "--mouse-y",
            `${event.clientY - rect.top}px`
          );
        }}
        onPointerLeave={(event) => {
          handleFeaturePointerLeave(event);
          setHoveredFeature(null);
        }}
      >
        <div className="feature-card-inner">
        <div className="feature-card-top">
          <span className="feature-number">
            0{index + 1}
          </span>

          <span className="feature-icon" aria-hidden="true">
            {feature.icon}
          </span>
        </div>

        <h3>{feature.title}</h3>

        <p>{feature.description}</p>

        <div
          className={`feature-expanded ${isActive ? "expanded" : ""}`}
          id={`feature-details-${index}`}
          aria-hidden={!isActive}
        >
          <p>{feature.detail}</p>

          <ul>
            {feature.points.map((point) => (
              <li key={point}>
                <span>✦</span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          className="feature-explore"
          onClick={() =>
            setActiveFeature(isActive ? null : index)
          }
          aria-expanded={isActive}
          aria-controls={`feature-details-${index}`}
        >
          {isActive ? "Show less" : "Explore feature"}

          <span className={isActive ? "arrow-rotated" : ""}>
            ↗
          </span>
        </button>
        </div>
      </article>
    );
  })}
</div>
        </div>
      </section>

      {/* FINAL CTA */}

<section
  className="final-cta below-reveal"
  data-scroll-reveal
>
  <div className="final-cta-content">
    <span className="section-label">
      YOUR NEXT GAME STARTS HERE
    </span>

    <h2>
      Think in moves.
      <br />
      <em>Grow with every game.</em>
    </h2>

    <Link
      href="/games"
      className="final-cta-button"
    >
      Enter ChessBuddy <span>↗</span>
    </Link>
  </div>
</section>

      {/* FOOTER */}

      <footer
        className="chess-footer below-reveal"
        data-scroll-reveal
      >
        <Link
          href="/"
          className="chess-logo"
          aria-label="ChessBuddy home"
        >
          Chess<span>Buddy</span>
        </Link>

        <p>Built for the love of the game.</p>

        <span>© 2026 ChessBuddy</span>
      </footer>

    </main>
  );
}
