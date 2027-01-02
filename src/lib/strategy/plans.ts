import type { PlanPosition } from "./course";

// The first choice is the teaching objective. The player sees a mixed order.
export const attackPlans: PlanPosition[] = [
  {
    fen: "2b2rk1/pp2qppp/8/8/8/5Q2/PPB2PPP/5RK1 w - - 0 1", move: "Qd3",
    choices: [
      ["Line up queen and bishop against h7", "From d3 the queen threatens mate on h7 with the c2 bishop guarding it."],
      ["Challenge the queen on the e-file", "The black queen can avoid a trade. The h7 pawn is the immediate weakness."],
      ["March the f-pawn", "The f3 queen blocks the advance and the king needs its cover."],
    ],
  },
  {
    fen: "2qr2k1/5ppp/8/8/8/8/5PPP/3RQ1K1 w - - 0 1", move: "Rxd8+",
    choices: [
      ["Trade the rooks with check", "Taking on d8 forces the black queen to recapture. Your own queen is free to play the resulting ending."],
      ["Send the queen to e8", "The rook on d8 covers e8 and can take a queen there."],
      ["Make a king escape square first", "There is already a forcing trade available. Waiting gives Black a chance to control the open file."],
    ],
  },
  {
    // Lichess 00Bul
    fen: "rnbqk2r/pp3ppp/5n2/4N3/2p5/2P5/P1PPQPPP/R1B1K2R w KQkq - 0 9", move: "Nc6+",
    choices: [
      ["Uncover a check and attack the queen", "The knight moves to c6 with an attack on d8. The e2 queen checks along the file, so the black queen must wait."],
      ["Move the queen off the e-file", "The queen is the piece that makes the discovered check work. Keep it opposite the king."],
      ["Recover the c4 pawn", "The pawn is much less valuable than the loose queen on d8. Look for a move with check."],
    ],
  },
  {
    fen: "3r2k1/1p3ppp/8/8/8/8/1PR2PPP/6K1 w - - 0 1", move: "h3",
    choices: [
      ["Make a safe exit on h2", "Taking on b7 would allow Rd1 mate. The single pawn step lets the king leave the back rank without exposing it further."],
      ["Grab the loose pawn on b7", "After Rxb7 the rook cannot return to the first rank to block Rd1 mate."],
      ["Attack f7 from the second rank", "Lining up against f7 takes time. A check on d1 would end the game first."],
    ],
  },
  {
    // Lichess 0wkKW
    fen: "r4rk1/3q1pNp/p1n3pQ/1pp5/8/1PB4b/P1B2P1P/4R1K1 w - - 4 24", move: "Nf5",
    choices: [
      ["Clear g7 and threaten mate", "The knight leaves g7 for f5. After f6, Re7 can deflect the queen into a knight fork."],
      ["Exchange the bishops on h7", "The bishop on c2 has no clear route through the f5 and g6 squares to trade on h7."],
      ["Save the b3 pawn", "A move on the other wing gives Black time to consolidate. The knight occupies a square your queen needs."],
    ],
  },
  {
    // Lichess 00l7Y
    fen: "r1bq4/p3p1bk/2p3p1/3pn2p/8/2NB3P/PPPBQ1P1/5RK1 w - - 2 18", move: "Qxh5+",
    choices: [
      ["Start with a check on the h-file", "The queen takes h5 with tempo. After Kg8 the bishop can take on g6 and pull the knight away."],
      ["Rescue the bishop on d3", "That bishop is an attacker. It can reach g6 once the king leaves h7."],
      ["Trade your only rook", "The rook supports the attack along the f-file. A forced king move is more urgent."],
    ],
  },
  {
    // Lichess 01tjv
    fen: "4rr1k/2p3pp/p2P4/1p3p2/1P4P1/1BP1q2R/P4QP1/R5K1 b - - 0 25", move: "Qxf2+",
    choices: [
      ["Trade queens before opening the f-file", "The queen capture brings the king to f2. Then fxg4 opens a rook check and attacks the rook on h3."],
      ["Stop the d-pawn immediately", "The pawn looks urgent, but the queen exchange makes the white king vulnerable to a discovered check."],
      ["Save the a6 pawn", "A wing move wastes the chance to draw the king onto the f-file."],
    ],
  },
];

