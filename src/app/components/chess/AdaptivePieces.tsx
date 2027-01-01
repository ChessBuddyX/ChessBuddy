import { memo, useId, useMemo, type CSSProperties } from "react";
import type { PieceRenderObject } from "react-chessboard";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useTheme } from "../../useTheme";

export function Porcelain({ id, white, color, animate }: {
  id: string; white: boolean; color: string; animate: boolean;
}) {
  const base = white ? "white" : "black";
  const mix = (amount: number, withColor = base) =>
    `color-mix(in srgb, ${color} ${amount}%, ${withColor})`;
  return (
    <radialGradient id={id} cx="36%" cy="27%" r="78%">
      <stop offset="0" stopColor={white ? base : mix(82, "white")} />
      <stop offset=".23" stopColor={mix(white ? 8 : 65)} />
      <stop offset=".55" stopColor={mix(white ? 50 : 22)} />
      <stop offset=".76" stopColor={white ? mix(78, "black") : mix(8)} />
      <stop offset=".95" stopColor={mix(60)} />
      {animate && <animateTransform attributeName="gradientTransform" type="translate" dur="7s"
        values="-.08 0;.22 .12;-.08 0" repeatCount="indefinite" calcMode="spline"
        keyTimes="0;0.5;1" keySplines=".42 0 .58 1;.42 0 .58 1" />}
    </radialGradient>
  );
}

export const FinishedPiece = memo(function FinishedPiece({ code, index, Icon, color, animate, style }: {
  code: string; index: number; Icon: PieceRenderObject[string]; color?: string; animate?: boolean; style?: CSSProperties;
}) {
  const id = useId();
  const white = code[0] === "w";
  const finish = color ? `url(#${id}-paint)` : `url(#finish-${index}-${code[0]})`;
  const body = index === 1 ? (white ? "white" : "black") : finish;
  const detail = index === 1 ? finish : white ? "#141317" : "white";
  const shadow = "drop-shadow(0 0 0.8px color-mix(in srgb, black var(--finish-strength), transparent))";
  // Alpha captures the silhouette. Luminance isolates white fills and engraved lines.
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ overflow: "visible", ...style, filter: white ? style?.filter : shadow }}>
      <defs>
        {color && <Porcelain id={id + "-paint"} white={white} color={color} animate={!!animate} />}
        <g id={id}><Icon /></g>
        <mask id={id + "-shape"} style={{ maskType: "alpha" }}><use href={"#" + id} /></mask>
        <mask id={id + "-light"} style={{ maskType: "luminance" }}><use href={"#" + id} /></mask>
      </defs>
      <use href={"#" + id} />
      <g mask={`url(#${id}-shape)`} style={{ opacity: "var(--finish-strength)" }}>
        <rect y="-40" width="100" height="140" fill={white ? detail : body} />
        <rect y="-40" width="100" height="140" fill={white ? body : detail} mask={`url(#${id}-light)`} />
      </g>
    </svg>
  );
});

export function brightness(hex: string) {
  return [0.213, 0.715, 0.072].reduce((sum, weight, i) =>
    sum + weight * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16), 0);
}

export function useAdaptivePieces(army: PieceRenderObject, colors?: readonly string[]) {
  const { adaptiveTint, boardColors } = useTheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [a, b] = colors ?? boardColors;
  return useMemo(() => {
    if (!adaptiveTint) return army;
    const [light, dark] = brightness(a) < brightness(b) ? [b, a] : [a, b];
    const pieces: PieceRenderObject = {};
    for (const [code, Icon] of Object.entries(army)) {
      pieces[code] = props => <FinishedPiece code={code} Icon={Icon} index={0}
        color={code[0] === "w" ? light : dark} animate={!reducedMotion}
        style={{ ...props?.svgStyle, "--finish-strength": "50%" } as CSSProperties} />;
    }
    return pieces;
  }, [army, adaptiveTint, a, b, reducedMotion]);
}
