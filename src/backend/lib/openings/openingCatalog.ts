import { FREE_CHOICES } from "@/types/access";
import openingIndex from "@/backend/lib/opening-data/openings.json";

export interface OpeningTraitScores {
  positional: number;
  tactical: number;
  aggressive: number;
  defensive: number;
  basic: number;
  theory: number;
}

export interface OpeningSummary {
  slug: string;
  name: string;
  ecoRange: string;
  primarySide: "white" | "black";
  firstMoves: string;
  description: string;
  lineCount: number;
  traits: OpeningTraitScores;
}

export interface OpeningLineSummary {
  locked?: boolean;
  id: string;
  eco: string;
  name: string;
  variationName: string;
  variationTag: string;
  subVariationName: string;
  pgn: string;
  plyCount: number;
}

export interface OpeningDetail extends OpeningSummary {
  lines: OpeningLineSummary[];
}

interface RawOpeningEntry {
  eco: string;
  name: string;
  pgn: string;
  plyCount: number;
}

interface CuratedOpeningConfig {
  slug: string;
  familyName: string;
  ecoRange: string;
  primarySide: "white" | "black";
  firstMoves: string;
  description: string;
  traits: OpeningTraitScores;
  extraMatch?: (entry: RawOpeningEntry) => boolean;
  curatedLines?: { eco: string; name: string; pgn: string }[];
}

