import { useId, type CSSProperties } from "react";
import { engravedSet, type Kind, type PieceProps } from "./EngravedPieces";

export { kinds } from "./EngravedPieces";

// Small, solid emblems for the circular tokens.
const emblems: Record<Kind, string> = {
  K: "M46 21H54V29H62V36H54V45C69 32 84 48 65 65H35C16 48 31 32 46 45V36H38V29H46Z",
  Q: "M20 36 39 48 50 24 61 48 80 36 66 65H34Z M16 32a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M46 21a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M76 32a4 4 0 1 0 8 0 4 4 0 1 0-8 0",
  R: "M27 30H38V39H45V30H55V39H62V30H73V48L64 53V65H36V53L27 48Z",
  B: "M50 21 59 31 46 48 64 37Q77 50 58 60L62 65H38L42 60Q18 43 50 21Z",
  N: "M31 65Q35 56 48 48L31 55 22 48 39 33V21L50 29Q73 29 68 65Z",
  P: "M44 50A13 13 0 1 1 56 50L66 65H34Z",
};

function Medallion({ kind, white }: PieceProps) {
  const face = white ? "#fffbee" : "#192238";
  const ink = white ? "#192238" : "#fffbee";
  return <>
    <circle cx="50" cy="52" r="42" fill={ink}/>
    <circle cx="50" cy="48" r="42" fill={face} stroke={ink} strokeWidth="3"/>
    <circle cx="50" cy="48" r="36" fill="none" stroke={ink} strokeWidth="1.8" opacity=".5"/>
    <g fill={ink}>
      <path d={emblems[kind]}/>
      <rect x="32" y="69" rx="2.5" width="36" height="5"/>
    </g>
    {kind === "N" && <circle cx="41" cy="39" r="3" fill={face}/>}
  </>;
}

// A single carved line for each piece on the wooden tiles.
const cuts: Record<Kind, string> = {
  K: "M50 29V53M41 37H59M32 47 40 67H60L68 47M36 58H64",
  Q: "M29 40 40 51 50 32 60 51 71 40 63 62H37ZM39 69H61",
  R: "M33 34V46H67V34M50 34V46M40 46V66M60 46V66M34 67H66",
  B: "M55 35 50 28Q22 51 46 60H55Q69 55 62 44L51 50M37 69H63",
  N: "M34 67 54 48 35 53 29 47 43 37 43 29 57 36Q69 43 64 67ZM45 42H46",
  P: "M50 32a10 10 0 1 1 0 20 10 10 0 1 1 0-20M50 52V66M38 67H62",
};

function Woodblock({ kind, white, flipped = false }: PieceProps & { flipped?: boolean }) {
  const ink = white ? "#43251e" : "#ffe1ac";
  return <>
    <g transform={white !== flipped ? undefined : "rotate(180 50 50)"} stroke={ink} strokeWidth="3">
      <path fill={white ? "#bf8551" : "#190f16"} d="M13 91 22 24 50 10 78 24 87 91Z"/>
      <path fill={white ? "#ffdda1" : "#48242a"} d="M13 84 22 24 50 10 78 24 87 84Z"/>
      <path d="M22 79 29 30 50 19 71 30 78 79" strokeWidth="2" opacity=".36" fill="none"/>
    </g>
    <path d={cuts[kind]} fill="none" stroke={ink} strokeWidth="5.6"/>
  </>;
}

