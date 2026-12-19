export type RecommendationTag =
  | "Counterintuitive"
  | "Tricky"
  | "Aggressive"
  | "Solid"
  | "Surprise Weapon";

export type DifficultyLevel = "Beginner" | "Intermediate" | "Advanced";

export interface BestAgainstRecommendation {
  id: string;
  targetSlug: string;
  opponentOpening: string;
  recommendedName: string;
  recommendedSlug?: string;
  pgn: string;
  tags: RecommendationTag[];
  difficulty: DifficultyLevel;
  playingStyle: string;
  effectiveness: number;
  summary: string;
  whyUnexpected: string;
}

export const ALL_RECOMMENDATION_TAGS: RecommendationTag[] = [
  "Counterintuitive",
  "Tricky",
  "Aggressive",
  "Solid",
  "Surprise Weapon",
];

export const BEST_AGAINST_RECOMMENDATIONS: BestAgainstRecommendation[] = [
  // Against Sicilian Defense
  {
    id: "vs-sicilian-alapin",
    targetSlug: "sicilian-defense",
    opponentOpening: "Sicilian Defense (1...c5)",
    recommendedName: "Alapin Variation (2. c3)",
    pgn: "1. e4 c5 2. c3 d5 3. exd5 Qxd5 4. d4",
    tags: ["Solid", "Counterintuitive"],
    difficulty: "Beginner",
    playingStyle: "Central Control & Structure",
    effectiveness: 84,
    summary:
      "Bypasses 50+ moves of Najdorf/Dragon theory and builds an ideal d4-e4 pawn center.",
    whyUnexpected:
      "Instead of developing a piece immediately, 2. c3 prepares d4 and takes Sicilian players completely out of their mainline preparation.",
  },
  {
    id: "vs-sicilian-smith-morra",
    targetSlug: "sicilian-defense",
    opponentOpening: "Sicilian Defense (1...c5)",
    recommendedName: "Smith-Morra Gambit",
    pgn: "1. e4 c5 2. d4 cxd4 3. c3 dxc3 4. Nxc3",
    tags: ["Aggressive", "Tricky", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Open-File Tactical Attack",
    effectiveness: 81,
    summary:
      "Sacrifices a pawn on move 3 for a massive lead in development and open c/d-files.",
    whyUnexpected:
      "Sicilian players expect to grind the queenside; instead they face immediate attacks down the c- and d-files and f7.",
  },
  {
    id: "vs-sicilian-rossolimo",
    targetSlug: "sicilian-defense",
    opponentOpening: "Sicilian Defense (2...Nc6)",
    recommendedName: "Rossolimo Attack (3. Bb5)",
    pgn: "1. e4 c5 2. Nf3 Nc6 3. Bb5 g6 4. O-O Bg7",
    tags: ["Solid", "Counterintuitive"],
    difficulty: "Intermediate",
    playingStyle: "Positional Squeeze",
    effectiveness: 86,
    summary:
      "Gives up the bishop pair on c6 to inflict doubled pawns and long-term structural pressure.",
    whyUnexpected:
      "Trading a bishop for a knight early looks counterintuitive, yet it paralyzes Black's normal Sicilian counterplay.",
  },

  // Against Italian Game
  {
    id: "vs-italian-two-knights-traxler",
    targetSlug: "italian-game",
    opponentOpening: "Italian Game (4. Ng5)",
    recommendedName: "Traxler Counterattack (4...Bc5)",
    pgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 Bc5",
    tags: ["Counterintuitive", "Tricky", "Aggressive", "Surprise Weapon"],
    difficulty: "Advanced",
    playingStyle: "Wild King Hunt",
    effectiveness: 79,
    summary:
      "Ignores the threat on f7 and launches an immediate sacrificial strike against f2.",
    whyUnexpected:
      "Leaving f7 undefended after 4. Ng5 looks like a blunder, but 5. Nxf7 Bxf2+ walks White's king into a lethal mating net.",
  },
  {
    id: "vs-italian-blackburne",
    targetSlug: "italian-game",
    opponentOpening: "Italian Game (3. Bc4)",
    recommendedName: "Blackburne-Kostić Gambit (3...Nd4)",
    pgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4",
    tags: ["Tricky", "Surprise Weapon"],
    difficulty: "Beginner",
    playingStyle: "Tactical Trap",
    effectiveness: 74,
    summary:
      "Baits 4. Nxe5? with an immediate counterattack via 4...Qg5! targeting g2 and e5.",
    whyUnexpected:
      "Moving the same knight twice in the opening breaks classical principles, luring greedy players straight into a classic trap.",
  },
  {
    id: "vs-italian-petrov",
    targetSlug: "italian-game",
    opponentOpening: "Italian Game Setup (1. e4 e5 2. Nf3)",
    recommendedName: "Petrov's Defense (2...Nf6)",
    recommendedSlug: "petrovs-defense",
    pgn: "1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 4. Nf3 Nxe4",
    tags: ["Solid"],
    difficulty: "Intermediate",
    playingStyle: "Symmetrical Neutralization",
    effectiveness: 85,
    summary:
      "Sidesteps the Italian Game altogether by counterattacking e4 immediately.",
    whyUnexpected:
      "Denies Italian and Ruy Lopez specialists their favorite structures on move two.",
  },

  // Against Ruy Lopez
  {
    id: "vs-ruy-schliemann",
    targetSlug: "ruy-lopez",
    opponentOpening: "Ruy Lopez (3. Bb5)",
    recommendedName: "Schliemann-Jaenisch Gambit (3...f5)",
    pgn: "1. e4 e5 2. Nf3 Nc6 3. Bb5 f5",
    tags: ["Counterintuitive", "Aggressive", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Immediate Counter-Strike",
    effectiveness: 80,
    summary:
      "Breaks the quiet Spanish rhythm immediately by attacking White's center with the f-pawn.",
    whyUnexpected:
      "Pushing the f-pawn before castling looks reckless, but it creates sharp imbalances where Ruy Lopez positional players feel uncomfortable.",
  },
  {
    id: "vs-ruy-berlin",
    targetSlug: "ruy-lopez",
    opponentOpening: "Ruy Lopez (3. Bb5)",
    recommendedName: "Berlin Defense (3...Nf6)",
    pgn: "1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Nxe4",
    tags: ["Solid"],
    difficulty: "Advanced",
    playingStyle: "Endgame Fortress",
    effectiveness: 88,
    summary:
      "Neutralizes White's Spanish attacking chances and steers toward a notoriously resilient structure.",
    whyUnexpected:
      "Offers to trade queens early even with damaged queenside pawns, proving king safety outweighs structure.",
  },

  // Against French Defense
  {
    id: "vs-french-wing-gambit",
    targetSlug: "french-defense",
    opponentOpening: "French Defense (1...e6)",
    recommendedName: "Exchange & c4 / Monte Carlo Attack",
    pgn: "1. e4 e6 2. d4 d5 3. exd5 exd5 4. c4",
    tags: ["Aggressive", "Surprise Weapon"],
    difficulty: "Beginner",
    playingStyle: "Isolated Queen's Pawn Attack",
    effectiveness: 79,
    summary:
      "Avoids blocked French pawn chains and turns the Exchange Variation into an active open battle.",
    whyUnexpected:
      "Exchange French players usually play passively; immediate 4. c4 creates dynamic piece play.",
  },
  {
    id: "vs-french-king-indian-attack",
    targetSlug: "french-defense",
    opponentOpening: "French Defense (1...e6)",
    recommendedName: "King's Indian Attack (2. d3)",
    recommendedSlug: "kings-indian-attack",
    pgn: "1. e4 e6 2. d3 d5 3. Nd2 Nf6 4. Ngf3",
    tags: ["Counterintuitive", "Solid", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Kingside Attacking Setup",
    effectiveness: 83,
    summary:
      "Plays a reversed King's Indian with an extra tempo, launching e5 and a kingside pawn storm.",
    whyUnexpected:
      "Giving up the d4-d5 confrontation with 2. d3 catches French specialists off guard and keeps all pieces on the board.",
  },

  // Against Caro-Kann Defense
  {
    id: "vs-caro-fantasy",
    targetSlug: "caro-kann-defense",
    opponentOpening: "Caro-Kann Defense (1...c6)",
    recommendedName: "Fantasy Variation (3. f3)",
    pgn: "1. e4 c6 2. d4 d5 3. f3",
    tags: ["Counterintuitive", "Aggressive", "Tricky", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Full Center Ambition",
    effectiveness: 82,
    summary:
      "Reinforces e4 with f3 to build a crushing pawn center and open the f-file after castling.",
    whyUnexpected:
      "Opening the a7-g1 diagonal with 3. f3 breaks beginner rules, yet sets sharp tactical problems for Caro-Kann players.",
  },
  {
    id: "vs-caro-two-knights",
    targetSlug: "caro-kann-defense",
    opponentOpening: "Caro-Kann Defense (1...c6)",
    recommendedName: "Two Knights Attack (2. Nc3 d5 3. Nf3)",
    pgn: "1. e4 c6 2. Nc3 d5 3. Nf3 Bg4 4. h3",
    tags: ["Solid", "Tricky"],
    difficulty: "Beginner",
    playingStyle: "Piece Activity & Bishop Hunt",
    effectiveness: 84,
    summary:
      "Develops quickly without committing d4 early, challenging Black's light-squared bishop.",
    whyUnexpected:
      "Delays d4 so Black's typical Caro-Kann pawn breaks lose their targets.",
  },

  // Against Queen's Gambit Declined
  {
    id: "vs-qgd-catalan",
    targetSlug: "queens-gambit-declined",
    opponentOpening: "Queen's Gambit Declined (2...e6)",
    recommendedName: "Catalan Opening (3. g3)",
    pgn: "1. d4 d5 2. c4 e6 3. Nf3 Nf6 4. g3",
    tags: ["Solid", "Counterintuitive"],
    difficulty: "Advanced",
    playingStyle: "Long-Diagonal Pressure",
    effectiveness: 89,
    summary:
      "Fianchettoes the light-squared bishop to pressure Black's entire queenside across the h1-a8 diagonal.",
    whyUnexpected:
      "Sacs the c4 pawn cheerfully because recovering it leaves Black's queenside chronically loose.",
  },
  {
    id: "vs-qgd-albin",
    targetSlug: "queens-gambit-declined",
    opponentOpening: "Queen's Gambit (1. d4 d5 2. c4)",
    recommendedName: "Queen's Gambit Accepted (2...dxc4)",
    recommendedSlug: "queens-gambit-accepted",
    pgn: "1. d4 d5 2. c4 dxc4 3. Nf3 Nf6 4. e3 e6",
    tags: ["Solid", "Counterintuitive"],
    difficulty: "Beginner",
    playingStyle: "Open Piece Counterplay",
    effectiveness: 85,
    summary:
      "Immediately releases central tension, sidestepping cramped QGD structures for rapid ...c5 breaks.",
    whyUnexpected:
      "Many 1. d4 players expect a slow positional bind; QGA forces them to spend time recovering c4.",
  },
  {
    id: "vs-qgd-albin-counter",
    targetSlug: "queens-gambit-declined",
    opponentOpening: "Queen's Gambit (1. d4 d5 2. c4)",
    recommendedName: "Albin Countergambit (2...e5)",
    pgn: "1. d4 d5 2. c4 e5 3. dxe5 d4",
    tags: ["Aggressive", "Tricky", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Central Wedge & Lasker Trap",
    effectiveness: 77,
    summary:
      "Drives a cramping pawn to d4 and sets up the famous Lasker underpromotion trap.",
    whyUnexpected:
      "Instead of defending d5 passively, Black counter-sacrifices in the center on move 2.",
  },

  // Against King's Indian Defense
  {
    id: "vs-kid-samisch",
    targetSlug: "kings-indian-defense",
    opponentOpening: "King's Indian Defense (3...Bg7)",
    recommendedName: "Sämisch Variation (5. f3)",
    pgn: "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. f3",
    tags: ["Solid", "Aggressive"],
    difficulty: "Intermediate",
    playingStyle: "Opposite-Side Castling Attack",
    effectiveness: 85,
    summary:
      "Cements e4, prevents ...Ng4, and prepares Be3-Qd2-O-O-O followed by h4-g4.",
    whyUnexpected:
      "Turns the King's Indian player's dream of kingside attack back against them on the kingside itself.",
  },
  {
    id: "vs-kid-averbakh",
    targetSlug: "kings-indian-defense",
    opponentOpening: "King's Indian Defense (3...Bg7)",
    recommendedName: "Averbakh System (5. Be2 O-O 6. Bg5)",
    pgn: "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Be2 O-O 6. Bg5",
    tags: ["Counterintuitive", "Solid"],
    difficulty: "Intermediate",
    playingStyle: "Preventing ...e5 Break",
    effectiveness: 83,
    summary:
      "Pins the f6 knight early to disrupt Black's standard ...e5 break.",
    whyUnexpected:
      "Developing both bishops before Nf3 slows down Black's typical KID kingside counterplay.",
  },

  // Against English Opening
  {
    id: "vs-english-reversed-sicilian",
    targetSlug: "english-opening",
    opponentOpening: "English Opening (1. c4)",
    recommendedName: "Reversed Sicilian (1...e5)",
    pgn: "1. c4 e5 2. Nc3 Nf6 3. Nf3 Nc6",
    tags: ["Aggressive", "Solid"],
    difficulty: "Beginner",
    playingStyle: "Central Space Grab",
    effectiveness: 84,
    summary:
      "Claims e5 immediately, forcing White into a Reversed Sicilian structure.",
    whyUnexpected:
      "Plays aggressively into the dark squares that 1. c4 vacates.",
  },
  {
    id: "vs-english-kiddie",
    targetSlug: "english-opening",
    opponentOpening: "English Opening (1. c4)",
    recommendedName: "Anglo-Dutch (1...f5)",
    recommendedSlug: "dutch-defense",
    pgn: "1. c4 f5 2. Nc3 Nf6 3. g3 g6",
    tags: ["Counterintuitive", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Asymmetrical Kingside Attack",
    effectiveness: 76,
    summary:
      "Locks down e4 immediately with ...f5 and aims for a Leningrad kingside setup.",
    whyUnexpected:
      "1...f5 skips e5/c5 entirely, steering English players out of familiar symmetrical territory.",
  },

  // Against Nimzo-Indian Defense
  {
    id: "vs-nimzo-samisch",
    targetSlug: "nimzo-indian-defense",
    opponentOpening: "Nimzo-Indian Defense (3...Bb4)",
    recommendedName: "Sämisch Variation (4. a3)",
    pgn: "1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. a3 Bxc3+ 5. bxc3",
    tags: ["Counterintuitive", "Aggressive"],
    difficulty: "Intermediate",
    playingStyle: "Bishop Pair & f3-e4 Steamroller",
    effectiveness: 82,
    summary:
      "Forces Black to double White's c-pawns immediately in exchange for the bishop pair and a huge center.",
    whyUnexpected:
      "Inviting doubled c-pawns looks anti-positional, yet White builds an unstoppable e4-f3 center.",
  },

  // Against King's Gambit Accepted
  {
    id: "vs-kg-falkbeer",
    targetSlug: "kings-gambit-accepted",
    opponentOpening: "King's Gambit (1. e4 e5 2. f4)",
    recommendedName: "Falkbeer Countergambit (2...d5)",
    pgn: "1. e4 e5 2. f4 d5 3. exd5 e4",
    tags: ["Counterintuitive", "Aggressive", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Counter-Attacking White's King",
    effectiveness: 83,
    summary:
      "Declines the gambit pawn to punish White's weakened kingside immediately.",
    whyUnexpected:
      "Gambit players want you to take on f4; 2...d5 reverses the roles and makes White defend.",
  },

  // Against Scotch Game
  {
    id: "vs-scotch-mieses",
    targetSlug: "scotch-game",
    opponentOpening: "Scotch Game (3. d4 exd4 4. Nxd4)",
    recommendedName: "Classical Bc5 & Qf6 Pressure",
    pgn: "1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Bc5 5. Be3 Qf6",
    tags: ["Tricky", "Aggressive"],
    difficulty: "Intermediate",
    playingStyle: "Immediate Pressure on d4",
    effectiveness: 81,
    summary:
      "Targets the d4 knight twice immediately, forcing White into sharp tactical defenses.",
    whyUnexpected:
      "Bringing the queen out on move 5 breaks typical rules yet puts real pressure on d4.",
  },

  // Against Grünfeld Defense
  {
    id: "vs-grunfeld-russian",
    targetSlug: "grunfeld-defense",
    opponentOpening: "Grünfeld Defense (3...d5)",
    recommendedName: "Russian System (4. Nf3 Bg7 5. Qb3)",
    pgn: "1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. Nf3 Bg7 5. Qb3",
    tags: ["Solid", "Tricky"],
    difficulty: "Intermediate",
    playingStyle: "Center Preservation",
    effectiveness: 84,
    summary:
      "Pressures d5 immediately before Black can comfortably undermine White's center.",
    whyUnexpected:
      "5. Qb3 breaks early queen rules to force dxc4 and keep White's central structure intact.",
  },

  // Against Slav Defense
  {
    id: "vs-slav-exchange-g3",
    targetSlug: "slav-defense",
    opponentOpening: "Slav Defense (2...c6)",
    recommendedName: "Geller Gambit / Slow Slav (4. e3 & Bd3)",
    pgn: "1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. e3 Bf5 5. Nc3 e6 6. Nh4",
    tags: ["Solid", "Tricky"],
    difficulty: "Intermediate",
    playingStyle: "Bishop Pair Hunt",
    effectiveness: 83,
    summary:
      "Hunts down Black's prized light-squared bishop with Nh4 to gain the bishop pair.",
    whyUnexpected:
      "Moving a developed knight to the rim (Nh4) scores cleanly by removing Black's best piece.",
  },

  // Against Dutch Defense
  {
    id: "vs-dutch-staunton",
    targetSlug: "dutch-defense",
    opponentOpening: "Dutch Defense (1...f5)",
    recommendedName: "Staunton Gambit (2. e4)",
    pgn: "1. d4 f5 2. e4 fxe4 3. Nc3 Nf6 4. Bg5",
    tags: ["Aggressive", "Tricky", "Surprise Weapon"],
    difficulty: "Beginner",
    playingStyle: "Gambit Against e8-h5 Diagonal",
    effectiveness: 80,
    summary:
      "Immediately challenges the weakened e8-h5 diagonal before Black can stabilize the kingside.",
    whyUnexpected:
      "1. d4 players rarely play 2. e4!; Dutch players frequently stumble into early mating threats.",
  },

  // Against Petrov's Defense
  {
    id: "vs-petrov-stafford",
    targetSlug: "petrovs-defense",
    opponentOpening: "Petrov's Defense (2...Nf6)",
    recommendedName: "Cochrane Gambit (4. Nxf7)",
    pgn: "1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 4. Nxf7 Kxf7",
    tags: ["Counterintuitive", "Aggressive", "Surprise Weapon"],
    difficulty: "Advanced",
    playingStyle: "King-Hunt Sacrifice",
    effectiveness: 76,
    summary:
      "Sacs a knight on move 4 to strip Black's king of castling rights and flood the center with pawns.",
    whyUnexpected:
      "Turns the notoriously drawish Petrov into a wild tactical slugfest.",
  },

  // Against Scandinavian Defense
  {
    id: "vs-scandinavian-tennison",
    targetSlug: "scandinavian-defense",
    opponentOpening: "Scandinavian Defense (1...d5)",
    recommendedName: "Rapid Development & d4-Nc3-Bc4",
    pgn: "1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3",
    tags: ["Solid", "Aggressive"],
    difficulty: "Beginner",
    playingStyle: "Tempo Lead Attack",
    effectiveness: 86,
    summary:
      "Gains repeated tempos against Black's early queen sortie to seize a massive development lead.",
    whyUnexpected:
      "Simple classical development creates deadly tactical pins along the a4-e8 and e-file diagonals.",
  },

  // Against London System
  {
    id: "vs-london-steinitz-c5",
    targetSlug: "london-system",
    opponentOpening: "London System (2. Bf4 / 3. Bf4)",
    recommendedName: "Steinitz Countergambit (2...c5)",
    recommendedSlug: "anti-london",
    pgn: "1. d4 d5 2. Bf4 c5 3. e3 Nc6 4. Nf3 Nf6",
    tags: ["Counterintuitive", "Aggressive", "Surprise Weapon"],
    difficulty: "Beginner",
    playingStyle: "Immediate Queenside Counterstrike",
    effectiveness: 86,
    summary:
      "Hits White's d4 anchor immediately before White can solidify the c3-e3 London pyramid.",
    whyUnexpected:
      "London players crave a quiet autopilot setup; ...c5 and ...Qb6 force them into concrete calculations on move 2.",
  },
  {
    id: "vs-london-nh5-hunt",
    targetSlug: "london-system",
    opponentOpening: "London System (2. Bf4)",
    recommendedName: "Early ...Nh5 Bishop Hunt",
    recommendedSlug: "anti-london",
    pgn: "1. d4 Nf6 2. Bf4 Nh5 3. Bg3 Nxg3 4. hxg3 d5",
    tags: ["Counterintuitive", "Solid"],
    difficulty: "Intermediate",
    playingStyle: "Stripping the London Bishop",
    effectiveness: 82,
    summary:
      "Immediately chases the f4 bishop with ...Nh5 to seize the bishop pair and ruin London harmony.",
    whyUnexpected:
      "Moving the same knight twice in the first two moves feels taboo, yet eliminating the London bishop kills White's entire opening plan.",
  },

  // Against Anti-London
  {
    id: "vs-antilondon-morris",
    targetSlug: "anti-london",
    opponentOpening: "Anti-London (2...c5)",
    recommendedName: "Morris Countergambit (3. e4!)",
    recommendedSlug: "london-system",
    pgn: "1. d4 d5 2. Bf4 c5 3. e4 dxe4 4. d5",
    tags: ["Counterintuitive", "Aggressive", "Tricky", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Sharp Central Wedge",
    effectiveness: 80,
    summary:
      "Answers 2...c5 with an unexpected 3. e4! pawn gambit to establish a cramping wedge on d5.",
    whyUnexpected:
      "Anti-London players expect passive 3. e3; instead 3. e4 blasts open the board and steals the initiative.",
  },
  {
    id: "vs-antilondon-steinitz-accept",
    targetSlug: "anti-london",
    opponentOpening: "Anti-London (2...c5)",
    recommendedName: "Steinitz Accepted & Jobava Hybrid (3. dxc5 & Nc3)",
    recommendedSlug: "jobava-london",
    pgn: "1. d4 d5 2. Bf4 c5 3. dxc5 Nc6 4. Nf3 Nf6 5. Nc3",
    tags: ["Solid", "Tricky"],
    difficulty: "Intermediate",
    playingStyle: "Development & d5 Outpost",
    effectiveness: 81,
    summary:
      "Captures c5 cleanly and transitions into rapid piece pressure against Black's center.",
    whyUnexpected:
      "Most London players blindly avoid taking on c5; 3. dxc5 fights immediately for active squares.",
  },

  // Against Jobava London
  {
    id: "vs-jobava-a6-shield",
    targetSlug: "jobava-london",
    opponentOpening: "Jobava London (2. Nc3 & 3. Bf4)",
    recommendedName: "Early ...a6 & ...c5 Counter",
    pgn: "1. d4 d5 2. Nc3 Nf6 3. Bf4 a6 4. e3 c5 5. dxc5 e6",
    tags: ["Solid", "Counterintuitive"],
    difficulty: "Beginner",
    playingStyle: "Denying Nb5 & Claiming Center",
    effectiveness: 85,
    summary:
      "Stops Nb5 cold with ...a6 and strikes c4/d4 immediately with ...c5.",
    whyUnexpected:
      "A single calm pawn move (...a6) neutralizes White's signature Nb5-c7 threat while preparing fast queenside expansion.",
  },
  {
    id: "vs-jobava-g6-counter",
    targetSlug: "jobava-london",
    opponentOpening: "Jobava London (2. Nc3 Nf6 3. Bf4)",
    recommendedName: "Double Fianchetto / ...Bf5 Blockade",
    pgn: "1. d4 d5 2. Nc3 Nf6 3. Bf4 Bf5 4. f3 e6 5. g4 Bg6",
    tags: ["Solid", "Tricky"],
    difficulty: "Intermediate",
    playingStyle: "Overextended Pawn Punishment",
    effectiveness: 82,
    summary:
      "Baits White into overpushing f3-g4-h4 while keeping a rock-solid center and ...c5 counterplay.",
    whyUnexpected:
      "Invites White's aggressive pawns forward only to undermine the kingside light squares with ...c5 and ...Qb6.",
  },

  // Against Queen's Gambit Accepted
  {
    id: "vs-qga-central-e4",
    targetSlug: "queens-gambit-accepted",
    opponentOpening: "Queen's Gambit Accepted (2...dxc4)",
    recommendedName: "Central Variation (3. e4!)",
    pgn: "1. d4 d5 2. c4 dxc4 3. e4 e5 4. Nf3 exd4 5. Bxc4",
    tags: ["Aggressive", "Counterintuitive", "Surprise Weapon"],
    difficulty: "Intermediate",
    playingStyle: "Full Pawn Center & Active Pieces",
    effectiveness: 85,
    summary:
      "Claims the entire d4-e4 center immediately instead of playing the tame 3. e3 or 3. Nf3.",
    whyUnexpected:
      "Forces QGA players away from calm ...e6-...c5 lines straight into tactical central warfare.",
  },
  {
    id: "vs-qga-mannheim",
    targetSlug: "queens-gambit-accepted",
    opponentOpening: "Queen's Gambit Accepted (2...dxc4)",
    recommendedName: "Accelerated Mannheim (3. Qa4+)",
    pgn: "1. d4 d5 2. c4 dxc4 3. Qa4+ Nc6 4. Nf3",
    tags: ["Tricky", "Surprise Weapon"],
    difficulty: "Beginner",
    playingStyle: "Immediate Check & c4 Recapture",
    effectiveness: 79,
    summary:
      "Recovers the c4 pawn effortlessly while disrupting Black's natural queenside knight development.",
    whyUnexpected:
      "An early move-3 queen check seems premature, yet it avoids heavy theoretical pawn gambits cleanly.",
  },

  // Against King's Indian Attack
  {
    id: "vs-kia-london-setup",
    targetSlug: "kings-indian-attack",
    opponentOpening: "King's Indian Attack (1. Nf3 d5 2. g3)",
    recommendedName: "Reversed London (...Bg4 / ...Bf5 & ...c6)",
    pgn: "1. Nf3 d5 2. g3 Nf6 3. Bg2 c6 4. O-O Bf5 5. d3 e6",
    tags: ["Solid"],
    difficulty: "Beginner",
    playingStyle: "Solid Light-Square Fortress",
    effectiveness: 86,
    summary:
      "Matches White's flexible setup with an impregnable c6-d5-e6 pyramid and active light-squared bishop.",
    whyUnexpected:
      "Steals the KIA player's plans by clamping down on e4 before White's kingside attack ever gets started.",
  },
  {
    id: "vs-kia-c5-d4",
    targetSlug: "kings-indian-attack",
    opponentOpening: "King's Indian Attack (1. Nf3 d5 2. g3)",
    recommendedName: "Queenside Space Grab (...c5 & ...Nc6)",
    pgn: "1. Nf3 d5 2. g3 c5 3. Bg2 Nc6 4. O-O e5 5. d3 Nf6",
    tags: ["Aggressive", "Counterintuitive"],
    difficulty: "Intermediate",
    playingStyle: "Broad Center Control",
    effectiveness: 84,
    summary:
      "Occupies d5, c5, and e5 boldly, challenging White's hypermodern fianchetto directly.",
    whyUnexpected:
      "Instead of fearing e4, Black builds a classic big center that cramps White's minor pieces.",
  },
];

export function getRecommendationsForOpening(
  slug: string,
): BestAgainstRecommendation[] {
  return BEST_AGAINST_RECOMMENDATIONS.filter((rec) => rec.targetSlug === slug);
}
