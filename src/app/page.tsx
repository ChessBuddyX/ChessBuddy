"use client";

import { Chess } from "chess.js";
import { Menu } from "lucide-react";
import Lenis from "lenis";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, PointerEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "./useTheme";
import { achievementLabel, useUnreadAchievementCount } from "./components/AchievementNotices";
import { NotificationBadge } from "./components/NotificationBadge";
import { defaultPieces } from "react-chessboard";
import { useAdaptivePieces } from "./components/chess/AdaptivePieces";
import { piecesFor } from "./components/chess/ChapterPieces";
import MobileHero from "@/app/components/home/MobileHero";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import HomeDiscoveryLab from "@/app/components/home/HomeDiscoveryLab";

/* ---------------------------------
   FEATURES
--------------------------------- */

const features = [
  {
    icon: "♟",
    title: "Analysis Board",
    href: "/analysis",
    description:
      "Play chess on an interactive board with legal move validation and upcoming multiplayer modes.",
    detail:
      "Enter games cleanly with instant legal-move enforcement, piece promotion choices, and responsive board orientation.",
    points: [
      "Explore both sides in the analysis workspace",
      "Smooth drag-and-drop & click-to-move controls",
      "Save variations for your next study session",
    ],
  },
  {
    icon: "♞",
    title: "Stockfish Analysis",
    href: "/analysis",
    description:
      "Real-time multi-PV engine evaluation bars, move classification badges, and full variation trees.",
    detail:
      "Inspect every critical turning point with live centipawn evaluation, candidate engine lines, and move accuracy labels.",
    points: [
      "Multi-PV Stockfish 19 Lite engine lines",
      "Book, Best, Great, Brilliant & Blunder badges",
      "Branch variations freely without overwriting moves",
    ],
  },
  {
    icon: "♝",
    title: "Openings & Traps",
    href: "/openings",
    description:
      "Explore 21 foundational openings with 6-axis style radars, Lichess statistics, and tactical traps.",
    detail:
      "Learn named variations step-by-step, drill interactive trap punishments, and discover surprise weapons for either color.",
    points: [
      "Interactive Learn, Test & Randomized drills",
      "Lichess popularity stats & Stockfish mistake scans",
      "Best Against counter-openings & Line Finder",
    ],
  },
  {
    icon: "♜",
    title: "Tactical Puzzles",
    href: "/puzzles",
    description:
      "Train daily and practice puzzles with animated opponent setups, progressive hints, and solution playback.",
    detail:
      "Build pattern recognition with daily Lichess tactics and unlimited follow-up puzzles tailored for calculation growth.",
    points: [
      "Animated opponent opening blunder setup",
      "Piece highlight hints & optional move reveal",
      "Genuine sacrifice detection & solution replay",
    ],
  },
  {
    icon: "♛",
    title: "AI Move Coach",
    href: "/analysis?tab=coach",
    description:
      "Understand why moves succeed or fail with natural-language strategic plans and concrete refutations.",
    detail:
      "Bridge raw engine numbers and real chess understanding with structured breakdowns grounded in Stockfish output.",
    points: [
      "Beginner-friendly strategic plan explanations",
      "Opening weaknesses & tactical idea summaries",
      "Opponent response & learning takeaway cards",
    ],
  },
  {
    icon: "♚",
    title: "Save & Import PGN",
    href: "/games",
    description:
      "Save your games, import PGNs cleanly, and return to any position or variation whenever you want.",
    detail:
      "Keep all your analyzed games organized in one persistent library with instant search, inline rename, and PGN import.",
    points: [
      "One-paste PGN game import into workspace",
      "Autosave with conflict detection & manual save",
      "Filter library by Active or Fresh boards",
    ],
  },
];

/* ---------------------------------
   FISCHER VS SPASSKY GAME
--------------------------------- */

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

const CHAPTERS = [
  { label: "1. c4", progress: 0.242 },
  { label: "27. Nd4", progress: 0.487 },
  { label: "38. Rxf6!", progress: 0.779 },
];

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

function getGameEvalLabel(ply: number): string {
  if (ply === 0) return "0.0";
  if (ply < 20) return "+0.2";
  if (ply < 52) return "+0.8";
  if (ply < 75) return "+1.6";
  return "+5.2";
}

/* ---------------------------------
   HOME PAGE
--------------------------------- */

