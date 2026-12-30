import { brightness, FinishedPiece, Porcelain } from "../components/chess/AdaptivePieces";
import { useState, type CSSProperties } from "react";
import { defaultPieces } from "react-chessboard";
import { chapterThemes, palettes, themes } from "../themes";
import { sets } from "../components/chess/PieceArt";
import { piecesFor } from "../components/chess/ChapterPieces";
import { mobilePalettes } from "../components/chess/BoardSettings";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { Comparisons } from "./Preview";
import s from "./page.module.css";

const ideas = [
  ["Porcelain", "Soft, rounded shading with a pearl highlight."],
  ["Inlay", "Board colors trace the outlines and fine details."],
  ["Reflection", "Color rises from the base and fades at the crown."],
  ["Satin", "A diagonal ribbon of light crosses the piece."],
  ["Lacquer", "A crisp highlight separates the crown from the base."],
  ["Alloy", "Alternating bands of light mimic polished metal."],
] as const;

type Stop = [number, string];

const pieceOptions = [...sets, ...chapterThemes];
const boardOptions = [...themes, ...chapterThemes];
const symbols = Object.fromEntries(Object.keys(defaultPieces).map(code => [
  code, () => (
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <text x="50" y="80" textAnchor="middle" fontFamily="DejaVu Sans, Segoe UI Symbol, serif"
        fontSize="88" fill={code[0] === "w" ? "#fffaf2" : "#1a1524"} stroke="#1a1524" strokeWidth="1.6">
        {"♚♛♜♝♞♟"["KQRBNP".indexOf(code[1])]}
      </text>
    </svg>
  ),
]));

// Move the light in gradient coordinates so the pieces themselves stay still.
const motions = [
  ["5s", "-.58 0", ".58 0"],
  ["4s", "0 .09", "0 -.15"],
  ["6s", "-.32 -.32", ".32 .32"],
  ["5s", "0 -.12", "0 .12"],
  ["8s", "0 -.18", "0 .18"],
] as const;

function Finish({ index, side, color, animate }: { index: number; side: string; color: string; animate: boolean }) {
  const white = side === "w";
  const base = white ? "white" : "black";
  const mix = (amount: number, withColor = base) =>
    `color-mix(in srgb, ${color} ${amount}%, ${withColor})`;
  const shadow = white ? mix(78, "black") : mix(8);
  const shine = white ? base : mix(82, "white");
  const line = white ? "black" : "white";
  const inlay = mix(white ? 36 : 64, line);
  const stops: Stop[][] = [
    [[35, inlay], [50, animate ? mix(white ? 80 : 15, line) : inlay], [65, inlay]],
    [[0, base], [43, base], [74, mix(65)], [84, white ? shadow : mix(85)], [93, mix(30)]],
    [[12, shadow], [34, mix(52)], [47, shine], [61, mix(40)], [86, shadow]],
    [[0, mix(70)], [23, shine], [44, mix(white ? 15 : 50)], [45, shadow], [79, mix(45)], [94, shine]],
    [[8, shadow], [23, mix(60)], [32, shine], [43, mix(75)], [49, shadow], [68, mix(55)], [75, shine], [89, shadow]],
  ];
  const id = `finish-${index}-${side}`;
  if (index === 0) return <Porcelain id={id} white={white} color={color} animate={animate} />;
  const bands = stops[index - 1].map(([offset, tone]) =>
    <stop key={offset} offset={offset / 100} stopColor={tone} />);
  const [duration, from, to] = motions[index - 1];
  const motion = animate && (
    <animateTransform attributeName="gradientTransform" type="translate" dur={duration}
      values={`${from};${to};${from}`} repeatCount="indefinite" calcMode="spline"
      keyTimes="0;0.5;1" keySplines=".42 0 .58 1;.42 0 .58 1" />
  );
  return <linearGradient id={id} x2={index === 1 || index === 3 ? "100%" : "0%"} y2={index === 1 ? "0%" : "100%"}>{bands}{motion}</linearGradient>;
}

