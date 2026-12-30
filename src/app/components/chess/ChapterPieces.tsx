import { useId, type CSSProperties } from "react";
import type { PieceRenderObject } from "react-chessboard";
import { chapterThemes, type ChapterTheme } from "@/app/themes";
import type { PieceTheme } from "@/app/useTheme";
import { Piece, sets, woodblockSet } from "./PieceArt";

const kinds = ["P", "N", "B", "R", "Q", "K"] as const;
type Kind = (typeof kinds)[number];
type Chapter = ChapterTheme["chapter"];
// Each piece has one continuous silhouette. Seams pick out the cut of a
// bishop or the turn of a knight's neck, even on a small board.
type Shape = {
  body: string;
  seam?: string;
  accent?: string;
  eye?: readonly [number, number];
};

const courts = {
  // Hearthwood — rounded, turned profiles and a soft rolled foot.
  I: {
    P: {
      body: "M42 50A13 13 0 1 1 58 50Q63 52 61 56H57Q57 69 68 76Q73 79 73 86H27Q27 79 32 76Q43 69 43 56H39Q37 52 42 50Z",
      seam: "M41 56H59",
    },
    N: {
      body: "M21 87Q21 80 27 76C29 62 49 55 49 41L36 47 27 56Q21 58 17 49L31 29 35 18 44 22 51 13 53 23C76 29 76 54 73 76Q79 80 79 87Z",
      seam: "M28 76H72M53 31Q67 43 64 61",
      eye: [36, 34],
    },
    B: {
      body: "M46 21A5 5 0 1 1 54 21Q79 43 59 52C56 61 62 69 72 76Q79 80 79 87H21Q21 80 28 76C38 69 44 61 41 52Q21 43 46 21Z",
      seam: "M63 30 49 42M38 52H62M30 76H70",
    },
    R: {
      body: "M24 21H35V31H44V21H56V31H65V21H76V40L67 47Q64 65 72 76Q79 80 79 87H21Q21 80 28 76Q36 65 33 47L24 40Z",
      seam: "M33 47H67M28 76H72",
    },
    Q: {
      body: "M19 25Q33 38 42 35L50 15 58 35Q67 38 81 25L65 50C59 60 65 69 73 76Q80 80 80 87H20Q20 80 27 76C35 69 41 60 35 50Z",
      seam: "M35 50Q50 46 65 50M28 76H72",
      accent: "M15 23a4 4 0 1 0 8 0 4 4 0 1 0 -8 0M46 14a4 4 0 1 0 8 0 4 4 0 1 0 -8 0M77 23a4 4 0 1 0 8 0 4 4 0 1 0 -8 0",
    },
    K: {
      body: "M46 31V21H37V13H46V5H54V13H63V21H54V31C74 19 89 35 65 51C62 61 65 69 74 76Q81 80 81 87H19Q19 80 26 76C35 69 38 61 35 51C11 35 26 19 46 31Z",
      seam: "M35 51Q50 46 65 51M27 76H73M50 33V40",
    },
  },
  // Dragonstone — swept horns and pointed profiles.
  II: {
    P: {
      body: "M50 24C62 33 70 43 57 53Q55 66 70 78L74 86H26L30 78Q45 66 43 53C30 43 38 33 50 24Z",
    },
    N: {
      body: "M19 87 25 77Q28 65 47 48L49 40 34 46 23 56 15 50 21 41 33 30 34 19 44 24 64 12 58 25 76 22 69 33 81 43 74 45 77 58 71 56Q68 67 75 77L81 87Z",
      seam: "M26 77H74M55 35Q64 46 57 56",
      eye: [36, 34],
    },
    B: {
      body: "M54 12C50 26 82 34 60 50Q55 62 72 77L78 87H22L28 77Q45 62 40 50C21 38 47 25 54 12Z",
      seam: "M63 29 49 41",
    },
    R: {
      body: "M21 19 35 24 36 33H44V22H56V33H64L65 24 79 19 75 42 65 48 63 63 74 77 80 87H20L26 77 37 63 35 48 25 42Z",
      seam: "M27 77H73",
    },
    Q: {
      body: "M16 19Q29 33 39 34L35 19 45 27 50 10 55 27 65 19 61 34Q71 33 84 19Q79 39 64 50Q57 62 74 77L81 87H19L26 77Q43 62 36 50Q21 39 16 19Z",
      seam: "M26 77H74",
    },
    K: {
      body: "M46 6H54V15L64 13V23L54 21V34Q69 33 78 24Q79 43 64 51Q59 64 75 77L82 87H18L25 77Q41 64 36 51Q21 43 22 24Q31 33 46 34V21L36 23V13L46 15Z",
      seam: "M25 77H75",
    },
  },
  // Clockwork Foundry — chamfered corners and stepped bases.
  III: {
    P: {
      body: "M44 27H56L63 34V45L57 51V66L72 78V86H28V78L43 66V51L37 45V34Z",
      seam: "M41 52H59",
    },
    N: {
      body: "M21 87V78L30 72V66L48 48V41L35 46 27 55H20L16 46 34 27V14L46 21H58L74 37V74L79 78V87Z",
      seam: "M30 74H74M52 28 65 41V60",
      eye: [37, 34],
    },
    B: {
      body: "M47 13H53L68 32V42L59 51V64L70 75 77 79V87H23V79L30 75 41 64V51L32 42V32Z",
      seam: "M64 28 49 41M30 75H70",
    },
    R: {
      body: "M23 21H35V32H44V21H56V32H65V21H77V41L65 49V70L79 79V87H21V79L35 70V49L23 41Z",
      seam: "M35 49H65M24 78H76",
    },
    Q: {
      body: "M18 18H26V26L40 36 46 25V11H54V25L60 36 74 26V18H82V31L63 51V64L73 75 80 79V87H20V79L27 75 37 64V51L18 31Z",
      seam: "M37 51H63M27 75H73",
    },
    K: {
      body: "M45 6H55V15H65V24H55V32L67 28 76 34V42L64 53V65L73 75 81 79V87H19V79L27 75 36 65V53L24 42V34L33 28 45 32V24H35V15H45Z",
      seam: "M36 53H64M27 75H73",
    },
  },
  // Astral Glass — long planes, a prism edge and a pointed base.
  IV: {
    P: {
      body: "M50 25 64 37 61 48 56 53 59 67 74 82 70 86H30L26 82 41 67 44 53 39 48 36 37Z",
      seam: "M39 48 50 53 61 48",
      accent: "M50 26 37 38 50 49 45 38Z",
    },
    N: {
      body: "M18 82 47 48 49 40 33 46 23 55 14 46 36 25 41 13 48 21 62 16 58 26 76 41 68 65 82 82 77 87H23Z",
      seam: "M52 30 63 45 50 65M30 78 50 82 70 78",
      accent: "M75 41 68 64 63 45 58 28Z",
      eye: [37, 33],
    },
    B: {
      body: "M50 11 70 36 59 52 61 65 79 82 74 87H26L21 82 39 65 41 52 30 36Z",
      seam: "M63 27 48 40M41 52H59",
      accent: "M50 13 31 36 42 50 40 36Z",
    },
    R: {
      body: "M22 25 29 18 36 25V33H44V21H56V33H64V25L71 18 78 25 74 43 64 51 66 67 81 82 76 87H24L19 82 34 67 36 51 26 43Z",
      seam: "M27 43 50 50 73 43M29 77 50 81 71 77",
      accent: "M23 26 29 20 32 42 27 41Z",
    },
    Q: {
      body: "M17 23 22 16 39 34 50 9 61 34 78 16 83 23 63 51 61 65 82 82 77 87H23L18 82 39 65 37 51Z",
      seam: "M37 51 50 55 63 51M29 77 50 81 71 77",
      accent: "M50 12 42 35 50 48 58 35Z",
    },
    K: {
      body: "M50 4 56 10 54 16 60 14 67 19 60 24 54 22 55 33 66 27 78 39 63 53 62 65 83 82 78 87H22L17 82 38 65 37 53 22 39 34 27 45 33 46 22 40 24 33 19 40 14 46 16 44 10Z",
      seam: "M37 53H63M28 77 50 81 72 77",
      accent: "M25 39 34 30 43 50 38 51Z",
    },
  },
  // Eternal Crown — tall, flowing lines with gilded tips.
  V: {
    P: {
      body: "M43 50A13 13 0 1 1 57 50C55 61 60 71 71 79L74 86H26L29 79C40 71 45 61 43 50Z",
      accent: "M38 49Q50 53 62 49L60 55Q50 58 40 55Z",
    },
    N: {
      body: "M18 87 23 78C28 68 43 60 47 43L37 46 26 57Q20 57 15 48L33 25 31 13 43 20 55 14 54 24C76 32 66 65 77 78L82 87Z",
      seam: "M24 78H76",
      accent: "M46 64Q50 48 61 43Q73 38 80 30Q79 44 68 49L75 48Q67 60 46 64Z",
      eye: [36, 33],
    },
    B: {
      body: "M50 17C48 22 14 37 41 52C42 61 34 73 24 79L21 87H79L76 79C66 73 58 61 59 52C86 37 52 22 50 17Z",
      seam: "M65 29 49 42M25 78H75",
      accent: "M50 10 56 17 50 23 44 17Z",
    },
    R: {
      body: "M23 20 36 23V33H44V21H56V33H64V23L77 20 74 41 64 48Q62 66 77 79L80 87H20L23 79Q38 66 36 48L26 41Z",
      seam: "M23 79H77",
      accent: "M30 43Q50 47 70 43L65 50Q50 52 35 50Z",
    },
    Q: {
      body: "M17 24Q24 34 35 36L32 18 43 32 50 11 57 32 68 18 65 36Q76 34 83 24L63 52Q61 67 78 79L81 87H19L22 79Q39 67 37 52Z",
      seam: "M36 51Q50 46 64 51M23 79H77",
      accent: "M14 23a3 3 0 1 0 6 0 3 3 0 1 0 -6 0M29 17a3 3 0 1 0 6 0 3 3 0 1 0 -6 0M46 11a4 4 0 1 0 8 0 4 4 0 1 0 -8 0M65 17a3 3 0 1 0 6 0 3 3 0 1 0 -6 0M80 23a3 3 0 1 0 6 0 3 3 0 1 0 -6 0",
    },
    K: {
      body: "M44 5H56L54 15 64 13V23L54 21 55 32Q68 32 73 26Q85 38 64 53Q63 67 79 79L82 87H18L21 79Q37 67 36 53Q15 38 27 26Q32 32 45 32L46 21 36 23V13L46 15Z",
      seam: "M21 79H79",
      accent: "M32 48Q50 44 68 48L64 54Q50 51 36 54Z",
    },
  },
} as const satisfies Record<Chapter, Record<Kind, Shape>>;

