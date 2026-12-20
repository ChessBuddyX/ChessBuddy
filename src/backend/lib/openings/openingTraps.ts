export interface OpeningTrap {
  id: string;
  openingSlug: string;
  title: string;
  motifs: string[];
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  /** Moves leading up to and including the opponent's blunder. */
  setupPgn: string;
  /** Opponent's mistake in SAN (the final move of setupPgn). */
  opponentMistakeSan: string;
  /** Best punishment sequence in UCI (e.g., ["f3e5", "d8g5", ...]). */
  punishmentUci: string[];
  /** Best punishment sequence in SAN for display. */
  punishmentSan: string[];
  explanation: string;
}

export const OPENING_TRAPS: OpeningTrap[] = [
  // Sicilian Defense
  {
    id: "trap-sicilian-siberian",
    openingSlug: "sicilian-defense",
    title: "Siberian Trap (Smith-Morra Gambit)",
    motifs: ["Pin", "Fork", "Queen & Mate Threat"],
    difficulty: "Intermediate",
    setupPgn:
      "1. e4 c5 2. d4 cxd4 3. c3 dxc3 4. Nxc3 Nc6 5. Nf3 e6 6. Bc4 Qc7 7. O-O Nf6 8. Qe2 Ng4 9. h3",
    opponentMistakeSan: "h3?",
    punishmentUci: ["c6d4", "f3d4", "c7h2"],
    punishmentSan: ["Nd4!", "Nxd4", "Qh2#"],
    explanation:
      "Playing h3? weakens the dark squares and ignores Black's battery. 9...Nd4! simultaneously attacks the queen on e2 and removes the f3 defender of h2, forcing checkmate on h2 if White captures on d4.",
  },
  {
    id: "trap-sicilian-b6-queen-trap",
    openingSlug: "sicilian-defense",
    title: "Magnus Smith / Poisoned b2 Check Trap",
    motifs: ["Deflection", "Discovered Attack"],
    difficulty: "Intermediate",
    setupPgn:
      "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 e6 7. f4 Qb6 8. Qd2 Qxb2 9. Rb1 Qa3 10. e5 dxe5 11. fxe5 Nfd7",
    opponentMistakeSan: "11...Nfd7?",
    punishmentUci: ["c3b5", "a6b5", "d4b5"],
    punishmentSan: ["Ncb5!", "axb5", "Nxb5"],
    explanation:
      "After Black greedily takes on b2, 12. Ncb5! attacks the trapped queen on a3 while threatening Nc7+ forking the king and rook on a8.",
  },

  // Italian Game
  {
    id: "trap-italian-blackburne",
    openingSlug: "italian-game",
    title: "Blackburne Shilling Trap",
    motifs: ["Double Attack", "Smothered Mate"],
    difficulty: "Beginner",
    setupPgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5",
    opponentMistakeSan: "4. Nxe5?",
    punishmentUci: ["d8g5", "e5f7", "g5g2", "h1f1", "g2e4", "c4e2", "d4f3"],
    punishmentSan: [
      "Qg5!",
      "Nxf7",
      "Qxg2",
      "Rf1",
      "Qxe4+",
      "Be2",
      "Nf3#",
    ],
    explanation:
      "4. Nxe5? falls for the bait. Black replies 4...Qg5! attacking both e5 and g2; after 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2, 7...Nf3# delivers a stunning smothered mate.",
  },
  {
    id: "trap-italian-legal",
    openingSlug: "italian-game",
    title: "Légal's Mate",
    motifs: ["Pin Break", "Queen Sacrifice", "Mate Net"],
    difficulty: "Beginner",
    setupPgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. Nc3 Bg4 5. h3 Bh5 6. Nxe5 Bxd1",
    opponentMistakeSan: "6...Bxd1?",
    punishmentUci: ["c4f7", "e8e7", "c3d5"],
    punishmentSan: ["Bxf7+", "Ke7", "Nd5#"],
    explanation:
      "Capturing the queen on d1 allows White's minor pieces to weave an immediate mating net: 7. Bxf7+ Ke7 8. Nd5#!",
  },

  // Ruy Lopez
  {
    id: "trap-ruy-noahs-ark",
    openingSlug: "ruy-lopez",
    title: "Noah's Ark Trap",
    motifs: ["Piece Trap", "Skewered Pawns"],
    difficulty: "Intermediate",
    setupPgn:
      "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 d6 5. d4 b5 6. Bb3 Nxd4 7. Nxd4 exd4 8. Qxd4",
    opponentMistakeSan: "8. Qxd4?",
    punishmentUci: ["c7c5", "d4d5", "c8e6", "d5c6", "e6d7", "c6d5", "c5c4"],
    punishmentSan: ["c5!", "Qd5", "Be6", "Qc6+", "Bd7", "Qd5", "c4"],
    explanation:
      "Recapturing on d4 with the queen walks into 8...c5! followed by ...Be6 and ...c4, trapping White's light-squared bishop on b3.",
  },
  {
    id: "trap-ruy-fishing-pole",
    openingSlug: "ruy-lopez",
    title: "Fishing Pole Trap",
    motifs: ["h-file Mate", "Pin"],
    difficulty: "Intermediate",
    setupPgn:
      "1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Ng4 5. h3 h5 6. hxg4",
    opponentMistakeSan: "6. hxg4?",
    punishmentUci: ["h5g4", "f3e1", "d8h4"],
    punishmentSan: ["hxg4!", "Ne1", "Qh4"],
    explanation:
      "Accepting the knight on g4 opens the h-file straight to White's king. After 6...hxg4, the knight must retreat and 7...Qh4 creates an unstoppable mate threat on h1/h2.",
  },

  // French Defense
  {
    id: "trap-french-milner-barry",
    openingSlug: "french-defense",
    title: "Advance French b2/d4 Tactical Collapse",
    motifs: ["Overloaded Defender", "Discovered Check"],
    difficulty: "Intermediate",
    setupPgn:
      "1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. Bd3 cxd4 7. cxd4 Nxd4 8. Nxd4 Qxd4",
    opponentMistakeSan: "8...Qxd4?",
    punishmentUci: ["d3b5", "c8d7", "b5d7", "e8d7", "d1d4"],
    punishmentSan: ["Bb5+", "Bd7", "Bxd7+", "Kxd7", "Qxd4"],
    explanation:
      "Black forgot that d4 is poisoned! 9. Bb5+ discovers an attack on Black's undefended queen on d4 while forcing the king or bishop to block, winning the queen cleanly.",
  },

  // Caro-Kann Defense
  {
    id: "trap-caro-smothered-mate",
    openingSlug: "caro-kann-defense",
    title: "Caro-Kann Smothered Mate Trap",
    motifs: ["Smothered Mate", "Pinned Pawn"],
    difficulty: "Beginner",
    setupPgn: "1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Qe2 Ngf6",
    opponentMistakeSan: "5...Ngf6?",
    punishmentUci: ["e4d6"],
    punishmentSan: ["Nd6#"],
    explanation:
      "With White's queen eyeing e8 along the open e-file, Black's e7-pawn is pinned! 6. Nd6# is an instant smothered checkmate on move 6.",
  },

  // Queen's Gambit Declined
  {
    id: "trap-qgd-elephant",
    openingSlug: "queens-gambit-declined",
    title: "Elephant Trap",
    motifs: ["Discovered Attack", "Pin", "Queen Win"],
    difficulty: "Intermediate",
    setupPgn:
      "1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 5. cxd5 exd5 6. Nxd5",
    opponentMistakeSan: "6. Nxd5?",
    punishmentUci: ["f6d5", "g5d8", "f8b4", "d1d2", "b4d2", "e1d2", "e8d8"],
    punishmentSan: ["Nxd5!", "Bxd8", "Bb4+", "Qd2", "Bxd2+", "Kxd2", "Kxd8"],
    explanation:
      "White assumes the f6 knight is pinned to the queen, but 6...Nxd5! sacrifices the queen only to play 7...Bb4+! forcing White's queen back to d2 and emerging a full piece ahead.",
  },

  // King's Indian Defense
  {
    id: "trap-kid-e5-fork",
    openingSlug: "kings-indian-defense",
    title: "Central Fork After Early ...e5",
    motifs: ["Removal of Defender", "Fork"],
    difficulty: "Intermediate",
    setupPgn:
      "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. dxe5 dxe5 8. Qxd8 Rxd8 9. Nxe5",
    opponentMistakeSan: "9. Nxe5?",
    punishmentUci: ["f6e4", "c3e4", "g7e5"],
    punishmentSan: ["Nxe4!", "Nxe4", "Bxe5"],
    explanation:
      "White greedily grabs e5, overlooking 9...Nxe4! which uncovers the dark-squared g7 bishop onto e5 and recovers the pawn with a superior position.",
  },

  // English Opening
  {
    id: "trap-english-bremen-fork",
    openingSlug: "english-opening",
    title: "Bremen Bishop & Knight Pin Break",
    motifs: ["Pin", "Central Fork"],
    difficulty: "Beginner",
    setupPgn: "1. c4 e5 2. Nc3 Nf6 3. g3 d5 4. cxd5 Nxd5 5. Bg2 Nb6 6. Nf3 Nc6 7. O-O Be7 8. d3 O-O 9. Be3 f5 10. Na4 f4",
    opponentMistakeSan: "10...f4?",
    punishmentUci: ["a4b6", "a7b6", "e3b6"],
    punishmentSan: ["Nxb6", "axb6", "Bxb6"],
    explanation:
      "Overextending with 10...f4? leaves b6 underdefended; White removes the defender and wins a clean pawn with active piece play.",
  },

  // Nimzo-Indian Defense
  {
    id: "trap-nimzo-e4-pin",
    openingSlug: "nimzo-indian-defense",
    title: "Nimzo c3-b4 Diagonal Strike",
    motifs: ["Pin", "Skewer"],
    difficulty: "Intermediate",
    setupPgn:
      "1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. e3 c5 5. Bd3 Nc6 6. Nf3 Bxc3+ 7. bxc3 d6 8. e4 e5 9. d5 Ne7 10. Nh4 h6 11. f4",
    opponentMistakeSan: "11. f4?",
    punishmentUci: ["e5f4", "c1f4", "g7g5"],
    punishmentSan: ["exf4!", "Bxf4", "g5!"],
    explanation:
      "Pushing 11. f4? loosens White's kingside; 11...exf4 12. Bxf4 g5! immediately forks the bishop on f4 and the knight on h4.",
  },

  // King's Gambit Accepted
  {
    id: "trap-kg-qh4-punishment",
    openingSlug: "kings-gambit-accepted",
    title: "King's Gambit 3. Bc4 Qh4+ Trap",
    motifs: ["Exposed King", "Check & Fork"],
    difficulty: "Beginner",
    setupPgn: "1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 d5 5. Bxd5 Nf6 6. Nf3",
    opponentMistakeSan: "6. Nf3?",
    punishmentUci: ["h4h5", "b1c3", "f6d5", "c3d5", "f8d6"],
    punishmentSan: ["Qh5", "Nc3", "Nxd5", "Nxd5", "Bd6"],
    explanation:
      "Developing with 6. Nf3 leaves the d5 bishop exposed to exchange and lets Black keep active pressure on the dark squares and White's uncastled king.",
  },

  // Scotch Game
  {
    id: "trap-scotch-classical-fork",
    openingSlug: "scotch-game",
    title: "Scotch 5. Nxc6 & Qe2 Pin",
    motifs: ["Pin", "Double Attack"],
    difficulty: "Beginner",
    setupPgn: "1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nf6 5. Nc3 Bb4 6. Nxc6 bxc6 7. Bd3 d5 8. exd5 cxd5 9. O-O O-O 10. Bg5 c6 11. Qf3",
    opponentMistakeSan: "11. Qf3",
    punishmentUci: ["b4e7"],
    punishmentSan: ["Be7"],
    explanation:
      "Keeping the pin neutralized with 11...Be7 protects f6 and readies ...Rb8 and ...h6 to drive White's bishop back.",
  },

  // Grünfeld Defense
  {
    id: "trap-grunfeld-c3-queen-pin",
    openingSlug: "grunfeld-defense",
    title: "Grünfeld Exchange Diagonal Trap",
    motifs: ["Pin", "Skewer"],
    difficulty: "Intermediate",
    setupPgn:
      "1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Bc4 c5 8. Ne2 Nc6 9. Be3 O-O 10. O-O Qc7 11. Rc1 Rd8",
    opponentMistakeSan: "11...Rd8",
    punishmentUci: ["f2f4"],
    punishmentSan: ["f4"],
    explanation:
      "Supporting the massive e4-d4 center while preparing f5 unleashes White's central steamroller.",
  },

  // Slav Defense
  {
    id: "trap-slav-e6-mate-threat",
    openingSlug: "slav-defense",
    title: "Slav 4...Bf5 Early Qb3 Weak b7 Trap",
    motifs: ["Double Attack", "Weak b7"],
    difficulty: "Beginner",
    setupPgn: "1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 Bf5",
    opponentMistakeSan: "4...Bf5?",
    punishmentUci: ["c4d5", "c6d5", "d1b3"],
    punishmentSan: ["cxd5", "cxd5", "Qb3!"],
    explanation:
      "Developing the bishop to f5 before defending b7 lets White trade on d5 and play 6. Qb3!, hitting both b7 and d5 simultaneously.",
  },

  // Dutch Defense
  {
    id: "trap-dutch-staunton-mate",
    openingSlug: "dutch-defense",
    title: "Dutch Staunton Gambit Bg5 Trap",
    motifs: ["Structural Ruin", "Central Recapture"],
    difficulty: "Beginner",
    setupPgn: "1. d4 f5 2. e4 fxe4 3. Nc3 Nf6 4. Bg5 g6",
    opponentMistakeSan: "4...g6?",
    punishmentUci: ["g5f6", "e7f6", "c3e4"],
    punishmentSan: ["Bxf6", "exf6", "Nxe4"],
    explanation:
      "Playing 4...g6? allows 5. Bxf6! exf6 6. Nxe4, shattering Black's kingside pawn structure and leaving the e8-h5 diagonal exposed.",
  },

  // Petrov's Defense
  {
    id: "trap-petrov-mirror-queen",
    openingSlug: "petrovs-defense",
    title: "Petrov Mirror Blunder Trap",
    motifs: ["Discovered Check", "Queen Win"],
    difficulty: "Beginner",
    setupPgn: "1. e4 e5 2. Nf3 Nf6 3. Nxe5 Nxe4 4. Qe2 Nf6",
    opponentMistakeSan: "4...Nf6?",
    punishmentUci: ["e5c6", "f8e7", "c6d8"],
    punishmentSan: ["Nc6+", "Be7", "Nxd8"],
    explanation:
      "Retreating the knight to f6 leaves Black's king on the e-file behind the e5 knight! 5. Nc6+! delivers a discovered check from the e2 queen and wins Black's queen on d8.",
  },
  {
    id: "trap-petrov-stafford-ohno",
    openingSlug: "petrovs-defense",
    title: "Stafford Gambit Queen-Pin Mate",
    motifs: ["Pin", "Sacrifice", "Mate Threat"],
    difficulty: "Intermediate",
    setupPgn: "1. e4 e5 2. Nf3 Nf6 3. Nxe5 Nc6 4. Nxc6 dxc6 5. d3 Bc5 6. Bg5",
    opponentMistakeSan: "6. Bg5?",
    punishmentUci: ["f6e4", "g5d8", "c5f2", "e1e2", "c8g4"],
    punishmentSan: ["Nxe4!", "Bxd8", "Bxf2+", "Ke2", "Bg4#"],
    explanation:
      "White tries to pin the f6 knight, walking directly into the famous Stafford Gambit sacrifice: 6...Nxe4! 7. Bxd8 Bxf2+ 8. Ke2 Bg4#!",
  },

  // Scandinavian Defense
  {
    id: "trap-scandinavian-qa5-pin",
    openingSlug: "scandinavian-defense",
    title: "Scandinavian d5/Bb5+ Discovered Attack",
    motifs: ["Discovered Attack", "Pin"],
    difficulty: "Beginner",
    setupPgn: "1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 c6 5. Nf3 Bg4 6. h3 Bh5 7. g4 Bg6 8. Ne5 Nd7",
    opponentMistakeSan: "8...Nd7?",
    punishmentUci: ["e5c4", "a5c7", "d4d5"],
    punishmentSan: ["Nc4", "Qc7", "d5"],
    explanation:
      "Pressuring the queen with 9. Nc4 gains another tempo and seizes space on the queenside before Black can castle.",
  },

  // London System
  {
    id: "trap-london-qb6-poisoned-b2",
    openingSlug: "london-system",
    title: "London Poisoned b2 Queen Trap",
    motifs: ["Queen Trap", "Back-Rank Development"],
    difficulty: "Beginner",
    setupPgn: "1. d4 Nf6 2. Bf4 c5 3. d5 Qb6 4. Nc3 Qxb2",
    opponentMistakeSan: "4...Qxb2?",
    punishmentUci: ["f4d2", "b2a3", "a1b1"],
    punishmentSan: ["Bd2!", "Qa3", "Rb1"],
    explanation:
      "Capturing the poisoned b2 pawn allows 5. Bd2! defending c3 and threatening Rb1 + Nb5 traps on the Black queen, leaving White with a huge lead in development.",
  },
  {
    id: "trap-london-greek-gift",
    openingSlug: "london-system",
    title: "Classical London Greek Gift Sacrifice",
    motifs: ["Greek Gift", "King Attack"],
    difficulty: "Intermediate",
    setupPgn:
      "1. d4 d5 2. Bf4 e6 3. Nf3 Nf6 4. e3 c5 5. c3 Nc6 6. Nbd2 Be7 7. Bd3 O-O 8. Ne5 Nxe5 9. dxe5 Nd7",
    opponentMistakeSan: "9...Nd7?",
    punishmentUci: ["d3h7", "g8h7", "d1h5"],
    punishmentSan: ["Bxh7+!", "Kxh7", "Qh5+"],
    explanation:
      "Once the f6 defender retreats to d7, White unleashes the classic 10. Bxh7+! Kxh7 11. Qh5+ Greek Gift sacrifice followed by Nf3 and Ng5.",
  },

  // Anti-London
  {
    id: "trap-antilondon-qb2-rook",
    openingSlug: "anti-london",
    title: "Anti-London ...Bf5! & ...Qxb2 Rook Trap",
    motifs: ["Deflection", "Discovered Attack"],
    difficulty: "Beginner",
    setupPgn:
      "1. d4 d5 2. Bf4 c5 3. e3 Nc6 4. c3 Nf6 5. Nf3 Qb6 6. Qb3 c4 7. Qc2 Bf5 8. Qxf5",
    opponentMistakeSan: "8. Qxf5?",
    punishmentUci: ["b6b2", "f5c2", "b2a1"],
    punishmentSan: ["Qxb2!", "Qc2", "Qxa1"],
    explanation:
      "Taking the bishop on f5 hangs b2 and a1! 8...Qxb2! skewers White's trapped queenside rook on a1.",
  },
  {
    id: "trap-antilondon-e5-fork",
    openingSlug: "anti-london",
    title: "Anti-London ...Nh5 Counter-Strike",
    motifs: ["Overextended Center", "Piece Capture"],
    difficulty: "Intermediate",
    setupPgn:
      "1. d4 d5 2. Bf4 c5 3. e3 Nc6 4. Nc3 cxd4 5. exd4 Nf6 6. Nb5 Bg4 7. f3 e5 8. dxe5 Nh5 9. fxg4",
    opponentMistakeSan: "9. fxg4?",
    punishmentUci: ["h5f4"],
    punishmentSan: ["Nxf4"],
    explanation:
      "Greedy 9. fxg4? lets 9...Nxf4 capture the London bishop with a strong knight outpost and broken white pawns.",
  },

  // Jobava London
  {
    id: "trap-jobava-nb5-c7-fork",
    openingSlug: "jobava-london",
    title: "Jobava Nb5! Immediate c7 Threat",
    motifs: ["Fork Threat", "Central Punish"],
    difficulty: "Beginner",
    setupPgn: "1. d4 d5 2. Nc3 Nf6 3. Bf4 Nc6",
    opponentMistakeSan: "3...Nc6?",
    punishmentUci: ["c3b5", "e7e5", "d4e5"],
    punishmentSan: ["Nb5!", "e5", "dxe5"],
    explanation:
      "Because Black blocked the c-pawn with 3...Nc6?, 4. Nb5! immediately threatens Nxc7+ forking king and rook, forcing weakening concessions.",
  },
  {
    id: "trap-jobava-h5-rook-sac",
    openingSlug: "jobava-london",
    title: "Jobava h4-h5 Rook Sacrifice",
    motifs: ["Sacrifice", "Open h-File"],
    difficulty: "Intermediate",
    setupPgn: "1. d4 d5 2. Nc3 Nf6 3. Bf4 g6 4. e3 Bg7 5. h4 O-O 6. h5 Nxh5",
    opponentMistakeSan: "6...Nxh5?",
    punishmentUci: ["h1h5", "g6h5", "d1h5"],
    punishmentSan: ["Rxh5!", "gxh5", "Qxh5"],
    explanation:
      "Taking on h5 runs straight into 7. Rxh5! gxh5 8. Qxh5, ripping open Black's king for a devastating Bd3 + Qxh7 attack.",
  },

  // Queen's Gambit Accepted
  {
    id: "trap-qga-b5-a8-trap",
    openingSlug: "queens-gambit-accepted",
    title: "QGA Classic ...b5? Long-Diagonal Trap",
    motifs: ["Pin", "Double Attack", "Trapped Rook"],
    difficulty: "Beginner",
    setupPgn: "1. d4 d5 2. c4 dxc4 3. e3 b5 4. a4 c6 5. axb5 cxb5",
    opponentMistakeSan: "5...cxb5?",
    punishmentUci: ["d1f3", "b8c6", "f3c6"],
    punishmentSan: ["Qf3!", "Nc6", "Qxc6+"],
    explanation:
      "Trying to cling to c4 with ...b5? fails against 4. a4 c6 5. axb5 cxb5? 6. Qf3!, winning a full piece or the corner rook on a8.",
  },
  {
    id: "trap-qga-central-ng5",
    openingSlug: "queens-gambit-accepted",
    title: "QGA Central 3. e4 & Ng5 Strike on f7",
    motifs: ["Weak f7", "Development Lead"],
    difficulty: "Intermediate",
    setupPgn:
      "1. d4 d5 2. c4 dxc4 3. e4 e5 4. Nf3 exd4 5. Bxc4 Bb4+ 6. Nbd2 Nc6 7. O-O Nge7",
    opponentMistakeSan: "7...Nge7?",
    punishmentUci: ["f3g5", "e8g8", "d1h5"],
    punishmentSan: ["Ng5!", "O-O", "Qh5"],
    explanation:
      "Leaving f7 lightly defended allows 8. Ng5! followed by 9. Qh5, piling unstoppable pressure onto f7 and h7.",
  },

  // King's Indian Attack
  {
    id: "trap-kia-e4-diagonal",
    openingSlug: "kings-indian-attack",
    title: "KIA Poisoned e4-Pawn Trap",
    motifs: ["Pin", "Discovery", "Tactical Strike"],
    difficulty: "Intermediate",
    setupPgn:
      "1. Nf3 d5 2. g3 c5 3. Bg2 Nc6 4. O-O e5 5. d3 Nf6 6. e4 dxe4 7. dxe4 Qxd1 8. Rxd1 Nxe4",
    opponentMistakeSan: "8...Nxe4?",
    punishmentUci: ["f3e5", "c6e5", "g2e4"],
    punishmentSan: ["Nxe5!", "Nxe5", "Bxe4"],
    explanation:
      "Capturing the e4 pawn walks into 9. Nxe5! Nxe5 10. Bxe4, unleashing the Bg2 sniper and Rd1 file control with a clear advantage.",
  },
  {
    id: "trap-kia-center-break",
    openingSlug: "kings-indian-attack",
    title: "KIA d4-Center Counterstrike & Re1+",
    motifs: ["Central Pin", "Initiative"],
    difficulty: "Intermediate",
    setupPgn:
      "1. Nf3 d5 2. g3 Nf6 3. Bg2 c6 4. O-O Bg4 5. d3 Nbd7 6. Nbd2 e5 7. e4 Bd6 8. h3 Bh5 9. d4 exd4",
    opponentMistakeSan: "9...exd4?",
    punishmentUci: ["e4d5", "c6d5", "f1e1"],
    punishmentSan: ["exd5", "cxd5", "Re1+"],
    explanation:
      "Opening the e-file after 10. exd5 cxd5 lets 11. Re1+! seize the open file with tempo while Black's king is still uncastled.",
  },
];

export function getTrapsForOpening(slug: string): OpeningTrap[] {
  return OPENING_TRAPS.filter((trap) => trap.openingSlug === slug);
}