const CURATED_OPENINGS: CuratedOpeningConfig[] = [
  {
    slug: "sicilian-defense",
    familyName: "Sicilian Defense",
    ecoRange: "B20–B99",
    primarySide: "black",
    firstMoves: "1. e4 c5",
    description:
      "Asymmetrical counterattack fighting for the center and unbalanced winning chances.",
    traits: {
      positional: 68,
      tactical: 92,
      aggressive: 90,
      defensive: 58,
      basic: 45,
      theory: 96,
    },
  },
  {
    slug: "italian-game",
    familyName: "Italian Game",
    ecoRange: "C50–C59",
    primarySide: "white",
    firstMoves: "1. e4 e5 2. Nf3 Nc6 3. Bc4",
    description:
      "Classical development targeting f7 with options for quiet maneuvering or sharp gambits.",
    traits: {
      positional: 78,
      tactical: 80,
      aggressive: 76,
      defensive: 62,
      basic: 92,
      theory: 78,
    },
  },
  {
    slug: "ruy-lopez",
    familyName: "Ruy Lopez",
    ecoRange: "C60–C99",
    primarySide: "white",
    firstMoves: "1. e4 e5 2. Nf3 Nc6 3. Bb5",
    description:
      "The Spanish Torture—long-term pressure on Black's center and deep strategic plans.",
    traits: {
      positional: 94,
      tactical: 74,
      aggressive: 72,
      defensive: 66,
      basic: 64,
      theory: 95,
    },
  },
  {
    slug: "french-defense",
    familyName: "French Defense",
    ecoRange: "C00–C19",
    primarySide: "black",
    firstMoves: "1. e4 e6 2. d4 d5",
    description:
      "Resilient pawn chain counterattacking White's center with ...c5 breaks.",
    traits: {
      positional: 86,
      tactical: 68,
      aggressive: 64,
      defensive: 88,
      basic: 72,
      theory: 82,
    },
  },
  {
    slug: "caro-kann-defense",
    familyName: "Caro-Kann Defense",
    ecoRange: "B10–B19",
    primarySide: "black",
    firstMoves: "1. e4 c6 2. d4 d5",
    description:
      "Rock-solid structure that avoids locking in the light-squared bishop.",
    traits: {
      positional: 90,
      tactical: 58,
      aggressive: 50,
      defensive: 94,
      basic: 82,
      theory: 76,
    },
  },
  {
    slug: "queens-gambit-declined",
    familyName: "Queen's Gambit Declined",
    ecoRange: "D30–D69",
    primarySide: "black",
    firstMoves: "1. d4 d5 2. c4 e6",
    description:
      "Time-tested classical defense maintaining a solid foothold on d5.",
    traits: {
      positional: 92,
      tactical: 60,
      aggressive: 48,
      defensive: 92,
      basic: 76,
      theory: 88,
    },
  },
  {
    slug: "kings-indian-defense",
    familyName: "King's Indian Defense",
    ecoRange: "E60–E99",
    primarySide: "black",
    firstMoves: "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7",
    description:
      "Hypermodern setup conceding the center before launching a fierce kingside storm.",
    traits: {
      positional: 70,
      tactical: 88,
      aggressive: 94,
      defensive: 52,
      basic: 48,
      theory: 90,
    },
  },
  {
    slug: "english-opening",
    familyName: "English Opening",
    ecoRange: "A10–A39",
    primarySide: "white",
    firstMoves: "1. c4",
    description:
      "Flexible flank opening controlling d5 with rich transpositional possibilities.",
    traits: {
      positional: 92,
      tactical: 64,
      aggressive: 58,
      defensive: 74,
      basic: 68,
      theory: 80,
    },
  },
  {
    slug: "nimzo-indian-defense",
    familyName: "Nimzo-Indian Defense",
    ecoRange: "E20–E59",
    primarySide: "black",
    firstMoves: "1. d4 Nf6 2. c4 e6 3. Nc3 Bb4",
    description:
      "Dynamic piece control pinning the c3 knight to fight for e4 and dark squares.",
    traits: {
      positional: 95,
      tactical: 72,
      aggressive: 66,
      defensive: 80,
      basic: 56,
      theory: 88,
    },
  },
  {
    slug: "kings-gambit-accepted",
    familyName: "King's Gambit Accepted",
    ecoRange: "C33–C39",
    primarySide: "white",
    firstMoves: "1. e4 e5 2. f4 exf4",
    description:
      "Romantic gambit sacrificing a pawn for rapid development and an open f-file.",
    traits: {
      positional: 34,
      tactical: 96,
      aggressive: 98,
      defensive: 24,
      basic: 50,
      theory: 78,
    },
  },
  {
    slug: "scotch-game",
    familyName: "Scotch Game",
    ecoRange: "C44–C45",
    primarySide: "white",
    firstMoves: "1. e4 e5 2. Nf3 Nc6 3. d4",
    description:
      "Direct central confrontation opening lines early for active piece play.",
    traits: {
      positional: 72,
      tactical: 84,
      aggressive: 82,
      defensive: 56,
      basic: 84,
      theory: 74,
    },
  },
  {
    slug: "grunfeld-defense",
    familyName: "Grünfeld Defense",
    ecoRange: "D70–D99",
    primarySide: "black",
    firstMoves: "1. d4 Nf6 2. c4 g6 3. Nc3 d5",
    description:
      "Dynamic counterattack inviting a broad White center only to undermine it.",
    traits: {
      positional: 78,
      tactical: 86,
      aggressive: 84,
      defensive: 62,
      basic: 40,
      theory: 94,
    },
  },
  {
    slug: "slav-defense",
    familyName: "Slav Defense",
    ecoRange: "D10–D19",
    primarySide: "black",
    firstMoves: "1. d4 d5 2. c4 c6",
    description:
      "Durable defense reinforcing d5 while keeping the c8 bishop free to develop.",
    traits: {
      positional: 88,
      tactical: 68,
      aggressive: 56,
      defensive: 90,
      basic: 74,
      theory: 84,
    },
  },
  {
    slug: "dutch-defense",
    familyName: "Dutch Defense",
    ecoRange: "A80–A99",
    primarySide: "black",
    firstMoves: "1. d4 f5",
    description:
      "Combative reply contesting e4 from move one with kingside attacking ambitions.",
    traits: {
      positional: 64,
      tactical: 78,
      aggressive: 88,
      defensive: 48,
      basic: 52,
      theory: 72,
    },
  },
  {
    slug: "petrovs-defense",
    familyName: "Petrov's Defense",
    ecoRange: "C42–C43",
    primarySide: "black",
    firstMoves: "1. e4 e5 2. Nf3 Nf6",
    description:
      "Symmetrical counterattack neutralizing White's initiative through active piece play.",
    traits: {
      positional: 86,
      tactical: 64,
      aggressive: 46,
      defensive: 92,
      basic: 70,
      theory: 86,
    },
  },
  {
    slug: "scandinavian-defense",
    familyName: "Scandinavian Defense",
    ecoRange: "B01",
    primarySide: "black",
    firstMoves: "1. e4 d5",
    description:
      "Immediate central challenge forcing White into open positions from move one.",
    traits: {
      positional: 66,
      tactical: 74,
      aggressive: 72,
      defensive: 70,
      basic: 88,
      theory: 62,
    },
  },
  {
    slug: "london-system",
    familyName: "London System",
    ecoRange: "D00–D02 / A45–A48",
    primarySide: "white",
    firstMoves: "1. d4 d5 2. Nf3 Nf6 3. Bf4",
    description:
      "Universal, structurally sound White system anchoring e5 with Nf3, Bf4, e3, and c3.",
    traits: {
      positional: 88,
      tactical: 56,
      aggressive: 58,
      defensive: 86,
      basic: 94,
      theory: 66,
    },
    extraMatch: (entry) =>
      (entry.name.includes("London System") &&
        !entry.name.includes("Countergambit") &&
        !entry.name.includes("Poisoned Pawn") &&
        !entry.name.includes("Pterodactyl")) ||
      entry.name === "London System",
    curatedLines: [
      {
        eco: "D02",
        name: "London System: Classical, c5 & Nc6 Setup",
        pgn: "1. d4 d5 2. Nf3 Nf6 3. Bf4 c5 4. e3 Nc6 5. c3",
      },
      {
        eco: "D02",
        name: "London System: Classical, Bd3 & Bg3 Pyramid",
        pgn: "1. d4 d5 2. Bf4 Nf6 3. e3 e6 4. Nf3 Bd6 5. Bg3",
      },
      {
        eco: "D02",
        name: "London System: Classical, Nbd2 & Bd6 Battle",
        pgn: "1. d4 d5 2. Nf3 Nf6 3. Bf4 e6 4. Nbd2 c5 5. e3 Bd6 6. Bg3",
      },
      {
        eco: "A46",
        name: "London System: Hedgehog & Queenside Fianchetto, h3 Prevention",
        pgn: "1. d4 Nf6 2. Nf3 e6 3. Bf4 b6 4. e3 Bb7 5. Bd3 Be7 6. h3",
      },
      {
        eco: "D02",
        name: "London System: Early ...Qb6 Response, Qc2 Defense",
        pgn: "1. d4 d5 2. Bf4 Nf6 3. e3 c5 4. c3 Nc6 5. Nd2 Qb6 6. Qb3 c4 7. Qc2",
      },
    ],
  },
  {
    slug: "anti-london",
    familyName: "Anti-London",
    ecoRange: "D00–D02 / A45",
    primarySide: "black",
    firstMoves: "1. d4 d5 2. Bf4 c5",
    description:
      "Active Black counter-systems challenging White's f4 bishop early with ...c5, ...Qb6, and ...Nh5.",
    traits: {
      positional: 74,
      tactical: 82,
      aggressive: 84,
      defensive: 66,
      basic: 70,
      theory: 74,
    },
    extraMatch: (entry) =>
      entry.name.includes("Steinitz Countergambit") ||
      entry.name.includes("Morris Countergambit") ||
      entry.name === "London System: Poisoned Pawn Variation" ||
      entry.name === "Queen's Pawn Game: London System, Pterodactyl Variation",
    curatedLines: [
      {
        eco: "D02",
        name: "Anti-London: Early ...Qb6, c5 & Nc6 Queenside Pressure",
        pgn: "1. d4 d5 2. Bf4 c5 3. e3 Nc6 4. Nf3 Nf6 5. c3 Qb6",
      },
      {
        eco: "A45",
        name: "Anti-London: Accelerated ...c5, Center Tension & ...Qb6",
        pgn: "1. d4 Nf6 2. Bf4 c5 3. e3 cxd4 4. exd4 Qb6 5. Nc3",
      },
      {
        eco: "A45",
        name: "Anti-London: Bishop Hunt, Early ...Nh5 Exchange",
        pgn: "1. d4 Nf6 2. Bf4 Nh5 3. Bg3 Nxg3 4. hxg3 d5 5. e3 Bf5",
      },
      {
        eco: "D00",
        name: "Anti-London: Symmetrical ...Bf5, Counter-Developing ...Bd6",
        pgn: "1. d4 d5 2. Bf4 Bf5 3. e3 e6 4. Nf3 Bd6 5. Bg3",
      },
      {
        eco: "A48",
        name: "Anti-London: King's Indian Counter, ...Bg7 & ...c5 Break",
        pgn: "1. d4 Nf6 2. Bf4 g6 3. Nf3 Bg7 4. e3 c5 5. c3 O-O 6. Nbd2 cxd4",
      },
    ],
  },
  {
    slug: "jobava-london",
    familyName: "Jobava London",
    ecoRange: "D01",
    primarySide: "white",
    firstMoves: "1. d4 d5 2. Nc3 Nf6 3. Bf4",
    description:
      "Dynamic d4-Nc3-Bf4 hybrid threatening Nb5 forks against c7 and launching sharp e4 or h4 attacks.",
    traits: {
      positional: 68,
      tactical: 88,
      aggressive: 90,
      defensive: 52,
      basic: 76,
      theory: 74,
    },
    extraMatch: (entry) => entry.name.startsWith("Rapport-Jobava System"),
    curatedLines: [
      {
        eco: "D01",
        name: "Jobava London: Main Line, 4. Nb5 Forcing ...Na6",
        pgn: "1. d4 d5 2. Nc3 Nf6 3. Bf4 e6 4. Nb5 Na6 5. e3 c6 6. Nc3",
      },
      {
        eco: "D01",
        name: "Jobava London: Kingside Storm, h4-h5 Attack vs ...g6",
        pgn: "1. d4 d5 2. Nc3 Nf6 3. Bf4 g6 4. e3 Bg7 5. h4 O-O 6. h5",
      },
      {
        eco: "D01",
        name: "Jobava London: Counter ...c5, Gambit Accept & Nf3",
        pgn: "1. d4 d5 2. Nc3 Nf6 3. Bf4 c5 4. e3 a6 5. Nf3 Nc6 6. dxc5",
      },
      {
        eco: "D01",
        name: "Jobava London: Anti-...Bf5, 4. f3 & Qd2 Kingside Expand",
        pgn: "1. d4 d5 2. Nc3 Bf5 3. Bf4 e6 4. f3 Bd6 5. Qd2",
      },
      {
        eco: "D01",
        name: "Jobava London: Slav Setup, 6. g4 & 7. h4 Crushing ...Bf5",
        pgn: "1. d4 d5 2. Nc3 c6 3. Bf4 Nf6 4. e3 Bf5 5. f3 e6 6. g4 Bg6 7. h4",
      },
    ],
  },
  {
    slug: "queens-gambit-accepted",
    familyName: "Queen's Gambit Accepted",
    ecoRange: "D20–D29",
    primarySide: "black",
    firstMoves: "1. d4 d5 2. c4 dxc4",
    description:
      "Dynamic capture releasing central tension to fight for active piece play and quick ...c5 breaks.",
    traits: {
      positional: 82,
      tactical: 76,
      aggressive: 72,
      defensive: 78,
      basic: 74,
      theory: 84,
    },
  },
  {
    slug: "kings-indian-attack",
    familyName: "King's Indian Attack",
    ecoRange: "A05–A08 / C00",
    primarySide: "white",
    firstMoves: "1. Nf3 d5 2. g3 Nf6 3. Bg2",
    description:
      "Flexible universal White setup featuring Nf3, g3, Bg2, d3, Nbd2, and a powerful e4-e5 kingside attack.",
    traits: {
      positional: 84,
      tactical: 78,
      aggressive: 82,
      defensive: 76,
      basic: 80,
      theory: 74,
    },
    extraMatch: (entry) => entry.name.startsWith("French Defense: King's Indian Attack"),
  },
];