export default function Home() {
  const { boardColors, boardState, boardSurface, matchBoard, boardTheme: chapterTheme, pieceTheme, adaptiveTint } = useTheme();
  const army = useAdaptivePieces(pieceTheme ? piecesFor(pieceTheme) : defaultPieces, matchBoard ? boardColors : ["var(--board-light, #e7d9c7)", "var(--board-dark, #72527f)"]);
  const unread = useUnreadAchievementCount();
  const menuRef = useRef<HTMLElement>(null);
  const experienceRef = useRef<HTMLElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const [scrollProgress, setScrollProgress] = useState(0);
  const isMobile = useMediaQuery("(width < 64rem)");
  const [hoveredFeature, setHoveredFeature] = useState<number | null>(null);
  const [activeFeature, setActiveFeature] = useState<number | null>(null);

  /* ---------------------------------
     LENIS SMOOTH SCROLL
  --------------------------------- */

  useEffect(() => {
    if (isMobile) return;
    const previousScrollRestoration = window.history.scrollRestoration;

    window.history.scrollRestoration = "manual";

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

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
        window.history.scrollRestoration = previousScrollRestoration;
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

    lenisRef.current = lenis;
    lenis.scrollTo(0, {
      immediate: true,
    });

    return () => {
      lenisRef.current = null;
      lenis.destroy();

      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, [isMobile]);

  /* ---------------------------------
     CINEMATIC SCROLL TRACKING
  --------------------------------- */

  useEffect(() => {
    if (isMobile) return;
    let frame = 0;

    const update = () => {
      cancelAnimationFrame(frame);

      frame = requestAnimationFrame(() => {
        const section = experienceRef.current;

        if (!section) return;

        const stickyTop = 80;
        const stickyHeight = window.innerHeight - stickyTop;
        const distance = Math.max(1, section.offsetHeight - stickyHeight);
        const sectionTop = section.getBoundingClientRect().top - stickyTop;
        const progress = clamp(-sectionTop / distance);

        setScrollProgress((previous) =>
          Math.abs(previous - progress) >= 0.001 ? progress : previous,
        );
      });
    };

    window.addEventListener("scroll", update, {
      passive: true,
    });

    window.addEventListener("resize", update);

    update();

    return () => {
      cancelAnimationFrame(frame);

      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [isMobile]);

  /* ---------------------------------
     SECTION REVEAL ANIMATION
  --------------------------------- */

  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>(
      ".chessmind-page [data-scroll-reveal]",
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
        threshold: 0.12,
        rootMargin: "0px 0px -6% 0px",
      },
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  const scrollToChapter = (targetProgress: number) => {
    const section = experienceRef.current;
    if (!section) return;

    const stickyTop = 80;
    const stickyHeight = window.innerHeight - stickyTop;
    const distance = Math.max(1, section.offsetHeight - stickyHeight);
    const sectionDocTop = section.getBoundingClientRect().top + window.scrollY;
    const targetY = sectionDocTop - stickyTop + targetProgress * distance;

    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetY, { duration: 1.1 });
    } else {
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  };

  const scrollToElement = (id: string) => {
    const element = document.getElementById(id);
    if (!element) return;

    if (lenisRef.current) {
      lenisRef.current.scrollTo(element, { offset: -72, duration: 1.0 });
    } else {
      window.scrollTo({
        top: element.getBoundingClientRect().top + window.scrollY - (isMobile ? 56 : 80),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
  };

  /* ---------------------------------
     SCROLL ANIMATION PHASES
  --------------------------------- */

  const heroProgress = clamp(scrollProgress / 0.13);

  const smoothStep = (value: number) => value * value * (3 - 2 * value);
  const rawEmergeProgress = clamp(scrollProgress / 0.18);
  const emergeProgress = smoothStep(rawEmergeProgress);

  const rawBoardProgress = clamp((scrollProgress - 0.1) / 0.18);
  const boardProgress = smoothStep(rawBoardProgress);

  const gameProgress = clamp((scrollProgress - 0.23) / 0.59);

  const analysisTextProgress = smoothStep(clamp((scrollProgress - 0.17) / 0.1));

  const gameTextProgress = smoothStep(clamp((scrollProgress - 0.23) / 0.08));

  const currentPly = Math.min(
    GAME_MOVES.length,
    Math.floor(gameProgress * GAME_MOVES.length),
  );

  const currentState = GAME_STATES[currentPly];
  const board = getBoard(currentState.fen);
  const moveNumber = Math.ceil(currentPly / 2);
  const currentMove = currentPly > 0 ? GAME_MOVES[currentPly - 1] : "";
  const isWhiteMove = currentPly % 2 === 1;
  const evalLabel = getGameEvalLabel(currentPly);

  const exitProgress = clamp((scrollProgress - 0.84) / 0.16);

  /* ---------------------------------
     BOARD TRANSFORMATIONS
  --------------------------------- */

  const boardScale = 0.88;
  const boardOpacity = (0.62 + boardProgress * 0.38) * (1 - exitProgress);
  const boardRotation = (1 - emergeProgress) * 48;
  const boardDepth = -420 + emergeProgress * 420;

  const isBrilliantMove = currentPly >= 75 && currentPly <= 77;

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

  const handleFeaturePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;

    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;

    const rotateY = (x - 0.5) * 18;
    const rotateX = (0.5 - y) * 16;

    event.currentTarget.style.setProperty("--tilt-x", `${rotateX}deg`);
    event.currentTarget.style.setProperty("--tilt-y", `${rotateY}deg`);
  };

  const handleFeaturePointerLeave = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--tilt-x", "0deg");
    event.currentTarget.style.setProperty("--tilt-y", "0deg");
  };

  /* ---------------------------------
     RENDER
  --------------------------------- */

  const sectionLinks = (
    <>
      <button
        type="button"
        onClick={() => scrollToElement("learn")}
        className="cursor-pointer text-xs font-semibold tracking-wider text-muted transition-colors hover:text-gold"
      >
        Features
      </button>

      <button
        type="button"
        onClick={() => scrollToElement("analysis")}
        className="cursor-pointer text-xs font-semibold tracking-wider text-muted transition-colors hover:text-gold"
      >
        Live Lab
      </button>

      <Link
        href="/openings"
        className="text-xs font-semibold tracking-wider text-muted transition-colors hover:text-gold"
      >
        Openings
      </Link>

      <Link
        href="/puzzles"
        className="text-xs font-semibold tracking-wider text-muted transition-colors hover:text-gold"
      >
        Puzzles
      </Link>
    </>
  );

  return (
    <main className="chessmind-page">
      {/* EXPANDING LOGO INTRO */}
      {!isMobile && <div className="hero-intro" aria-hidden="true">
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
              d={`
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
              `.trim().replace(/\s+/g, " ")}
            />
          </svg>
        </div>
      </div>}

      {/* NAVIGATION */}
      <header className="chess-nav">
        <Link href="/" className="chess-logo" aria-label="ChessBuddy home">
          <Image
            src="/favicon.svg"
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 object-contain"
          />
          Chess
          <span className="lg:ml-1 lg:bg-primary lg:p-1 lg:text-primary-foreground!">Buddy</span>
        </Link>

        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-6 lg:flex"
        >
          {sectionLinks}
        </nav>

        <div className="nav-right">
          <span className="nav-status">
            <span className="status-dot" />
            YOUR CHESS WORKSPACE
          </span>

          <Link href="/dashboard" className="nav-button relative">
            Dashboard <span aria-hidden="true">↗</span>
            <NotificationBadge count={unread} label={achievementLabel(unread)} />
          </Link>
          <button
            type="button"
            aria-label="Open navigation menu"
            popoverTarget="home-menu"
            className="grid size-11 place-items-center rounded-xl border border-border text-foreground lg:hidden"
          >
            <Menu size={20} />
          </button>
          <nav
            id="home-menu"
            style={{ transformOrigin: "calc(100% - 22px) top" }}
            popover="auto"
            ref={menuRef}
            aria-label="Primary sections"
            onClick={() => menuRef.current?.hidePopover()}
            className="origin-popover fixed inset-auto top-16 right-3 m-0 max-h-[calc(100dvh-5rem)] w-52 overflow-y-auto rounded-xl border border-border bg-surface p-2 shadow-xl lg:hidden *:flex *:min-h-11 *:w-full *:items-center *:px-3"
          >
            {sectionLinks}
          </nav>
        </div>
      </header>

      {isMobile ? <MobileHero /> : (
      <section
        ref={experienceRef}
        className="cinematic-experience"
        aria-label="ChessBuddy cinematic introduction"
      >
        <div className="cinematic-sticky">
          <div
            className="chess-scene-background"
            style={{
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

          {/* FLOATING 3D CHESSBOARD */}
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
                <span className="board-overline">LIVE GAME ANALYSIS</span>

                <h2>
                  {isBrilliantMove
                    ? "The exchange sacrifice"
                    : "A game in motion"}
                </h2>
              </div>

              <span className="analysis-pill">
                <span className="status-dot" />
                {isBrilliantMove ? "KEY MOVE" : `EVAL ${evalLabel}`}
              </span>
            </div>

            <div className="board-3d-frame">
              <div
                className="actual-chessboard"
                data-board-state={boardState}
                style={matchBoard ? {
                  ...boardSurface,
                  "--board-light": boardColors[0],
                  "--board-dark": boardColors[1],
                } as CSSProperties : undefined}
                aria-label={`Chess position after ${currentPly} half-moves`}
              >
                {/* BOARD SQUARES */}
                {board.map((piece, index) => {
                  const row = Math.floor(index / 8);
                  const col = index % 8;
                  const square = squareFor(index);
                  const isLight = (row + col) % 2 === 0;
                  const highlighted =
                    currentState.from === square || currentState.to === square;

                  return (
                    <div
                      key={square}
                      style={{ backgroundImage: chapterTheme?.texture, backgroundColor: boardSurface ? "transparent" : undefined }}
                      className={`board-square ${isLight ? "light-square" : "dark-square"} ${highlighted ? "last-move-square" : ""}`}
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
                  const Piece = (pieceTheme || adaptiveTint) && army[(isWhite ? "w" : "b") + piece.toUpperCase()];
                  const destination = squareFor(index);
                  const isMoving =
                    currentState.to === destination && currentPly > 0;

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
                      className={`board-piece ${isWhite ? "white-piece" : "black-piece"} ${isMoving ? "moving-piece" : ""}`}
                      style={pieceStyle}
                      aria-hidden="true"
                    >
                      {Piece ? <Piece /> : PIECES[piece]}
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
              <div className="brilliant-label">✦ THE EXCHANGE SACRIFICE</div>
            )}
          </div>

          {/* SCROLL INDICATOR */}
          <div className="scroll-indicator" style={{ opacity: showHero }}>
            <span>SCROLL TO EXPLORE</span>
            <div className="scroll-line" />
          </div>

          {/* GAME DETAILS + CHAPTER JUMPS */}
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

            <div className="pointer-events-auto mt-3 flex flex-wrap items-center justify-center gap-1.5">
              {CHAPTERS.map((chapter) => (
                <button
                  key={chapter.label}
                  type="button"
                  onClick={() => scrollToChapter(chapter.progress)}
                  className="cursor-pointer rounded-full border border-white/15 bg-background/70 px-2.5 py-1 font-mono text-[10px] font-semibold text-cream/85 backdrop-blur-sm transition-colors hover:border-gold/60 hover:text-gold"
                >
                  {chapter.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => scrollToElement("learn")}
                className="cursor-pointer rounded-full border border-gold/40 bg-gold/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-gold backdrop-blur-sm transition-colors hover:bg-gold hover:text-primary-foreground"
              >
                Explore Lab ↓
              </button>
            </div>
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
      )}

      {/* FEATURES */}
      <section
        id="learn"
        className="chess-features"
        aria-label="ChessBuddy features"
      >
        <div className="features-inner" data-scroll-reveal>
          <div className="features-heading">
            <span className="section-label">THE CHESSBUDDY WORKSPACE</span>

            <h2>
              More than a game.
              <br />A way to <em>understand.</em>
            </h2>

            <p>
              Play, analyze, and explore your games. Keep every idea, opening
              trap, and continuation in one unified workspace.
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
                  style={
                    {
                      "--card-delay": `${index * 180}ms`,
                    } as CSSProperties
                  }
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
                      `${event.clientX - rect.left}px`,
                    );

                    event.currentTarget.style.setProperty(
                      "--mouse-y",
                      `${event.clientY - rect.top}px`,
                    );
                  }}
                  onPointerLeave={(event) => {
                    handleFeaturePointerLeave(event);
                    setHoveredFeature(null);
                  }}
                >
                  <div className="feature-card-inner">
                    <div className="feature-card-top">
                      <span className="feature-number">0{index + 1}</span>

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

                      <Link
                        href={feature.href}
                        className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg border border-gold/35 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold no-underline transition-colors hover:bg-primary hover:text-primary-foreground"
                      >
                        Open {feature.title} →
                      </Link>
                    </div>

                    <button
                      type="button"
                      className="feature-explore"
                      onClick={() => setActiveFeature(isActive ? null : index)}
                      aria-expanded={isActive}
                      aria-controls={`feature-details-${index}`}
                    >
                      {isActive ? "Show less" : "Explore feature"}

                      <span className={isActive ? "arrow-rotated" : ""}>↗</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* INTERACTIVE DISCOVERY LAB (#analysis) */}
      <HomeDiscoveryLab />

      {/* FINAL CTA */}
      <section className="final-cta below-reveal" data-scroll-reveal>
        <div className="final-cta-content">
          <span className="section-label">YOUR NEXT GAME STARTS HERE</span>

          <h2>
            Think in moves.
            <br />
            <em>Grow with every game.</em>
          </h2>

          <Link href="/games" className="final-cta-button">
            Enter ChessBuddy <span>↗</span>
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="chess-footer below-reveal" data-scroll-reveal>
        <Link href="/" className="chess-logo" aria-label="ChessBuddy home">
          Chess<span>Buddy</span>
        </Link>

        <p>Built for the love of the game.</p>

        <span>© 2026 ChessBuddy</span>
      </footer>
    </main>
  );
}