export const defPlans: PlanPosition[] = [
  {
    fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3", move: "Nf6",
    choices: [
      ["Block the f-file with a knight", "The knight develops on f6 and cuts the queen off from f7. The bishop alone cannot mate."],
      ["Chase the bishop with the b-pawn", "The queen can still take f7 before the bishop has to retreat."],
      ["Develop the bishop to c5", "The bishop does nothing to interrupt the two attacks on f7."],
    ],
  },
  {
    // Lichess 01Btz
    fen: "2r1k2r/1p2bppp/1q1p4/p2Pp1P1/P4n1P/1N3P2/1PPQ4/2KR1B1R b k - 0 17", move: "Qxb3",
    choices: [
      ["Take the knight and escape the bishop check", "After Qxb3 and Bb5+, the king can step to f8. Calculate the escape before collecting the piece."],
      ["Retreat the queen from the b-file", "The b3 knight is undefended. Check whether White has a decisive follow-up before giving up the opportunity."],
      ["Sacrifice the rook on c2", "The king is not forced into a mating net. There is no need to give away a rook to attack it."],
    ],
  },
  {
    // Lichess 01M1X
    fen: "4r3/4bpkp/3P2pN/6P1/1p2qn1P/5N2/1P1Q1P2/3R2K1 b - - 0 30", move: "Qxf3",
    choices: [
      ["Eliminate the f3 knight", "The queen takes the knight. After Qd4+ the f-pawn can block the check on f6."],
      ["Spend a move on the d-pawn", "The knight is available with a defensive resource against the next check. Calculate that line before worrying about d6."],
      ["Move the king towards the h-file", "The knight on h6 and pawn on g5 already limit the king. Use a piece to handle the threat."],
    ],
  },
  {
    // Lichess 00Cqg
    fen: "3r2k1/pp4bp/4qpp1/3Pp3/8/4Q2P/4B1P1/2rR3K w - - 0 27", move: "dxe6",
    choices: [
      ["Take the queen and survive the checks", "The pawn takes on e6. After Rdxd1+ the bishop can recapture, and after Rxd1+ the king escapes to h2."],
      ["Flee with the king immediately", "The escape on h2 will still be available after the exchanges. The queen on e6 is exposed now."],
      ["Trade queens on e5", "The e5 pawn blocks that approach. A white pawn is already attacking the queen."],
    ],
  },
  {
    // Lichess 01UsT
    fen: "r3r1k1/pp2qp1p/3b2p1/3p4/3P2n1/1PN4P/PBP1BPP1/R2QK2R b KQ - 0 15", move: "Nxf2",
    choices: [
      ["Counterattack the uncastled king", "The knight sacrifice on f2 draws the king out. Qe3+ and Bg3 bring the heavy pieces into play with tempo."],
      ["Defend the d5 pawn again", "Another defender on d5 ignores the coordination of your queen, knight and bishop against f2."],
      ["Retreat the g4 knight", "White will have time to castle. The knight can break the cover now."],
    ],
  },
  {
    fen: "8/4b3/8/8/5k2/7p/6K1/8 w - - 0 1", move: "Kh1",
    choices: [
      ["Occupy the promotion corner", "The bishop cannot control h1. Staying near that square prevents the rook pawn from promoting, even against the extra bishop."],
      ["Chase the bishop", "The king is in check and cannot catch the distant bishop. Leaving the corner lets the pawn advance."],
      ["Run towards the centre", "Centralization is usually helpful, but here it gives up the one square the bishop cannot cover."],
    ],
  },
  {
    // Lichess 00hA5
    fen: "8/2p3k1/1p1p2Pn/p2P1K1P/P1P5/1P6/8/8 w - - 3 54", move: "Ke6",
    choices: [
      ["Invade with the king", "White’s king enters on e6 and can reach d7 after Ng8. The advanced pawns keep the knight occupied."],
      ["Push the g-pawn at once", "The black king controls the next square. Use the passer to tie the king down instead."],
      ["Retreat to defend the queenside", "The blocked pawn structure gives the king time to enter on the sixth rank and attack from behind."],
    ],
  },
];