function Porcelain({ kind, white }: PieceProps) {
  const id = useId();
  const rim = white ? "#51445c" : "#c2b9d0";
  const ball = `url(#${id}-ball)`;
  const glaze = `url(#${id}-glaze)`;
  const small = kind === "P";
  return <g stroke={rim} strokeWidth="1.8">
    <defs>
      <linearGradient id={id + "-glaze"}>
        <stop stopColor={white ? "#c0bdd2" : "#2f314a"}/>
        <stop offset=".28" stopColor={white ? "#fff" : "#646984"}/>
        <stop offset=".55" stopColor={white ? "#f8f8ff" : "#30334d"}/>
        <stop offset=".9" stopColor={white ? "#afa8c2" : "#101326"}/>
        <stop offset="1" stopColor={white ? "#e0ddeb" : "#39324c"}/>
      </linearGradient>
      <radialGradient id={id + "-ball"} cx=".32" cy=".21" r=".8">
        <stop stopColor={white ? "#fff" : "#9599b6"}/>
        <stop offset=".52" stopColor={white ? "#f5f4ff" : "#414661"}/>
        <stop offset=".95" stopColor={white ? "#a09bb3" : "#121429"}/>
        <stop offset="1" stopColor={white ? "#d7d5ed" : "#353553"}/>
      </radialGradient>
    </defs>
    <ellipse cx="51" cy="87" rx={small ? 25 : 32} ry="6" fill="#251930" stroke="none" opacity=".32"/>
    <g fill={glaze} transform={small ? "translate(10 9) scale(.8 .9)" : undefined}>
      {kind === "N" ?
        <path d="M24 76C25 61 49 59 49 41L30 53Q18 57 16 47Q15 41 37 25L35 11 51 20Q84 16 74 76Z"/> :
        <path d="M23 77Q38 63 36 41H64Q62 63 77 77Z"/>}
      <rect x="19" y="73" width="62" height="15" rx="7.5"/>
    </g>
    {kind === "P" && <circle cx="50" cy="37" r="18" fill={ball}/>}
    {kind === "N" && <>
      <circle cx="38" cy="32" r="3.5" fill={rim} stroke="none"/>
      <path d="M58 29Q73 41 65 60" stroke="white" strokeWidth="3" opacity=".42" fill="none"/>
    </>}
    {kind === "K" && <>
      <path d="M44 35V26H35V15H44V6H56V15H65V26H56V35Z" fill={glaze}/>
      <rect x="24" y="32" width="52" height="22" rx="11" fill={glaze}/>
    </>}
    {kind === "Q" && <>
      <path d="M22 29 39 39 50 17 61 39 78 29 66 53H34Z" fill={glaze}/>
      {[22,50,78].map(x => <circle key={x} cx={x} cy={x === 50 ? 14 : 26} r="7" fill={ball}/>)}
    </>}
    {kind === "R" && <path d="M24 25Q24 20 29 20H37V32H44V20H56V32H63V20H71Q76 20 76 25V42Q76 53 64 53H36Q24 53 24 42Z" fill={glaze}/>}
    {kind === "B" && <>
      <path fill={ball} d="M50 13C12 50 36 56 50 56S88 50 50 13Z"/>
      <circle cx="50" cy="13" r="5.5" fill={ball}/>
      <path d="M66 30 49 43" stroke={rim} strokeWidth="4"/>
    </>}
    {kind !== "N" && <rect x={small ? 33 : 29} y="51" width={small ? 34 : 42} height="7" rx="3.5" fill={white ? "#c69b59" : "#e5bd70"}/>}
  </g>;
}

export const woodblockSet = { name: "Woodblock", detail: "Carved tiles", Art: Woodblock };

function imageSet(name: string, folder: string, staunton = false) {
  function Art({ kind, white }: PieceProps) {
    const code = (white ? "w" : "b") + kind;
    const file = staunton ? "staunton/" + folder + "/" + code + ".png"
      : "lichess/" + folder + "/" + code + ".svg";
    return <image href={"/images/board-demo/" + file} width="100"
      height={staunton ? 128 : 100} y={staunton ? -40 : 0} pointerEvents="none" />;
  }
  return { name, staunton, detail: staunton ? "3D" : "2D", Art };
}

export const builtInSets = [
  engravedSet("Regency", "Crowned spires"),
  engravedSet("Luna", "Rounded forms"),
  { name: "Medallion", detail: "Round tokens", Art: Medallion },
  woodblockSet,
  { name: "Porcelain", detail: "Satin glaze", Art: Porcelain },
  engravedSet("Deco", "Stepped bases"),
  engravedSet("Vienna", "Turned collars"),
  engravedSet("Eclipse", "Crescents"),
  engravedSet("Kyoto", "Pagoda roofs"),
  engravedSet("Bauhaus", "Geometric forms"),
  engravedSet("Imperial", "Royal crests"),
  engravedSet("Art Nouveau", "Flowing curves"),
  engravedSet("Halo", "Floating rings"),
  engravedSet("Porcelain Ink", "Fine outlines"),
];

export const sets = [
  ...builtInSets,
  imageSet("Staunton Wood", "Wood", true),
  imageSet("Staunton Glass", "Glass", true),
  imageSet("Staunton Metal", "Metal", true),
  imageSet("Fantasy", "fantasy"),
  imageSet("Spatial", "spatial"),
  imageSet("Celtic", "celtic"),
];

export type PieceSet = (typeof sets)[number];

export function Piece({ code, set, style, flipped }: { flipped?: boolean;  code: string; set: PieceSet; style?: CSSProperties }) {
  const kind = code.toUpperCase() as Kind;
  const Art = set.Art;
  return <svg data-art={set.name} width="100%" height="100%" style={{ overflow: "visible", ...style }}
    viewBox="0 0 100 100" aria-hidden strokeLinejoin="round" strokeLinecap="round">
    <Art kind={kind} white={code === kind} flipped={flipped}/>
  </svg>;
}