const openingsMap = openingIndex as Record<string, RawOpeningEntry>;

function getLinesForConfig(config: CuratedOpeningConfig): OpeningLineSummary[] {
  const familyName = config.familyName;
  const seenPgns = new Set<string>();
  const rawEntries: RawOpeningEntry[] = [];

  for (const entry of Object.values(openingsMap)) {
    const matchesFamily =
      entry.name === familyName ||
      entry.name.startsWith(`${familyName}:`) ||
      entry.name.startsWith(`${familyName},`) ||
      Boolean(config.extraMatch?.(entry));

    if (!matchesFamily || seenPgns.has(entry.pgn)) {
      continue;
    }

    seenPgns.add(entry.pgn);
    rawEntries.push(entry);
  }

  for (const custom of config.curatedLines ?? []) {
    if (seenPgns.has(custom.pgn)) continue;
    seenPgns.add(custom.pgn);
    const plyCount = custom.pgn
      .replace(/\d+\.(\.\.)?/g, "")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    rawEntries.push({
      eco: custom.eco,
      name: custom.name,
      pgn: custom.pgn,
      plyCount,
    });
  }

  // Group by exact opening name and drop shorter entries whose PGN is a strict
  // prefix of a longer entry with the same name.
  const entriesByName = new Map<string, RawOpeningEntry[]>();
  for (const entry of rawEntries) {
    const group = entriesByName.get(entry.name);
    if (group) {
      group.push(entry);
    } else {
      entriesByName.set(entry.name, [entry]);
    }
  }

  const lines: OpeningLineSummary[] = [];

  for (const group of entriesByName.values()) {
    for (const entry of group) {
      const hasLongerSameNameLine = group.some(
        (other) =>
          other.pgn !== entry.pgn &&
          other.pgn.startsWith(`${entry.pgn} `),
      );

      if (hasLongerSameNameLine) {
        continue;
      }

      const colonIndex = entry.name.indexOf(":");
      const commaPrefix = `${familyName},`;
      const variationName =
        colonIndex >= 0
          ? entry.name.slice(colonIndex + 1).trim()
          : entry.name.startsWith(commaPrefix)
            ? `Main Line, ${entry.name.slice(commaPrefix.length).trim()}`
            : entry.name.includes(",")
              ? `Main Line, ${entry.name.slice(entry.name.indexOf(",") + 1).trim()}`
              : "Main Line";

      const commaIndex = variationName.indexOf(",");
      const variationTag =
        commaIndex >= 0
          ? variationName.slice(0, commaIndex).trim()
          : variationName;
      const subVariationName =
        commaIndex >= 0
          ? variationName.slice(commaIndex + 1).trim() || "Main Line"
          : variationName === "Main Line"
            ? "Main Line"
            : `${variationTag} (Main)`;

      lines.push({
        id: `${entry.eco}-${lines.length}-${entry.plyCount}`,
        eco: entry.eco,
        name: entry.name,
        variationName,
        variationTag,
        subVariationName,
        pgn: entry.pgn,
        plyCount: entry.plyCount,
      });
    }
  }

  lines.sort((a, b) => {
    if (a.plyCount !== b.plyCount) {
      return a.plyCount - b.plyCount;
    }

    return a.name.localeCompare(b.name);
  });

  return lines;
}

export const starterOpenings = CURATED_OPENINGS.slice(0, FREE_CHOICES);

export function getOpeningsCatalog(): OpeningSummary[] {
  return CURATED_OPENINGS.map((config) => {
    const lines = getLinesForConfig(config);

    return {
      slug: config.slug,
      name: config.familyName,
      ecoRange: config.ecoRange,
      primarySide: config.primarySide,
      firstMoves: config.firstMoves,
      description: config.description,
      lineCount: lines.length,
      traits: config.traits,
    };
  });
}

export function getOpeningBySlug(slug: string): OpeningDetail | null {
  const config = CURATED_OPENINGS.find((item) => item.slug === slug);

  if (!config) {
    return null;
  }

  const lines = getLinesForConfig(config);

  return {
    slug: config.slug,
    name: config.familyName,
    ecoRange: config.ecoRange,
    primarySide: config.primarySide,
    firstMoves: config.firstMoves,
    description: config.description,
    lineCount: lines.length,
    traits: config.traits,
    lines,
  };
}
