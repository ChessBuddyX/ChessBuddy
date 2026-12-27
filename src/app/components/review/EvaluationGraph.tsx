"use client";

import { useId, useState } from "react";
import type {
    GameReviewMove,
    MoveClassification,
} from "@/types/game-review";

export type EvaluationGraphMove = Pick<
    GameReviewMove,
    | "nodeId"
    | "ply"
    | "classification"
    | "evaluationBeforeWhiteCp"
    | "evaluationAfterWhiteCp"
>;

interface EvaluationGraphProps {
    moves: EvaluationGraphMove[];
    currentNodeId: string;
    onSelectMove: (nodeId: string, ply: number) => void;
}

export const REVIEW_CLASSIFICATION_COLORS: Record<
    MoveClassification,
    { color: string; tint: string }
> = {
    brilliant: { color: "#38D9C5", tint: "rgba(56, 217, 197, 0.20)" },
    great: { color: "#62A6D9", tint: "rgba(98, 166, 217, 0.20)" },
    best: { color: "#80B83D", tint: "rgba(128, 184, 61, 0.20)" },
    book: { color: "#D5A052", tint: "rgba(213, 160, 82, 0.22)" },
    good: { color: "#A4C77B", tint: "rgba(164, 199, 123, 0.20)" },
    inaccuracy: { color: "#E9B84C", tint: "rgba(233, 184, 76, 0.22)" },
    mistake: { color: "#E79538", tint: "rgba(231, 149, 56, 0.22)" },
    blunder: { color: "#D9534F", tint: "rgba(217, 83, 79, 0.22)" },
};

const LEGEND_ORDER: MoveClassification[] = [
    "brilliant",
    "great",
    "best",
    "book",
    "inaccuracy",
    "mistake",
    "blunder",
];

// Compact 2:1 aspect ratio so the chart fills the card generously inside the narrow sidebar.
const WIDTH = 520;
const HEIGHT = 260;
const PLOT_LEFT = 26;
const PLOT_RIGHT = WIDTH - 6;
const PADDING_Y = 12;
const CENTER_Y = HEIGHT / 2;
const MAX_EVALUATION = 1000;

