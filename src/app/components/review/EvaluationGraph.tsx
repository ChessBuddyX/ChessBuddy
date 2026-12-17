
"use client";

import type {
    GameReviewMove,
    MoveClassification,
} from "@/types/game-review";

interface EvaluationGraphProps {
    moves: GameReviewMove[];
    currentNodeId: string;
    onSelectMove: (nodeId: string) => void;
}

const COLORS: Record<MoveClassification, string> = {
    brilliant: "#38bdf8",
    great: "#22c55e",
    best: "#16a34a",
    good: "#94a3b8",
    book: "#a78bfa",
    inaccuracy: "#eab308",
    mistake: "#fb923c",
    blunder: "#ef4444",
};

const WIDTH = 600;
const HEIGHT = 150;
const PADDING_X = 12;
const CENTER_Y = HEIGHT / 2;
const MAX_EVALUATION = 1000;

export default function EvaluationGraph({
    moves,
    currentNodeId,
    onSelectMove,
}: EvaluationGraphProps) {
    if (moves.length === 0) {
        return (
            <div className="rounded-xl border border-border bg-background p-6 text-center">
                <p className="text-sm text-muted">
                    No move evaluations available.
                </p>
            </div>
        );
    }

    // Keep every move for the evaluation line.
    const points = moves.map((move, index) => {
        const x =
            moves.length === 1
                ? WIDTH / 2
                : PADDING_X +
                  (index / (moves.length - 1)) *
                  (WIDTH - PADDING_X * 2);

        const evaluation = Math.max(
            -MAX_EVALUATION,
            Math.min(MAX_EVALUATION, move.evaluationAfterWhiteCp)
        );

        const y =
            CENTER_Y -
            (evaluation / MAX_EVALUATION) * (CENTER_Y - 12);

        return {
            x,
            y,
            move,
        };
    });

    const linePoints = points
        .map((point) => `${point.x},${point.y}`)
        .join(" ");

    // Hide Good and Book markers only.
    const visiblePoints = points.filter(
        ({ move }) =>
            move.classification !== "good" &&
            move.classification !== "book"
    );

    return (
        <section className="rounded-xl border border-border bg-background p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-foreground">
                    Evaluation Graph
                </h4>

                <span className="text-[11px] text-muted">
                    White advantage ↑
                </span>
            </div>

            <div className="overflow-hidden rounded-lg bg-[#252525]">
                <svg
                    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                    className="block h-auto w-full"
                    role="group"
                    aria-label="Game evaluation graph. Select a point to navigate to that move."
                >
                    {/* Zero evaluation line */}
                    <line
                        x1="0"
                        y1={CENTER_Y}
                        x2={WIDTH}
                        y2={CENTER_Y}
                        stroke="#777777"
                        strokeWidth="1"
                        opacity="0.65"
                    />

                    {/* Evaluation area */}
                    {points.length > 1 && (
                        <polygon
                            points={[
                                `${points[0].x},${CENTER_Y}`,
                                ...points.map(
                                    (point) => `${point.x},${point.y}`
                                ),
                                `${points[points.length - 1].x},${CENTER_Y}`,
                            ].join(" ")}
                            fill="#ffffff"
                            opacity="0.9"
                        />
                    )}

                    {/* Evaluation line: includes every move */}
                    {points.length > 1 && (
                        <polyline
                            points={linePoints}
                            fill="none"
                            stroke="#d4d4d4"
                            strokeWidth="2"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                        />
                    )}

                    {/* Current position indicator */}
                    {points.map(({ x, move }) =>
                        move.nodeId === currentNodeId ? (
                            <line
                                key={`selected-${move.nodeId}`}
                                x1={x}
                                y1="0"
                                x2={x}
                                y2={HEIGHT}
                                stroke="#facc15"
                                strokeWidth="3"
                            />
                        ) : null
                    )}

                    {/* Only show classification markers except Good and Book */}
                    {visiblePoints.map(({ x, y, move }) => {
                        const selected = move.nodeId === currentNodeId;

                        return (
                            <g
                                key={move.nodeId}
                                role="button"
                                tabIndex={0}
                                aria-label={`Move ${move.ply}, ${move.classification}, evaluation ${(move.evaluationAfterWhiteCp / 100).toFixed(2)} pawns`}
                                onClick={() => onSelectMove(move.nodeId)}
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" ||
                                        event.key === " "
                                    ) {
                                        event.preventDefault();
                                        onSelectMove(move.nodeId);
                                    }
                                }}
                                className="cursor-pointer"
                            >
                                <circle
                                    cx={x}
                                    cy={y}
                                    r="9"
                                    fill="transparent"
                                />

                                <circle
                                    cx={x}
                                    cy={y}
                                    r={selected ? 6 : 5}
                                    fill={COLORS[move.classification]}
                                    stroke={selected ? "#ffffff" : "none"}
                                    strokeWidth="1.5"
                                >
                                    <title>
                                        Move {move.ply}: {move.classification} (
                                        {(move.evaluationAfterWhiteCp / 100).toFixed(2)} pawns)
                                    </title>
                                </circle>
                            </g>
                        );
                    })}
                </svg>
            </div>

            {/* Legend */}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                {(
                    [
                        "brilliant",
                        "great",
                        "best",
                        "inaccuracy",
                        "mistake",
                        "blunder",
                    ] as const
                ).map((classification) => (
                    <div
                        key={classification}
                        className="flex items-center gap-1.5"
                    >
                        <span
                            className="size-2 rounded-full"
                            style={{
                                backgroundColor: COLORS[classification],
                            }}
                        />

                        <span className="text-[10px] capitalize text-muted">
                            {classification}
                        </span>
                    </div>
                ))}
            </div>

            <p className="mt-3 text-[11px] text-muted">
                Click any colored point to jump to that position in the game.
            </p>
        </section>
    );
}
