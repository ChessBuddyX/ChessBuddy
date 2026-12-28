"use client";

import { useId } from "react";
import css from "./ToTMascot.module.css";

export type MascotMood = "idle" | "thinking" | "good" | "great" | "brilliant" | "alert" | "celebration" | "checkmate";

const BRILLIANT_COLOR = "#38D9C5";
const CAUTION_COLOR = "#F59E0B";
const BLUNDER_COLOR = "#D9534F";

export interface DgtPalette {
  body: string;
  bodyStroke: string;
  screenTop: string;
  screenBottom: string;
  leftLever: string;
  rightLever: string;
  primaryEye: string;
  goodEye: string;
  divider: string;
  barOne: string;
  barTwo: string;
}

export function getMoodClass(mood: MascotMood): string {
  switch (mood) {
    case "thinking":
      return css.animThinking;
    case "good":
      return "";
    case "great":
      return css.animGreat;
    case "brilliant":
      return css.animBrilliant;
    case "alert":
      return css.animBlunder;
    case "celebration":
      return css.celebrate;
    case "checkmate":
      return css.checkmate;
    default:
      return css.animIdle;
  }
}

function CautionEye({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <polygon
        points={`${cx},${cy - 5.2} ${cx - 5.3},${cy + 4.4} ${cx + 5.3},${cy + 4.4}`}
        fill={CAUTION_COLOR}
        stroke={BLUNDER_COLOR}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <rect x={cx - 0.85} y={cy - 2.3} width="1.7" height="3.7" rx="0.8" fill="#180a08" />
      <circle cx={cx} cy={cy + 2.8} r="0.9" fill="#180a08" />
    </g>
  );
}