function formatEvalPawns(cp: number): string {
    const pawns = cp / 100;
    return `${pawns >= 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

function formatMoveLabel(ply: number): string {
    const moveNumber = Math.ceil(ply / 2);
    const isWhite = ply % 2 === 1;
    return isWhite ? `${moveNumber}. W` : `${moveNumber}... B`;
}

export default function EvaluationGraph({
    moves,
    currentNodeId,
    onSelectMove,
}: EvaluationGraphProps) {
    const svgIdPrefix = useId().replace(/:/g, "");
    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

    if (moves.length === 0) {
        return (
            <div className="rounded-xl border border-border/80 bg-background/75 p-4 text-center">
                <p className="text-xs text-muted">
                    No move evaluations available.
                </p>
            </div>
        );
    }

    const plotWidth = PLOT_RIGHT - PLOT_LEFT;
    const usableHalfHeight = CENTER_Y - PADDING_Y;

    // Top half is Black, bottom half is White:
    // White advantage (> 0) pushes upward as a white peak into Black's top area.
    // Black advantage (< 0) pushes downward as a black peak into White's bottom area.
    const points = moves.map((move, index) => {
        const x =
            moves.length === 1
                ? PLOT_LEFT + plotWidth / 2
                : PLOT_LEFT + (index / (moves.length - 1)) * plotWidth;

        const clampedEval = Math.max(
            -MAX_EVALUATION,
            Math.min(MAX_EVALUATION, move.evaluationAfterWhiteCp)
        );

        const y = CENTER_Y - (clampedEval / MAX_EVALUATION) * usableHalfHeight;

        return {
            x,
            y,
            move,
        };
    });

    const linePoints = points
        .map((point) => `${point.x},${point.y}`)
        .join(" ");

    const bottomWhitePolygonPoints = [
        `0,${HEIGHT}`,
        `0,${CENTER_Y}`,
        `${PLOT_LEFT},${points[0].y}`,
        ...points.map((point) => `${point.x},${point.y}`),
        `${WIDTH},${points[points.length - 1].y}`,
        `${WIDTH},${HEIGHT}`,
    ].join(" ");

    const selectedIndex = points.findIndex((point) => point.move.nodeId === currentNodeId);
    const activePoint =
        points.find((point) => point.move.nodeId === hoveredNodeId) ??
        points[selectedIndex] ??
        null;

    const whiteBottomGradId = `${svgIdPrefix}-white-bottom`;
    const ref500Offset = (500 / MAX_EVALUATION) * usableHalfHeight;

    return (
        <section className="space-y-2 rounded-xl border border-border/80 bg-surface-elevated/35 p-2.5">
            {/* Compact header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
                    Evaluation Graph
                </h4>

                {activePoint ? (
                    <div
                        className="flex items-center gap-1.5 rounded-full border bg-background/85 px-2 py-0.5"
                        style={{
                            borderColor:
                                REVIEW_CLASSIFICATION_COLORS[
                                    activePoint.move.classification
                                ].tint,
                        }}
                    >
                        <span
                            className="size-2 shrink-0 rounded-full"
                            style={{
                                backgroundColor:
                                    REVIEW_CLASSIFICATION_COLORS[
                                        activePoint.move.classification
                                    ].color,
                            }}
                        />
                        <span className="font-mono text-[10px] font-medium text-muted">
                            {formatMoveLabel(activePoint.move.ply)}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-foreground tabular-nums">
                            {formatEvalPawns(
                                activePoint.move.evaluationAfterWhiteCp
                            )}
                        </span>
                        <span
                            className="text-[10px] font-semibold capitalize"
                            style={{
                                color: REVIEW_CLASSIFICATION_COLORS[
                                    activePoint.move.classification
                                ].color,
                            }}
                        >
                            {activePoint.move.classification}
                        </span>
                    </div>
                ) : (
                    <span className="text-[10px] font-medium text-muted">
                        White ↑ · Black ↓
                    </span>
                )}
            </div>

            {/* Top-black / bottom-white split chart canvas */}
            <div className="overflow-hidden rounded-lg border border-border/80 bg-[#12131a] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                <svg
                    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                    className="block h-auto w-full select-none"
                    role="group"
                    aria-label="Game evaluation graph. Select a move dot to jump to that position."
                    onMouseLeave={() => setHoveredNodeId(null)}
                >
                    <defs>
                        <linearGradient
                            id={whiteBottomGradId}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                        >
                            <stop offset="0%" stopColor="#e4e4e7" />
                            <stop offset="100%" stopColor="#f8fafc" />
                        </linearGradient>
                    </defs>

                    {/* Bottom half: White region extending upward on White advantage */}
                    <polygon
                        points={bottomWhitePolygonPoints}
                        fill={`url(#${whiteBottomGradId})`}
                    />

                    {/* Subtle scale reference lines (+5 in top black half, 0 center, -5 in bottom white half) */}
                    <line
                        x1={PLOT_LEFT}
                        y1={CENTER_Y - ref500Offset}
                        x2={WIDTH}
                        y2={CENTER_Y - ref500Offset}
                        stroke="#ffffff"
                        strokeWidth="1"
                        strokeDasharray="3 4"
                        strokeOpacity="0.14"
                    />
                    <line
                        x1={0}
                        y1={CENTER_Y}
                        x2={WIDTH}
                        y2={CENTER_Y}
                        stroke="#71717a"
                        strokeWidth="1.1"
                        strokeOpacity="0.45"
                    />
                    <line
                        x1={PLOT_LEFT}
                        y1={CENTER_Y + ref500Offset}
                        x2={WIDTH}
                        y2={CENTER_Y + ref500Offset}
                        stroke="#18181b"
                        strokeWidth="1"
                        strokeDasharray="3 4"
                        strokeOpacity="0.14"
                    />

                    {/* Axis labels */}
                    <text
                        x={4}
                        y={CENTER_Y - ref500Offset + 3.5}
                        fill="#a1a1aa"
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="600"
                    >
                        +5
                    </text>
                    <text
                        x={9}
                        y={CENTER_Y + 3.5}
                        fill="#71717a"
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="600"
                    >
                        0
                    </text>
                    <text
                        x={4}
                        y={CENTER_Y + ref500Offset + 3.5}
                        fill="#52525b"
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="600"
                    >
                        -5
                    </text>

                    {/* Boundary stroke between White and Black areas */}
                    {points.length > 1 && (
                        <polyline
                            points={linePoints}
                            fill="none"
                            stroke="#71717a"
                            strokeWidth="1.75"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                        />
                    )}

                    {/* Interactive vertical bands across every move so clicking near any move jumps smoothly */}
                    {points.map((point, index) => {
                        const prevX =
                            index === 0
                                ? PLOT_LEFT
                                : (points[index - 1].x + point.x) / 2;
                        const nextX =
                            index === points.length - 1
                                ? WIDTH
                                : (point.x + points[index + 1].x) / 2;

                        return (
                            <rect
                                key={`band-${point.move.nodeId}-${point.move.ply}`}
                                x={prevX}
                                y={0}
                                width={Math.max(4, nextX - prevX)}
                                height={HEIGHT}
                                fill="transparent"
                                className="cursor-pointer"
                                onMouseEnter={() =>
                                    setHoveredNodeId(point.move.nodeId)
                                }
                                onClick={() =>
                                    onSelectMove(
                                        point.move.nodeId,
                                        point.move.ply
                                    )
                                }
                            />
                        );
                    })}

                    {/* Hovered crosshair guide */}
                    {points.map(({ x, move }) =>
                        hoveredNodeId === move.nodeId &&
                            currentNodeId !== move.nodeId ? (
                            <line
                                key={`hover-${move.nodeId}-${move.ply}`}
                                x1={x}
                                y1={PADDING_Y - 4}
                                x2={x}
                                y2={HEIGHT - PADDING_Y + 4}
                                stroke="#eab308"
                                strokeWidth="1.6"
                                strokeDasharray="3 3"
                                strokeOpacity="0.7"
                                pointerEvents="none"
                            />
                        ) : null
                    )}

                    {/* Current active position indicator */}
                    {points.map(({ x, move }) =>
                        move.nodeId === currentNodeId ? (
                            <g
                                key={`selected-${move.nodeId}-${move.ply}`}
                                pointerEvents="none"
                            >
                                <line
                                    x1={x}
                                    y1={6}
                                    x2={x}
                                    y2={HEIGHT - 6}
                                    stroke="#eab308"
                                    strokeWidth="2.4"
                                    strokeOpacity="0.95"
                                />
                                <circle
                                    cx={x}
                                    cy={6}
                                    r="3.2"
                                    fill="#eab308"
                                />
                            </g>
                        ) : null
                    )}

                    {/* Move classification dots */}
                    {points.map(({ x, y, move }) => {
                        const selected = move.nodeId === currentNodeId;
                        const hovered = move.nodeId === hoveredNodeId;
                        const isRoutineGood = move.classification === "good";

                        if (isRoutineGood && !selected && !hovered) {
                            return null;
                        }

                        const palette =
                            REVIEW_CLASSIFICATION_COLORS[move.classification];

                        return (
                            <g
                                key={`dot-${move.nodeId}-${move.ply}`}
                                role="button"
                                tabIndex={0}
                                aria-label={`Move ${move.ply}, ${move.classification}, evaluation ${formatEvalPawns(move.evaluationAfterWhiteCp)} pawns`}
                                onMouseEnter={() =>
                                    setHoveredNodeId(move.nodeId)
                                }
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onSelectMove(move.nodeId, move.ply);
                                }}
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" ||
                                        event.key === " "
                                    ) {
                                        event.preventDefault();
                                        onSelectMove(move.nodeId, move.ply);
                                    }
                                }}
                                className="cursor-pointer focus:outline-none"
                            >
                                <circle
                                    cx={x}
                                    cy={y}
                                    r="14"
                                    fill="transparent"
                                />

                                <circle
                                    cx={x}
                                    cy={y}
                                    r={selected || hovered ? 10 : 8}
                                    fill={palette.tint}
                                />

                                <circle
                                    cx={x}
                                    cy={y}
                                    r={selected ? 6.2 : hovered ? 5.6 : 4.6}
                                    fill={palette.color}
                                    stroke={selected ? "var(--gold)" : "#12131a"}
                                    strokeWidth={selected ? "2" : "1.4"}
                                >
                                    <title>
                                        {`${formatMoveLabel(move.ply)}: ${move.classification} (${formatEvalPawns(move.evaluationAfterWhiteCp)})`}
                                    </title>
                                </circle>
                            </g>
                        );
                    })}
                </svg>
            </div>

            <div className="flex gap-2 lg:pointer-fine:hidden">
                {[-1, 1].map((step) => {
                    const target = moves[selectedIndex + step];
                    return (
                        <button
                            key={step}
                            type="button"
                            disabled={!target}
                            className="min-h-11 flex-1 rounded-lg border border-border bg-background text-xs font-semibold disabled:opacity-40"
                            onClick={() => {
                                setHoveredNodeId(null);
                                onSelectMove(target.nodeId, target.ply);
                            }}
                        >
                            {step < 0 ? "Previous move" : "Next move"}
                        </button>
                    );
                })}
            </div>

            {/* Compact legend row */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-0.5 pt-0.5">
                {LEGEND_ORDER.map((classification) => {
                    const palette =
                        REVIEW_CLASSIFICATION_COLORS[classification];

                    return (
                        <div
                            key={classification}
                            className="flex items-center gap-1"
                        >
                            <span
                                className="size-2 shrink-0 rounded-full"
                                style={{
                                    backgroundColor: palette.color,
                                }}
                            />
                            <span className="text-[10px] font-medium capitalize text-muted">
                                {classification}
                            </span>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