export default function TintLab({ board, texture }: { board: readonly string[]; texture?: string }) {
  const [palette, setPalette] = useState("Current");
  const [pieceName, setPieceName] = useState("Standard");
  const pieceTheme = pieceOptions.find(option => option.name === pieceName);
  const pieces = pieceTheme ? piecesFor(pieceTheme) : pieceName === "Symbols" ? symbols : defaultPieces;
  const [enabled, setEnabled] = useState(false);
  const [strength, setStrength] = useState(12.5);
  const showFinish = enabled && strength > 0;
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [motion, setMotion] = useState<boolean>();
  const animate = motion ?? !reducedMotion;
  const options: Record<string, readonly string[]> = { Current: board, ...palettes, "Violet (mobile)": mobilePalettes.Violet };
  const selected = boardOptions.find(option => option.name === palette);
  const [a, b] = selected?.board ?? options[palette];
  const backgroundImage = palette === "Current" ? texture : selected && "texture" in selected ? selected.texture : undefined;
  const reversed = brightness(a) < brightness(b);
  const light = reversed ? b : a;
  const dark = reversed ? a : b;

  return (
    <section id="piece-tint" aria-labelledby="tint-title"
      style={{ "--board-a": a, "--board-b": b, "--finish-strength": `${strength}%` } as CSSProperties}>
      <div className={s.heading}>
        <div>
          <h2 id="tint-title"><span>04</span> Adaptive piece tint</h2>
          <p>Drag to preview all six finishes. Turn off the finish to compare with the original pieces.</p>
        </div>
      </div>
      <div className={s.tintControls}>
        <label>Board
          <select value={palette} onChange={event => setPalette(event.target.value)}>
            {Object.keys(options).map(name => <option key={name}>{name}</option>)}
            <optgroup label="Themes">{themes.map(({ name }) => <option key={name}>{name}</option>)}</optgroup>
            <optgroup label="Chapters">{chapterThemes.map(({ name }) => <option key={name}>{name}</option>)}</optgroup>
          </select>
        </label>
        <label>Pieces
          <select value={pieceName} onChange={event => setPieceName(event.target.value)}>
            <option>Standard</option>
            <option>Symbols</option>
            <optgroup label="Piece sets">{sets.map(({ name }) => <option key={name}>{name}</option>)}</optgroup>
            <optgroup label="Chapters">{chapterThemes.map(({ name }) => <option key={name}>{name}</option>)}</optgroup>
          </select>
        </label>
        <label><input type="checkbox" checked={enabled} onChange={() => setEnabled(!enabled)} /> Show finish</label>
        <label><input type="checkbox" checked={animate} onChange={event => setMotion(event.target.checked)} /> Animate tint</label>
        <div className={s.tintSlider}>
          <label htmlFor="tint-strength">Tint strength</label>
          <input id="tint-strength" type="range" min="0" max="100" step="0.5"
            value={strength} aria-valuetext={`${strength}%`}
            onChange={event => {
              setStrength(event.currentTarget.valueAsNumber);
              setEnabled(true);
            }} />
          <output htmlFor="tint-strength">{strength}%</output>
        </div>
      </div>
      <Comparisons section={4} ideas={ideas}>
        {index => (
          <>
            <svg aria-hidden="true" className={s.tintDefs} data-art="">
              <defs>
                <Finish index={index} side="w" color={light} animate={showFinish && animate} />
                <Finish index={index} side="b" color={dark} animate={showFinish && animate} />
              </defs>
            </svg>
            <div className={`${s.board} ${s.tintBoard}`} role="img" aria-label={showFinish ? ideas[index][0] + " tinted pieces" : "Original pieces"}>
              {Array.from("RNBQKPPKQBNR", (type, i) => {
                const side = i < 6 ? "b" : "w";
                const Icon = pieces[side + type];
                return (
                  <span key={i} style={{ backgroundImage }} className={(i + Math.floor(i / 4)) % 2 ? s.darkSquare : s.lightSquare}>
                    {showFinish
                      ? <FinishedPiece code={side + type} index={index} Icon={Icon} />
                      : <Icon />}
                  </span>
                );
              })}
            </div>
          </>
        )}
      </Comparisons>
    </section>
  );
}
