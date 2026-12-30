"use client";

import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard, defaultPieces } from "react-chessboard";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { useMediaQuery } from "@/app/hooks/useMediaQuery";
import { useMoveSound } from "@/app/hooks/chess/useMoveSound";
import { useTheme } from "../../useTheme";
import { useAdaptivePieces } from "../chess/AdaptivePieces";
import { piecesFor } from "../chess/ChapterPieces";
import styles from "./MobileHero.module.css";

function buildReplay() {
  const chess = new Chess();
  chess.loadPgn("1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3");
  return [
    ["g6", "The knight is pinned to the queen."],
    ["Nxe5", "The knight moves anyway."],
    ["Bxd1", "Black takes the queen."],
    ["Bxf7+", "The bishop draws the king out."],
    ["Ke7", "The king has just one escape."],
    ["Nd5#", "Two knights and a bishop finish it."],
  ].map(([san, caption]) => ({ move: chess.move(san), caption }));
}

const replay = buildReplay();

export default function MobileBoardAnimation() {
  const { boardColors, boardState, boardSurface, matchBoard, boardTheme: chapterTheme, pieceTheme } = useTheme();
  const pieces = useAdaptivePieces(pieceTheme ? piecesFor(pieceTheme) : defaultPieces, matchBoard ? boardColors : ["#f3e6d2", "var(--board-dark, #9576a4)"]);
  const board = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState<boolean>();
  const [inView, setInView] = useState(false);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const end = step === replay.length - 1;
  const running = !end && (playing ?? !reduced);
  const { move, caption } = replay[step];
  useMoveSound(move.after);

  useEffect(() => {
    if (!board.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.intersectionRatio >= 0.5);
    }, { threshold: 0.5 });
    observer.observe(board.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!running || !inView) return;
    const timer = setTimeout(() => setStep(step + 1), 1850);
    return () => clearTimeout(timer);
  }, [step, running, inView]);

  function seek(delta: number) {
    setPlaying(false);
    setStep(step + delta);
  }

  const highlight = { boxShadow: "inset 0 0 0 80px #ffdb427a" };
  return (
    <>
      <div className={styles.stage} ref={board} aria-hidden="true" inert>
        <div className={styles.board} data-board-state={boardState}>
          <Chessboard key={round} options={{
            id: "mobile-replay",
            position: move.after,
            allowDragging: false,
            allowDrawingArrows: false,
            showNotation: false,
            showAnimations: !reduced,
            animationDurationInMs: 360,
            squareStyles: { [move.from]: highlight, [move.to]: highlight },
            pieces,
            boardStyle: pieceTheme && "staunton" in pieceTheme && pieceTheme.staunton
              ? { ...boardSurface, overflow: "visible" } : boardSurface,
            lightSquareStyle: { backgroundImage: chapterTheme?.texture, backgroundColor: boardSurface ? "transparent" : matchBoard ? boardColors[0] : "#f3e6d2" },
            darkSquareStyle: { backgroundImage: chapterTheme?.texture, backgroundColor: boardSurface ? "transparent" : matchBoard ? boardColors[1] : "var(--board-dark, #9576a4)" },
          }} />
        </div>
      </div>
      <div className={styles.caption}>
        <div className={styles.progress} aria-hidden="true">
          {replay.map(({ move: item }, i) => <span key={item.san} data-lit={i <= step} />)}
        </div>
        <p aria-live={running ? "off" : "polite"}><b>{move.san}</b> {caption}</p>
        <div className={styles.controls}>
          <button aria-label="Previous move" disabled={!step} onClick={() => seek(-1)}><ChevronLeft /></button>
          <button aria-label={end ? "Replay" : running ? "Pause" : "Play"} onClick={() => {
            if (end) {
              setRound(round + 1);
              setStep(0);
            }
            setPlaying(!running);
          }}>
            {end ? <RotateCcw /> : running ? <Pause /> : <Play />}
          </button>
          <button aria-label="Next move" disabled={end} onClick={() => seek(1)}><ChevronRight /></button>
        </div>
      </div>
    </>
  );
}