export const posPlans: PlanPosition[] = [
  {
    fen: "r1bqkb1r/pp1ppppp/2n2n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq - 1 5", move: "Nc3",
    choices: [
      ["Develop while defending e4", "The b1 knight protects e4 and adds pressure on d5. Both central pawns and pieces now work together."],
      ["Chase the c6 knight with a pawn", "A wing pawn move leaves the pawn on e4 under attack by the f6 knight."],
      ["Bring the queen out early", "There is a developing move that solves the problem without exposing the queen to a knight attack."],
    ],
  },
  {
    fen: "1r4k1/pp1b2pp/8/3p1p2/3P1P2/5N2/PP4PP/R5K1 w - - 0 1", move: "Ne5",
    choices: [
      ["Establish an outpost on e5", "The knight is supported by d4 and f4. Both enemy pawns that could chase it have already passed e5."],
      ["Attack the b-file instead", "The rook on b8 is already active. A central outpost is available without a file contest."],
      ["Exchange the knight for a pawn", "You can place the knight where no enemy pawn can drive it away. Keep that asset."],
    ],
  },
  {
    fen: "rn1q1rk1/pbppbppp/1p2p3/8/2PPn3/2N2NP1/PP2PPBP/R1BQ1RK1 w - - 7 8", move: "Qc2",
    choices: [
      ["Support c3 and pressure the central knight", "The queen on c2 protects the c3 knight and looks towards e4 along the diagonal through d3."],
      ["Launch a kingside pawn storm", "Both kings are on the same wing. Advancing the king’s cover ignores the pressure on c3."],
      ["Push the a-pawn two squares", "The struggle concerns c3 and e4. A move on the rim leaves both squares unchanged."],
    ],
  },
  {
    // Lichess 0819z
    fen: "1q5k/6p1/1pQ2n1p/1Pp5/2Bp4/3NpPb1/4P2P/2N3K1 b - - 0 33", move: "Bxh2+",
    choices: [
      ["Interrupt the positional plan with a check", "The bishop capture on h2 forces the king away. The queen then reaches g3 with the bishop’s support."],
      ["Improve the queenside pawns", "White’s queen is already active on c6. A forcing move on the other wing is available now."],
      ["Retreat the bishop to regroup", "The bishop is already next to a target. Look at how the queen on b8 supports it."],
    ],
  },
  {
    // Lichess 019vo
    fen: "8/5ppp/8/5KPP/5P2/5k2/8/8 w - - 1 42", move: "h6",
    choices: [
      ["Create a passer with a pawn sacrifice", "After h6 gxh6, gxh6 leaves an advanced passer. The king can support it from g5."],
      ["Retreat to protect every pawn", "The king is already close enough to escort a passer. A retreat gives Black time to approach."],
      ["Advance the f-pawn immediately", "Your king occupies f5. Break through with a different pawn while the king is active."],
    ],
  },
  {
    // Lichess 10HIL
    fen: "2r2rk1/ppqbb1pp/5p2/2PPpPP1/7P/2NPB2B/P7/R2Q1RK1 b - - 0 23", move: "Bxc5",
    choices: [
      ["Resolve the central tactics first", "The bishop takes on c5. After Qf3 the check on e3 allows Black to recover the knight on c3."],
      ["Wait for a better pawn structure", "The passed pawns are already advanced. Waiting lets White push further with tempo."],
      ["Move the rook away from c8", "That rook pressures the knight on c3. Keep the c-file available for the tactical exchanges."],
    ],
  },
  {
    // Lichess 1agmo
    fen: "rn1qk2r/1pb4p/4P1n1/pp4PQ/2Pp4/3P4/P7/RN2KB1R w KQkq - 0 20", move: "Qxg6+",
    choices: [
      ["Use checks to recover material", "The queen sacrifice draws the h-pawn away. After hxg6, Rxh8+ and Rxd8 recover the queen."],
      ["Preserve the queen at all costs", "The queen can buy an open h-file with check. Include the rook’s second capture in the calculation."],
      ["Advance the e-pawn straight away", "The knight and queen are active around the king. A forcing sequence on the h-file is available first."],
    ],
  },
];
