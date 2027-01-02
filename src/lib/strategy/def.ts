import type { Study } from "./course";

export const defStudies: Study[] = [
  // Beginner
  {
    // Lichess 06zIZ, 04ri9
    id: "spot-danger",
    title: "Spot the threat",
    concept: "A knight check cannot be blocked. Before moving your king, look for the next check and plan an escape.",
    start: "r1b2rk1/p2pbpp1/2p4B/2q1P3/8/3B2Q1/nPP3PP/2KR3R w - - 0 16",
    line: "Kb1 Nc3+ bxc3 Rb8+ Kc1", branch: "Bg5 Qxg5",
    replies: [
      "The knight has followed your king with check. What can take it while preserving your rook?",
      "The bishop challenges your h6 bishop. Look along the g-file for an alternative to retreating.",
    ],
    test: ["6k1/p3B3/2b2bPQ/q1P5/8/P2rp3/8/5R1K w - - 0 40", "Kg1"],
    notes: [
      "The knight on a2 checks the king on c1. Step towards the corner, keeping the b2 pawn ready to take the knight if it checks again.",
      "The knight checked again. The b-pawn removes it, opening the b-file. Watch for a rook check.",
      "The rook controls the b-file, so return to c1 now that the knight has gone.",
      "The bishop landed on g5 instead. The queen can capture it along the g-file.",
      "The king escapes the bishop’s diagonal. If the passed pawn advances, the queen can reach h7 with mate.",
    ],
  },
  {
    id: "rescue",
    title: "Save a vulnerable piece",
    concept: "Count the attacks on the centre before expanding. Develop a piece that protects the threatened pawn.",
    start: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    line: "Nc6 Bb5 a6 Ba4 Nf6", branch: "Bc4 Nf6",
    replies: [
      "The bishop targets your defender on c6. Can a pawn make it choose between trading and retreating?",
      "The bishop eyes f7, but it is the only attacker there. You have time for development.",
    ],
    test: ["r1bqk2r/1pppbppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 4 6", "Re1"],
    notes: [
      "The knight on c6 protects e5 while developing. White can no longer win the pawn for free.",
      "The bishop is attacking your defender. Ask the bishop to declare its intentions with a pawn move.",
      "The bishop retreated. The other knight can now develop with pressure on e4.",
      "The bishop developed on c4. Attack e4 with the knight while keeping c6 protected by the b-pawn.",
      "The knight on f6 threatens e4. Put the rook behind the pawn before making another developing move.",
    ],
  },
  {
    // Lichess 02NaQ
    id: "shield-f7",
    start: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
    line: "g6 Qf3 Nf6", branch: "Qe2 Nd4 Qd1 b5",
    test: ["rnb1kbnr/pp1pq1pp/2p2p2/4N2Q/3PP3/8/PPP2PPP/RNB1KB1R b KQkq - 2 5", "g6"],
    notes: [
      null,
      null,
      "The queen no longer aims at f7. The knight can attack her on e2 from d4.",
      "The queen retreated. The pawn gains space with an attack on the c4 bishop.",
      "Block the check on the diagonal with the g-pawn. It attacks the queen at the same time.",
    ],
  },
  {
    // Lichess 03jgY
    id: "back-rank",
    start: "4r1k1/5ppp/1p6/8/2P5/8/1R3PPP/6K1 w - - 0 1",
    line: "h3 Re1+ Kh2", branch: "h6 Rxb6 Re1+ Kh2",
    test: ["r5k1/1pR4N/3p2n1/p2Ppr2/8/7P/1P1Q1P2/q3K1R1 w - - 1 25", "Rc1"],
    notes: [
      null,
      null,
      "Black spent a move on an escape square too. You can now take the b6 pawn safely.",
      "Use the exit on h2. Winning a pawn did not cost you the safety of your king.",
      "The rook on c1 closes the checking line. The queen on d2 is ready to recapture.",
    ],
  },
  // Intermediate
  {
    // Lichess 02Id6
    id: "interpose",
    title: "Block the line",
    concept: "A long-range check can be blocked. Develop a piece between the attacker and your king and look for a way to challenge the attacker.",
    start: "rnbqk2r/pppp1ppp/4pn2/8/1bPP4/5N2/PP2PPPP/RNBQKB1R w KQkq - 2 4",
    line: "Bd2 Bxd2+ Qxd2 d5 Nc3", branch: "Qe7 Qc2",
    replies: [
      "The bishop took your blocker with check. Recapture without disrupting the pawn structure.",
      "The queen supports the attacking bishop. The two bishops remain in contact.",
    ],
    test: ["r5nr/p1Nk1Qpp/1pn5/1Bb1p3/4P3/8/PPP3qP/R1BK3R b - - 0 13", "Ne7"],
    notes: [
      "The bishop blocks the diagonal and challenges the attacker. The queen behind it protects d2.",
      "Recapturing with the queen develops a piece without doubling any pawns.",
      "The knight can develop towards the centre and increase the pressure on d5.",
      "Black declined the trade. Move the queen to support the centre and free the back rank.",
      "The knight on e7 blocks the queen’s line on the seventh rank and can meet a queen invasion on f1.",
    ],
  },
  {
    // Lichess 02WmY, 01Uzs
    id: "exchange-attacker",
    title: "Trade the attacker",
    concept: "A piece deep in your camp can tie down an entire army. Remove it before trying to launch your own attack.",
    start: "r2qk2r/1p3pbp/p1npb1p1/3np3/4P3/2NB4/PPP2PPP/R1BQK2R w KQkq - 0 12",
    line: "exd5 Bxd5 Nxd5 Qa5+ Nc3", branch: "e4 Be2",
    replies: [
      "The bishop replaced the knight in the centre. Moving your own knight will open a checking diagonal.",
      "The pawn now attacks the bishop on d3. There is no bishop to recapture on d5.",
    ],
    test: ["rnbqk2r/ppp2ppp/3bp3/8/4n3/1BN5/PPPP2PP/R1BQK1NR w KQkq - 0 7", "Nxe4"],
    notes: [
      "The knight on d5 is an attacker you can remove with a pawn. Check what happens if the bishop takes back.",
      "The c3 knight removes the bishop, but leaving c3 opens the a5–e1 diagonal.",
      "Return the knight to c3. It blocks the check and stays protected by the pawn on b2.",
      "Black attacked the bishop instead of taking on d5. Retreat it out of the pawn’s reach.",
      "Remove the centralized knight. After Qh4+ your knight can return to f2 to block.",
    ],
  },
  {
    // Lichess 00veX
    id: "defend-with-tempo",
    start: "5rk1/ppp2ppp/3b4/8/7q/3Q4/PPP2PPP/4NRK1 w - - 0 1",
    line: "Nf3 Qh5 Re1", branch: "Qxh2+ Nxh2 Bxh2+ Kxh2",
    test: ["1r3rk1/p4p2/2p4p/2q1p1p1/4Pnb1/2PB1PB1/P1Q3PP/3R1RK1 w - - 1 19", "Bf2"],
    notes: [
      null,
      null,
      "The knight’s protection makes it safe to take the queen, even though the bishop will recapture.",
      "The king takes the bishop and the whole attack disappears. Count what Black sacrificed.",
      "The bishop attacks the queen on c5 and retreats from danger with tempo.",
    ],
  },
  {
    id: "disrupt-the-attack",
    start: "r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4",
    line: "d5 exd5 Na5", branch: "Bb5 Bg4 Be2 Bxe2",
    test: ["r1bqk2r/pppp1ppp/2n2n2/8/1bBPP3/5N2/PP1B1PPP/RN1QK2R b KQkq - 2 7", "Bxd2+"],
    notes: [
      null,
      null,
      "The bishop develops with a threat against the queen on d1. White has to respond before exploiting the pin on c6.",
      "White interposed the bishop on e2. Trade it off before dealing with the pin on c6.",
      "Capture the blocking bishop with check to interrupt White’s central advance.",
    ],
  },
  // Intermediate+
  {
    // Lichess 00VNr, 04V5S
    id: "double-threat",
    title: "Escape a double threat",
    concept: "Look for a move that saves a piece while creating a forcing threat of your own. Do the forcing work before retreating.",
    start: "5rk1/npp3p1/p3Rr1p/2b5/3N4/4B2P/PPP2PP1/R5K1 b - - 0 22",
    line: "Bxd4 Rxf6 Bxf6 Bxa7 b6", branch: "Bxd4 Rxe6",
    replies: [
      "White took on f6. Trace the diagonal back from your bishop on d4.",
      "White eliminated the bishop. The white rook has stayed on e6 within reach of your rook.",
    ],
    test: ["3qn1k1/1b3pb1/pN1P2pp/2p1p3/P7/2N4P/1PPQ1PP1/5BK1 b - - 0 23", "Qxb6"],
    notes: [
      "Taking the knight attacks the bishop on e3. Your own bishop now protects the attacked rook on f6.",
      "The rook on f6 looked lost, but the bishop can recapture it from d4.",
      "The bishop on a7 has limited exits. The b-pawn blocks its retreat along the a7–g1 diagonal.",
      "White recaptured the bishop instead. Take the exposed rook on e6 while the file is clear.",
      "Eliminate the loose knight first. The knight on e8 can still stop the passer by going to d6.",
    ],
  },
  {
    id: "unpin",
    title: "Pins and counter-pins",
    concept: "An enemy bishop pins your knight to the queen. Put another piece between them or pin the bishop to its own king.",
    start: "rn1qkbnr/ppp2ppp/3p4/4p3/3PP1b1/5N2/PPP2PPP/RNBQKB1R w KQkq - 1 4",
    line: "Be2 Nd7 O-O Ngf6 b3", branch: "Nc6 d5",
    replies: [
      "The knight supports e5 and the centre is stable. Finish bringing the king to safety.",
      "The knight on c6 gives you a chance to advance in the centre with tempo.",
    ],
    test: ["5rk1/5p1p/8/8/6b1/5N2/5P1P/3Q1R1K w - - 0 1", "Rg1"],
    notes: [
      "The bishop slips between your knight and queen. Moving the knight no longer costs the queen.",
      "Castling removes the king from the centre and brings the rook towards the e-file.",
      "The pin is gone. Prepare a second diagonal for the c1 bishop.",
      "The knight on c6 is a target. Advance the d-pawn with tempo and claim more space.",
      "The rook pins the bishop on g4 to the king on g8. It cannot capture your knight or queen while the king remains on that file.",
    ],
  },
  {
    // Lichess 02Smp, 00dwJ
    id: "indirect",
    title: "Defend indirectly",
    concept: "A piece can be safe without a defender if taking it loses more. Calculate the opponent’s forcing reply all the way through.",
    start: "2r2rk1/pb1nqpp1/1p5p/3N1B2/3Pn3/5N2/PPQ2PPP/2R2RK1 b - - 0 16",
    line: "Bxd5 Qxc8 Rxc8 Rxc8+ Nf8", branch: "Qb1 Nef6",
    replies: [
      "The queen took the rook on c8. Check the back rank all the way through the second exchange.",
      "The queen retreated to b1. Regroup the knight that is furthest from home.",
    ],
    test: ["2r5/2r3k1/p3b1pp/3pn3/3R4/4P1N1/PQ4PP/R1q3K1 w - - 8 33", "Rxc1"],
    notes: [
      "Take the advanced knight. The rook on c8 looks vulnerable but the second rook can recapture.",
      "The queen has committed to c8. Recapture, keeping the knight on d7 in reserve.",
      "The knight interposes on f8. Black has survived the sequence of checks after winning the queen.",
      "The queen retreated. The advanced e4 knight can regroup to f6 and reinforce the king.",
      "Capture the invading queen. After the rook recaptures, the knight can block on f1.",
    ],
  },
  {
    // Lichess 1fI81
    id: "deny-entry",
    title: "Deny an entry square",
    concept: "Control the landing square of an enemy rook. A distant guard can be as effective as contesting the entire file.",
    start: "3r2k1/pp3ppp/2p5/8/8/2P5/PP3PPP/R5K1 w - - 0 1",
    line: "Re1 Kf8 Kf1 Rd2 Re2", branch: "Rd2 Re8#",
    replies: [
      "The king stepped off the back rank’s g-file. Bring your own king closer to the entry squares.",
      "The rook has abandoned the back rank without making an escape square. Check the open e-file.",
    ],
    test: ["1k1r4/2p5/1B5p/nQ4p1/P7/2P4q/1P3P2/2K1R3 b - - 0 33", "cxb6"],
    notes: [
      "The rook covers d1 from the side. Black cannot invade with an uncontested back-rank check.",
      "Bring the king to f1 to guard e2 and support a rook challenge.",
      "The rook challenges the invader on the second rank. Your king can recapture on e2.",
      "Black entered on the second rank too early. The open e-file now leads to a back-rank mate.",
      "Remove the bishop and prepare to block the queen’s check on b7 with your knight.",
    ],
  },
  // Advanced
  {
    id: "prophylaxis",
    title: "Prevent the next move",
    concept: "Before expanding, find the opponent’s most useful developing move. Deny a pin before it costs you time.",
    start: "r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N2/PP1P1PPP/RNBQR1K1 w - - 1 9",
    line: "h3 Na5 Bc2 c5 d4", branch: "Nb8 d4",
    replies: [
      "The knight is attacking the bishop you want to keep. Find a retreat that preserves the diagonal to h7.",
      "Black is taking time to reposition a knight. Use the tempo to occupy the centre.",
    ],
    test: ["rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6", "a4"],
    notes: [
      "The pawn takes g4 away from the c8 bishop, so the f3 knight can support the centre without a pin.",
      "The bishop retreats while keeping an eye on h7 along the diagonal through d3.",
      "Now that the pin is prevented, the knight supports the central advance.",
      "Black is rerouting a knight. Occupy the centre before it returns to play.",
      "The a-pawn challenges Black’s plan of gaining queenside space with b5.",
    ],
  },
  {
    // Lichess 03lR8, 02HG7
    id: "sacrifice-defence",
    title: "Survive a sacrifice",
    concept: "After the attacker gives up material, calculate the checks before taking anything else. Look for an escape path.",
    start: "2r3k1/5pb1/p5pp/1p2p3/1B1rR3/P2nR2P/B4PP1/6K1 w - - 10 32",
    line: "Rxd4 exd4 Rxd3 Rc1+ Kh2", branch: "Rc1+ Kh2",
    replies: [
      "The capturing pawn has given up its central support. The advanced knight is still exposed.",
      "The rook has checked first. Find a safe square before dealing with the capture.",
    ],
    test: ["5r2/pk2q2p/2p1p3/4Qn2/1P6/8/P4PrP/2R2RK1 w - - 0 31", "Kxg2"],
    notes: [
      "One rook removes its opposite number. The pawn that recaptures will no longer protect d4 from e5.",
      "The second rook collects the knight that had penetrated to d3. Keep the h2 exit in mind.",
      "The h-pawn has already moved, so the king steps out of the rook check.",
      "Black checked before recapturing. Use the same escape square before reconsidering the exchanges.",
      "Take the invading rook. A knight check on h4 can be met by stepping to h1.",
    ],
  },
  {
    id: "shelter",
    title: "Preserve the pawn shelter",
    concept: "Keep a sound pawn shield around the king. Avoid unnecessary pawn moves when you can develop and castle instead.",
    start: "r1bqk2r/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N2/PP1P1PPP/RNBQR1K1 b kq - 0 8",
    line: "O-O h3 Na5 Bc2 c5", branch: "d4 Bg4",
    replies: [
      "The pawn has taken g4 away from the bishop. Think about the opposing bishop on b3 instead.",
      "The central pawns are in contact. Look for a pin on the knight supporting d4.",
    ],
    test: ["r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 6", "O-O"],
    notes: [
      "Castling puts the king behind three connected pawns. The rook reaches f8 without weakening the shelter.",
      "The knight attacks the b3 bishop. It is easier to defend the kingside if this diagonal is interrupted.",
      "The pawn supports the advanced knight and challenges d4 from the side.",
      "White opened the centre immediately. Pin the knight to the queen and increase the pressure on d4.",
      "Castling completes the king’s shelter and brings the rook into play while the centre is stable.",
    ],
  },
  {
    // Lichess 06AH0, 02ZlS
    id: "neutralize",
    title: "Take away the initiative",
    concept: "Meet a forcing threat with a forcing reply. Trade the pieces that can give the next check.",
    start: "4r1k1/pp3p1p/3p2p1/8/3n4/P2RN1q1/1P6/1B1Q2K1 w - - 1 34",
    line: "Ng2 Ne2+ Qxe2 Rxe2 Rxg3", branch: "Qxd3 Bxd3",
    replies: [
      "The knight checks and opens a path for the rook on e8. Calculate what happens if both queens disappear.",
      "The queen captured on d3. Follow the long diagonal from the bishop on b1.",
    ],
    test: ["2k3r1/pp1b1p2/2pp1q2/8/2BpP2P/2Q2nb1/PPP5/2K2R1R w - - 0 24", "Qxf3"],
    notes: [
      "The knight cuts the queen off from g1 and frees the rook on d3 to attack along the rank.",
      "Take the checking knight. The rook on d3 will be able to take the black queen once the e3 square is clear.",
      "Capture the queen before Black can move it. The dangerous checking pieces have been exchanged.",
      "The queen took the rook instead. The b1 bishop covers d3 and recaptures.",
      "Eliminate the knight next to your king. The queen can then handle the check on h6 by letting the king move to b1.",
    ],
  },
  // Advanced+
  {
    id: "cramped",
    title: "Defend a cramped position",
    concept: "Use a pawn break to challenge the centre. A well-timed exchange creates room for the pieces behind the pawns.",
    start: "r1b2rk1/1pq1bppp/p1nppn2/8/P2NPP2/2N1B3/1PP1B1PP/R2Q1R1K b - - 0 11",
    line: "d5 exd5 exd5 Bf3 Rd8", branch: "e5 Nd7",
    replies: [
      "The central exchange opens a file. Choose a recapture that keeps a pawn in the centre.",
      "White pushed past your pawn. The knight on f6 must find a new post.",
    ],
    test: ["rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPPN1PPP/R1BQKBNR b KQkq - 1 3", "c5"],
    notes: [
      "The d-pawn challenges e4 and claims space before the white pawns can move further forward.",
      "Recapture towards the centre, opening the e-file and clearing e6 for a bishop.",
      "The rook moves behind the d-pawn and contests the file opposite the queen.",
      "White closed the centre. The knight retreats to d7 where it can challenge e5 later.",
      "The c-pawn challenges d4. If the centre opens, your pieces will have more room to develop.",
    ],
  },
  {
    id: "give-back",
    title: "Return material for safety",
    concept: "Decline the invitation to hold every pawn. Returning the extra pawn can take the sting out of a lead in development.",
    start: "rnbqkbnr/pppp1ppp/8/8/4Pp2/5N2/PPPP2PP/RNBQKB1R b KQkq - 1 3",
    line: "d5 exd5 Nf6 Nc3 Nxd5", branch: "e5 g5",
    replies: [
      "The pawn on d5 can be attacked by a new piece. Develop while threatening to recover it.",
      "The e-pawn passed the d-pawn. The f4 pawn now needs another source of support.",
    ],
    test: ["rnbqkbnr/pppp1ppp/8/8/2B1P3/8/PB3PPP/RN1QK1NR b KQkq - 0 5", "d5"],
    notes: [
      "Return a central pawn to interrupt White’s development and clear the c8 bishop’s diagonal.",
      "Attack the advanced pawn with a developing move. Trying to keep the extra pawn would leave the king in the centre.",
      "The knight recovers the pawn and becomes active in the centre.",
      "The e-pawn advanced instead. The g-pawn supports f4 while the position is still closed.",
      "Challenge the bishops in the Danish Gambit with a central pawn return, opening lines for development.",
    ],
  },
  {
    id: "central-reply",
    title: "Meet a flank attack in the centre",
    concept: "A pawn storm takes time. Open the centre while the attacking king is still there.",
    start: "rnbqkb1r/pppp1ppp/5n2/4p3/4PP2/2N5/PPPP2PP/R1BQKBNR b KQkq - 0 3",
    line: "d5 fxe5 Nxe4 Nf3 Nc6", branch: "exd5 exf4",
    replies: [
      "White took on e5. The f-pawn can no longer support the pawn on e4.",
      "White took on d5. Your e5 pawn still has contact with f4.",
    ],
    test: ["rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b KQkq - 0 2", "d5"],
    notes: [
      "Hit e4 while the f-pawn is away from its usual defensive duties.",
      "The knight captures e4. White’s own e5 pawn gets in the way of the attack.",
      "The second knight develops with pressure on e5 and reinforces the central fight.",
      "The e-pawn took on d5. Capture the f-pawn and interrupt the kingside expansion.",
      "The immediate central counterattack challenges e4 before White can build up on the flank.",
    ],
  },
  {
    // Lichess 013Kj, 03mei
    id: "escape-route",
    title: "Evacuate the king",
    concept: "Leave a dangerous file before the heavy pieces arrive. Look for squares protected by pawns or a nearby rook.",
    start: "2r2rk1/pp3p2/4p3/3p2q1/3P4/P1N4Q/1PP5/1R4K1 w - - 0 31",
    line: "Kh1 Qg6 Rg1 Kg7 Rxg6+", branch: "Rc4 Rg1",
    replies: [
      "The queen moved along the g-file. Which rook can use the square your king just vacated?",
      "The rook went after the fourth rank. The black queen is still exposed on the g-file.",
    ],
    test: ["r1bkr3/ppp2ppp/8/8/8/4P1P1/PP1P1bBP/R1Bn1K1R w - - 1 12", "Ke2"],
    notes: [
      "Step out of the g-file. This leaves g1 available for a rook that can attack the queen.",
      "The rook gains time against the queen. Your king is safe beside it on h1.",
      "The queen stayed on the file. Take it with check, forcing the king to respond.",
      "The rook became active on c4. Use the g-file immediately to attack the queen.",
      "Leave the back rank through e2. If the bishop checks on g4, your bishop can block on f3.",
    ],
  },
  // Expert
  {
    // Lichess 0xxmT, 00xDW
    id: "exchange-sac",
    title: "Sacrifice to reduce danger",
    concept: "If the enemy can promote, compare the value of your rook with the cost of allowing a new queen. Count the pawns left afterwards.",
    start: "8/8/1r6/8/8/2K5/1P3k2/1R4q1 w - - 0 58",
    line: "Rxg1 Kxg1 b4 Kf2 Kc4", branch: "Rc6+ Kd4",
    replies: [
      "The rook is gone. Count how far the opposing king is from the b-pawn.",
      "Black delayed the capture to give a check. There is room to approach the checking rook.",
    ],
    test: ["7k/5Bp1/3p3p/8/4P1n1/r2r4/6PP/1R1R2K1 w - - 0 37", "Rxd3"],
    notes: [
      "The rook takes the queen even though it cannot survive. The pawn on b2 is now your remaining chance.",
      "Push two squares so the pawn can get beyond the reach of the king on g1.",
      "The king supports the passer from c4, keeping the race close.",
      "Black checked instead of taking the rook. Move towards the checking rook and keep your pawn protected by proximity.",
      "Exchange the invading rook on d3. The immediate threat matters more than keeping both rooks.",
    ],
  },
  {
    id: "perpetual",
    title: "Find perpetual check",
    concept: "When material is hopeless, look for two checking squares the king cannot escape. Check which pieces can block.",
    start: "5r1k/5p1p/1p6/p7/4Q3/8/7K/8 w - - 0 1",
    line: "Qe5+ Kg8 Qg5+ Kh8 Qf6+", branch: "f6 Qe7",
    replies: [
      "The king chose g8. Alternate between a file check and a diagonal check.",
      "The f-pawn blocked the check. Which square lets you keep attacking the back rank?",
    ],
    test: ["5r1k/2p2p1p/3p4/8/6Q1/8/8/7K w - - 0 1", "Qd4+"],
    notes: [
      "The queen checks along the diagonal and draws the king away from the corner.",
      "The next check runs up the g-file. The king must retreat to h8.",
      "The diagonal check restores the route to g5 after Kg8. Repeating the position can secure the draw.",
      "The pawn interrupted the diagonal. Attack the f8 rook from e7 while keeping checks available.",
      "Check along the long diagonal from d4. The rook advantage matters little if the king cannot escape repeated checks.",
    ],
  },
  {
    id: "fortress",
    title: "Build a fortress",
    concept: "Against a rook pawn and the wrong bishop, head for the promotion corner. The bishop cannot drive you out of it.",
    start: "8/8/6b1/p1k5/8/8/1K6/8 w - - 0 1",
    line: "Ka1 Kb4 Kb2 a4 Ka1", branch: "a4 Ka2",
    replies: [
      "The king is approaching the promotion corner. Stay close enough to return to a1.",
      "The pawn advanced without its king. Put your king directly in its path.",
    ],
    test: ["8/8/8/2b2k2/7p/8/6K1/8 w - - 0 1", "Kh1"],
    notes: [
      "The promotion corner is dark. The bishop on g6 only controls light squares, so it cannot evict your king.",
      "Stay next to the corner and prevent the invading king from advancing freely.",
      "Return to the corner. Black cannot cover a1 with the bishop and cannot force the king away with the pawn alone.",
      "The pawn advanced first. Block the route down the a-file while keeping a1 within reach.",
      "The bishop on c5 cannot control the light promotion square h1. Occupy that corner.",
    ],
  },
  {
    // Lichess 003aS, 00CMj
    id: "practical",
    title: "Create practical resistance",
    concept: "In a worse ending, a passed pawn can force the other side to spend time on defence. Make every tempo count.",
    start: "8/8/5k1p/6pP/1R4P1/1p2KP2/8/1r6 b - - 0 43",
    line: "b2 Rb6+ Ke5 f4+ gxf4+", branch: "Rc4 Re1+",
    replies: [
      "A rook check interrupts the promotion threat. Look for an active square within reach of the enemy pawns.",
      "The opposing rook has given you a tempo. Look for a check of your own.",
    ],
    test: ["7R/8/8/6p1/2p1p1k1/2Pb3p/P4K2/8 b - - 5 71", "e3+"],
    notes: [
      "The pawn is a step from promotion. White must use checks or get behind it immediately.",
      "The king comes forward instead of retreating towards another check.",
      "Capture with check. The king must respond before White can deal with the b-pawn.",
      "White moved the rook away. A check along the e-file forces another response.",
      "Push with check to draw the king away. The black king can then enter on g3.",
    ],
  },
  // Expert+
  {
    id: "stalemate",
    title: "Set a stalemate trap",
    concept: "Check whether the king would have any squares without your last piece. Offer that piece with check to force a draw.",
    start: "1k6/R7/8/8/8/8/5q2/7K w - - 0 1",
    line: "Ra8+ Kc7 Rc8+ Kd6 Rd8+", branch: "Kb7 Rb8+",
    replies: [
      "The king declined the rook. Keep offering it with check while the queen traps your king.",
      "The king stepped to b7. The queen still covers all three exits from h1.",
    ],
    test: ["2k4K/5q2/8/8/8/1R6/8/8 w - - 0 1", "Rb8+"],
    notes: [
      "The rook offers itself beside the king. If Kxa8, the queen covers g1, g2 and h2, leaving White stalemated.",
      "Black declined the rook. Offer it again on the same file as the king.",
      "Keep the rook beside the king. Taking it still leaves no legal move for White.",
      "The king went to b7. Follow it with a rook check on b8, renewing the stalemate offer.",
      "The queen controls every exit around h8. A rook check on b8 offers Black a stalemate if the king captures.",
    ],
  },
  {
    // Lichess 14epa, 00bFH
    id: "liquidate",
    title: "Trade into a drawn ending",
    concept: "Calculate beyond the rook exchange. Can your king reach an exposed piece in time to restore the material balance?",
    start: "3r4/3p1p2/pp1Rrkp1/7p/bPP1PN2/2P2P1P/3R2P1/6K1 b - - 5 34",
    line: "Rxd6 Rxd6+ Ke5 Rxb6 Kxf4", branch: "e5+ Kxe5",
    replies: [
      "The second rook recaptured with check. Compare a retreat with stepping towards the knight.",
      "White checked with a pawn instead. The rook can wait while you deal with e5.",
    ],
    test: ["4r1k1/1q3ppp/3B1n2/p2P4/8/PQ5P/5PPN/1R4K1 b - - 0 27", "Re1+"],
    notes: [
      "Exchange the advanced rook. White has a second rook, so calculate your king’s next move before trading.",
      "Step out of check towards the exposed knight on f4.",
      "Take the knight. The material balance after all the captures justifies the original exchange.",
      "White checked with the pawn before recapturing. The king can remove that pawn immediately.",
      "Give up the rook with check to draw the b1 rook away. The queen on b3 then falls.",
    ],
  },
  {
    id: "connected-passers",
    title: "Stop connected passers",
    concept: "Get a rook behind a passer. Check the enemy king away before trying to take the pawns.",
    start: "8/8/8/8/2k5/1pp5/4K3/5R2 w - - 0 1",
    line: "Rf4+ Kd5 Rb4 c2 Kd2", branch: "Kb5 Kd3",
    replies: [
      "The king retreated. Separate the two defensive jobs between your king and rook.",
      "The king went towards the b-file. The other pawn has lost its support from the king.",
    ],
    test: ["8/1R6/8/8/3k4/3pp3/6K1/8 w - - 0 1", "Kf3"],
    notes: [
      "The rook checks from the side and keeps the king away from the promotion squares.",
      "The rook gets behind the b-pawn. Your own king can take responsibility for the other passer.",
      "The king controls c1. If the c-pawn promotes, the king can take the new queen.",
      "Black went towards the b-file. Bring your king to d3 to attack c3 while the rook stays active.",
      "Bring the king towards the e-pawn. The rook alone cannot stop both pawns from the side.",
    ],
  },
  {
    id: "active-defence",
    title: "Active or passive defence",
    concept: "Compare checking from the side with waiting on the back rank. Keep enough distance that the king cannot chase the rook.",
    start: "8/8/8/8/3kp3/8/8/R5K1 w - - 0 1",
    line: "Ra4+ Kd3 Ra3+ Ke2 Kg2", branch: "Ke5 Ra8",
    replies: [
      "The king moved to the next rank. Follow it with a check from the same safe distance.",
      "The king moved behind the pawn. Look for a long-distance rook manoeuvre.",
    ],
    test: ["8/8/8/8/5k2/4p3/R7/6K1 w - - 0 1", "Ra4+"],
    notes: [
      "The rook checks at a safe distance. The king cannot attack it in a single step.",
      "Follow the king down one rank. Keeping the checks distant preserves room for the rook.",
      "Bring your own king towards the pawn now that the opponent’s king has left the fourth rank.",
      "The king stayed close to its pawn. Switch to checking from behind using the eighth rank.",
      "Use a side check before the pawn gets closer to promotion. Keep the rook out of reach.",
    ],
  },
];