export function ChapterPiece({ theme, white, kind, style }: {
  theme: ChapterTheme;
  white: boolean;
  kind: Kind;
  style?: CSSProperties;
}) {
  const id = useId();
  const { chapter, ebony } = theme;
  const trim = chapter === "IV" || chapter === "V" ? theme.trim : undefined;
  const { body, seam, accent, eye }: Shape = courts[chapter][kind];
  const [highlight, shade] = white ? theme.ivory : ebony;
  const ink = ebony[1];
  const detail = white ? ink : trim ?? "#acb4be";
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" style={style} aria-hidden
      data-court={chapter} data-man={(white ? "w" : "b") + kind} strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".22" y2="1.22">
          <stop stopColor={highlight} offset="0" />
          <stop stopColor={white ? highlight : shade} offset=".62" />
          <stop stopColor={shade} offset="1" />
        </linearGradient>
      </defs>
      <path d={body} stroke={ink} strokeWidth="3.1" fill={`url(#${id})`} />
      {seam && <path d={seam} stroke={detail} strokeWidth="3" fill="none" />}
      {accent && <path d={accent} fill={trim ?? `url(#${id})`} stroke={ink} strokeWidth="2" />}
      {eye && <circle cx={eye[0]} cy={eye[1]} r="2.7" fill={detail} />}
    </svg>
  );
}

function createArmy(theme: PieceTheme, flipped = false): PieceRenderObject {
  const pieces: PieceRenderObject = {};
  for (const side of ["w", "b"]) {
    for (const kind of kinds) {
      const code = side === "w" ? kind : kind.toLowerCase();
      pieces[side + kind] = props => "chapter" in theme
        ? <ChapterPiece theme={theme} white={side === "w"} kind={kind} style={props?.svgStyle} />
        : <Piece flipped={flipped} set={theme} code={code} style={props?.svgStyle} />;
    }
  }
  return pieces;
}

export const chapterPieces = Object.fromEntries(
  chapterThemes.map(theme => [theme.chapter, createArmy(theme)]),
) as Record<Chapter, PieceRenderObject>;

const standardPieces = Object.fromEntries(sets.map(set => [set.name, createArmy(set)]));

const flippedWoodblock = createArmy(woodblockSet, true);

export function piecesFor(theme: PieceTheme, orientation: "white" | "black" = "white") {
  if (orientation === "black" && theme.name === woodblockSet.name) return flippedWoodblock;
  return "chapter" in theme ? chapterPieces[theme.chapter] : standardPieces[theme.name];
}
