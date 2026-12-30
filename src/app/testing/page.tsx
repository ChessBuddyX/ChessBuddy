"use client";

import { useEffect, useMemo, useState } from "react";
import { playIllegalMoveSound, useMoveSound } from "@/app/hooks/chess/useMoveSound";
import { Chess, type Square } from "chess.js";
import { Chessboard, type PieceDropHandlerArgs } from "react-chessboard";
import Engine from "../stockfish/engine";
import EvalBar from "../components/Engine/EvalBar";
import { useTheme } from "../useTheme";

export default function TestingPage() {
  const { boardColors, boardState, matchBoard } = useTheme();
  const engine = useMemo(() => new Engine(), []);

  const [chessGame] = useState(() => new Chess());

  const [chessPosition, setChessPosition] = useState(chessGame.fen());
  useMoveSound(chessPosition);
  const [positionEvaluation, setPositionEvaluation] = useState(0);
  const [depth, setDepth] = useState(10);
  const [bestLine, setBestLine] = useState("");
  const [possibleMate, setPossibleMate] = useState("");

  useEffect(() => {
    const handlePageHide = () => engine.terminate();
    window.addEventListener("pagehide", handlePageHide);

    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [engine]);

  useEffect(() => {
    const unsubscribe = engine.onMessage(
      ({ positionEvaluation, possibleMate, pv, depth }) => {
        if (depth && depth < 10) return;

        if (positionEvaluation) {
          const evaluation = Number(positionEvaluation) / 100;
          setPositionEvaluation(
            (chessGame.turn() === "w" ? 1 : -1) * evaluation,
          );
        }

        if (possibleMate) setPossibleMate(possibleMate);
        if (depth) setDepth(depth);
        if (pv) setBestLine(pv);
      },
    );

    if (chessGame.isGameOver() || chessGame.isDraw()) {
      engine.stop();
      return unsubscribe;
    }

    engine.evaluatePosition(chessPosition, 20);

    return () => {
      unsubscribe();
      engine.stop();
    };
  }, [chessPosition, chessGame, engine]);

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs) {
    if (!targetSquare || targetSquare === sourceSquare) return false;

    try {
      chessGame.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });
    } catch {
      playIllegalMoveSound();
      return false;
    }

    setChessPosition(chessGame.fen());
    engine.stop();
    setPossibleMate("");
    setBestLine("");
    return true;
  }

  const bestMove = bestLine.split(" ")[0];

  const chessboardOptions = {
    ...(matchBoard && {
      lightSquareStyle: { backgroundColor: boardColors[0] },
      darkSquareStyle: { backgroundColor: boardColors[1] },
    }),
    arrows: bestMove
      ? [
          {
            startSquare: bestMove.substring(0, 2) as Square,
            endSquare: bestMove.substring(2, 4) as Square,
            color: "rgb(0, 128, 0)",
          },
        ]
      : undefined,
    position: chessPosition,
    onPieceDrop,
    id: "analysis-board",
    boardStyle: {
      borderRadius: "8px",
      width: "100%",
    },
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center gap-4 box-border px-4 py-6">
      <div>
        Position Evaluation:{" "}
        {possibleMate ? `#${possibleMate}` : positionEvaluation}
        {"; "}
        Depth: {depth}
      </div>

      <div className="text-center">
        Best line: <i>{bestLine.slice(0, 40)}</i> ...
      </div>

      <div className="flex w-[min(600px,calc(100vw-32px),calc(100svh-190px))] max-w-full items-stretch gap-4">
        <EvalBar evaluation={positionEvaluation} mate={possibleMate !== "" ? Number(possibleMate) : null} />

        <div data-board-state={boardState} className="neo-board min-w-0 flex-1 rounded-lg">
          <Chessboard options={chessboardOptions} />
        </div>
      </div>

      <p className="text-[0.8rem] text-[#666]">
        Make moves on the board to analyze positions. The green arrow shows
        Stockfish&apos;s suggested best move. The evaluation is shown in
        centipawns (positive numbers favor White, negative favor Black).
      </p>
    </div>
    )
  }