export function ToTMascot({
  mood,
  palette,
}: {
  mood: MascotMood;
  palette: DgtPalette;
}) {
  const glassId = useId();
  const beamId = useId();
  const isBrilliant = mood === "brilliant";
  const isHappy = mood === "good" || mood === "great";
  const isBlunder = mood === "alert";
  const celebration = mood === "celebration";
  const checkmate = mood === "checkmate";

  const activeAccent = celebration || checkmate ? "#ffda65" : isBrilliant
    ? BRILLIANT_COLOR
    : isBlunder
      ? BLUNDER_COLOR
      : isHappy
        ? palette.goodEye
        : palette.primaryEye;

  return (
    <svg
      aria-hidden="true"
      data-mood={mood}
      viewBox="0 0 68 72"
      className={`size-full overflow-visible ${getMoodClass(mood)}`}
    >
      <defs>
        <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.screenTop} />
          <stop offset="100%" stopColor={palette.screenBottom} />
        </linearGradient>

        <linearGradient id={beamId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={BRILLIANT_COLOR} stopOpacity="0.45" />
          <stop offset="65%" stopColor="#fef08a" stopOpacity="0.14" />
          <stop offset="100%" stopColor={BRILLIANT_COLOR} stopOpacity="0" />
        </linearGradient>
      </defs>

      {celebration && (
        <g className={css.confetti} strokeWidth="3" strokeLinecap="round" fill="none">
          <path stroke="#ffda65" d="M8 17 4 12M34 7V1M61 20 66 17M15 5 14 2" />
          <path stroke="#7aefdf" d="M4 37 1 32M52 6 55 2M24 9 21 5M64 29 68 26" />
          <path stroke="#ff90bc" d="M11 27 6 25M44 9 46 5M59 10 64 6M16 13 11 9" />
        </g>
      )}
      {checkmate && (
        <g className={css.crown} stroke="#784819" strokeLinejoin="round" strokeWidth="1.4">
          <path d="M20 16 16 2 26 8 34 -3 42 8 52 2 48 16Z" fill="#ffdb64" />
          <path d="M34 3 38 9 34 13 30 9Z" fill="#d25172" />
          <path d="M21 16H47" stroke="#fff2ba" strokeWidth="2" />
        </g>
      )}
      {/* Ascending heavenly beam & floating halo during Brilliant!! */}
      {isBrilliant && (
        <g pointerEvents="none">
          <polygon
            points="18,0 50,0 58,64 10,64"
            fill={`url(#${beamId})`}
            className={css.heavenBeam}
          />
          <ellipse
            cx="34"
            cy="5.5"
            rx="15"
            ry="3.6"
            fill="none"
            stroke={BRILLIANT_COLOR}
            strokeWidth="2.1"
            className={css.haloPulse}
          />
          <ellipse
            cx="34"
            cy="5.5"
            rx="15"
            ry="3.6"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.65"
            strokeWidth="0.9"
            className={css.haloPulse}
          />
          <circle cx="10" cy="14" r="1.4" fill={BRILLIANT_COLOR} />
          <circle cx="58" cy="12" r="1.6" fill="#fef08a" />
          <circle cx="55" cy="24" r="1.1" fill={BRILLIANT_COLOR} />
        </g>
      )}

      {/* Rising smoke clouds & sparks during Blunder malfunction */}
      {isBlunder && (
        <g pointerEvents="none">
          <g className={css.smokePuff1}>
            <circle cx="21" cy="13" r="4.2" fill="#9ca3af" opacity="0.65" />
            <circle cx="17.5" cy="10.5" r="3" fill="#d1d5db" opacity="0.45" />
          </g>
          <g className={css.smokePuff2}>
            <circle cx="34" cy="11" r="5" fill="#6b7280" opacity="0.7" />
            <circle cx="37.5" cy="8.5" r="3.2" fill="#9ca3af" opacity="0.5" />
          </g>
          <g className={css.smokePuff3}>
            <circle cx="47" cy="13" r="4" fill="#9ca3af" opacity="0.65" />
            <circle cx="50" cy="10" r="2.8" fill="#e5e7eb" opacity="0.45" />
          </g>

          {/* Short-circuit sparks */}
          <path
            d="M8 21 L12 24 L9 27"
            fill="none"
            stroke={CAUTION_COLOR}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M60 22 L56 25 L59 28"
            fill="none"
            stroke={BLUNDER_COLOR}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Angled DGT wedge body */}
      <path
        d="M11 25 C11 20 15 17 20 17 H48 C53 17 57 20 57 25 L59 52 C59 57 55 61 50 61 H18 C13 61 9 57 9 52 Z"
        fill={palette.body}
        stroke={mood === "idle" || mood === "thinking" ? palette.bodyStroke : activeAccent}
        strokeOpacity={isBlunder || isBrilliant ? 0.95 : 0.75}
        strokeWidth="1.5"
      />

      {/* Top touch rocker lever */}
      <g className={isBlunder ? css.glitchSlice : css.rockerBar}>
        <rect
          x="17"
          y="14"
          width="15"
          height="4"
          rx="2"
          fill={isBlunder ? BLUNDER_COLOR : isBrilliant ? BRILLIANT_COLOR : palette.leftLever}
        />
        <rect
          x="36"
          y="14"
          width="15"
          height="4"
          rx="2"
          fill={isBlunder ? CAUTION_COLOR : palette.rightLever}
        />
      </g>

      {/* Wide glossy digital LED screen */}
      <rect
        x="14"
        y="24"
        width="40"
        height="27"
        rx="7"
        fill={celebration || checkmate ? "#24172d" : `url(#${glassId})`}
        stroke={activeAccent}
        strokeOpacity="0.75"
        strokeWidth="1.25"
      />

      {/* Glitch scanline distortion slices inside screen during Blunder */}
      {isBlunder && (
        <g pointerEvents="none" className={css.glitchSlice}>
          <rect x="15" y="28" width="17" height="2" rx="1" fill="#38bdf8" opacity="0.45" />
          <rect x="34" y="39" width="19" height="2.2" rx="1" fill={BLUNDER_COLOR} opacity="0.5" />
          <rect x="18" y="45" width="24" height="1.5" rx="0.75" fill={CAUTION_COLOR} opacity="0.45" />
        </g>
      )}

      {/* Eyes */}
      <g className={isBrilliant || isBlunder || celebration || checkmate ? undefined : css.gazeShift}>
        <g className={mood === "idle" ? css.blinkEyes : undefined}>
          {celebration ? (
            <g fill={activeAccent}>
              {[24, 44].map(x => <path key={x} transform={`translate(${x} 35)`} d="M0 -7 2 -2 7 -2 3 1 4 6 0 3 -4 6 -3 1 -7 -2 -2 -2Z" />)}
              <path d="M29 43Q34 49 39 43" stroke={activeAccent} strokeWidth="2" fill="none" strokeLinecap="round" />
            </g>
          ) : checkmate ? (
            <g stroke={activeAccent} strokeWidth="2.4" strokeLinecap="round">
              {[24, 44].map(x => <path key={x} transform={`translate(${x} 37)`} d="M-2 -6 -4 6M4 -6 2 6M-5 -2H6M-6 2H5" />)}
            </g>
          ) : isBrilliant ? (
            /* !! in Brilliant teal (#38D9C5) inside both eyes */
            <g fill={BRILLIANT_COLOR}>
              <rect x="21.2" y="29" width="2.2" height="7.5" rx="1.1" />
              <circle cx="22.3" cy="39.4" r="1.25" />
              <rect x="25.2" y="29" width="2.2" height="7.5" rx="1.1" />
              <circle cx="26.3" cy="39.4" r="1.25" />

              <rect x="40.6" y="29" width="2.2" height="7.5" rx="1.1" />
              <circle cx="41.7" cy="39.4" r="1.25" />
              <rect x="44.6" y="29" width="2.2" height="7.5" rx="1.1" />
              <circle cx="45.7" cy="39.4" r="1.25" />
            </g>
          ) : isHappy ? (
            /* Happy chevrons for Good, Best and Great moves */
            <>
              <path
                d="M21 38 L25 33 L29 38"
                fill="none"
                stroke={activeAccent}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M39 38 L43 33 L47 38"
                fill="none"
                stroke={activeAccent}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          ) : isBlunder ? (
            /* Glitching Caution Warning Eyes for Blunder */
            <g className={css.glitchSlice}>
              {/* Chromatic red/cyan glitch ghost offsets */}
              <g opacity="0.55" transform="translate(-1.3 0.5)">
                <polygon points="25,31.3 19.7,40.9 30.3,40.9" fill="none" stroke="#22d3ee" strokeWidth="1" />
                <polygon points="43,31.3 37.7,40.9 48.3,40.9" fill="none" stroke={BLUNDER_COLOR} strokeWidth="1" />
              </g>
              <CautionEye cx={25} cy={36.5} />
              <CautionEye cx={43} cy={36.5} />
            </g>
          ) : (
            <>
              <rect
                x="21"
                y="31"
                width="8"
                height="10"
                rx="4"
                fill={activeAccent}
              />
              <rect
                x="39"
                y="31"
                width="8"
                height="10"
                rx="4"
                fill={activeAccent}
              />
            </>
          )}
        </g>
      </g>

      {/* Digital colon divider */}
      <circle
        cx="34"
        cy="34"
        r="1.2"
        fill={isBlunder ? CAUTION_COLOR : isBrilliant ? BRILLIANT_COLOR : palette.divider}
      />
      <circle
        cx="34"
        cy="39"
        r="1.2"
        fill={isBlunder ? BLUNDER_COLOR : isBrilliant ? BRILLIANT_COLOR : palette.divider}
      />

      {/* Bottom tempo indicator segments */}
      <rect
        x="21"
        y="54"
        width="8"
        height="2.4"
        rx="1.2"
        fill={isBlunder ? BLUNDER_COLOR : isBrilliant ? BRILLIANT_COLOR : palette.barOne}
      />
      <rect
        x="31"
        y="54"
        width="6"
        height="2.4"
        rx="1.2"
        fill={isBlunder ? CAUTION_COLOR : palette.barTwo}
        opacity={isBlunder ? 0.9 : 0.75}
      />
      <rect
        x="39"
        y="54"
        width="8"
        height="2.4"
        rx="1.2"
        fill={palette.barTwo}
        opacity={isBlunder ? 0.18 : 0.4}
      />
    </svg>
  );
}
