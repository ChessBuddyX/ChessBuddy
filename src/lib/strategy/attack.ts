import type { Study } from "./course";

export const attackStudies: Study[] = [
  // Beginner
  {
    id: "loose-target",
    title: "Spot an undefended piece",
    concept: "Scan for pieces far from their own pawns. Attack one with a developing move.",
    start: "rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3",
    line: "Nc3 Qa5 d4 Nf6 Nf3", branch: "Qd8 d4",
    replies: [
      "The queen stays active on the a5–e1 diagonal. Your c3 knight stands between her and your king.",
      "The queen has gone all the way home. You have a full move to build a pawn centre.",
    ],
    test: ["rnbqkbnr/ppp2ppp/3p4/8/3QP3/5N2/PPP2PPP/RNB1KB1R b KQkq - 0 4", "Nc6"],
    notes: [
      "The queen on d5 has ventured out alone. The knight develops while making her move again.",
      "The pawn takes space and opens the c1 bishop while Black’s queen is away from the centre.",
      "The knight reinforces d4. Three useful developing moves have cost Black time with the queen.",
      "A retreat all the way to d8 gives you the same chance to claim the centre.",
      "The exposed queen on d4 gives Black a developing move with tempo.",
    ],
  },
  {
    id: "aim-at-h7",
    start: "r1bq1rk1/ppp2ppp/2n1p3/3p4/3P4/2PB4/PP3PPP/R1BQ1RK1 w - - 0 1",
    line: "Qh5 a6 Qxh7#", branch: "g6 Qe2 Re8 Bf4",
    test: ["r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", "Qxf7#"],
    notes: [
      null,
      null,
      "The pawn on g6 cut the bishop’s diagonal. Save the queen and keep her near the centre.",
      "The rook aligned with your queen on the e-file. Developing the bishop also connects your rooks.",
      "The knight attacked the queen but forgot f7. The bishop guards your queen on the mating square.",
    ],
  },
  {
    // Lichess 001wr
    id: "set-up-a-fork",
    start: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 5 4",
    line: "Nxe4 Nxe4 d5 Bd3 dxe4", branch: "Bxf7+ Kxf7",
    test: ["r4rk1/p3ppbp/Pp1q1np1/3PpbB1/2B5/2N2P2/1PPQ2PP/3RR1K1 b - - 0 18", "Qc5+"],
    notes: [
      null,
      null,
      null,
      "The check has changed the order. Take the bishop before doing anything about e4.",
      "The queen checks along the diagonal and attacks the bishop on c4. Take it after the king moves.",
    ],
  },
  {
    // Lichess 009FP
    id: "trap-the-bishop",
    start: "r1bqkbnr/2p2ppp/p2p4/1p6/3QP3/1B6/PPP2PPP/RNB1K2R b KQkq - 0 8",
    line: "c5 Qe3 c4", branch: "Qd5 Be6 Qb7 c4",
    test: ["r1b1k1nr/ppp2pbp/3p1qp1/4p3/2BnP3/N2P2QP/PPP2PP1/R1B1K2R w KQkq - 0 10", "Bg5"],
    notes: [
      null,
      null,
      "The queen targets a8. Moving the bishop clears the back rank so your queen can defend the rook.",
      "The queen moved again. The c-pawn now traps the bishop on b3 just as in the first line.",
      "The bishop attacks the queen on f6. Her escape squares are covered and Qxg5 runs into Qxg5.",
    ],
  },
  // Intermediate
  {
    // Lichess 033ej, 00Bp0
    id: "deflect",
    title: "Remove the guard",
    concept: "Remove the piece that prevents a fork. Calculate the recapture before giving up the exchange.",
    start: "5k2/6pp/p5p1/1r2N3/1P5n/P1P2P2/5P1P/4R1K1 b - - 0 35",
    line: "Rxe5 Rxe5 Nxf3+ Kf1 Nxe5", branch: "Kf1 Nxf3",
    replies: [
      "The rook replaces the knight on e5. Look for a check that attacks the new occupant.",
      "The king moves off the back rank’s g-file. The f3 pawn still lost its knight defender.",
    ],
    test: ["1r2kr2/pp3p1p/2b1p3/4N3/2P1n3/1N1B4/P3KP1P/6R1 w - - 5 22", "Nxc6"],
    notes: [
      "The knight on e5 guards f3. Removing it invites the rook onto a square that a knight can fork.",
      "The check attacks the king and the rook that just captured on e5.",
      "Take the rook now that the king has moved. The intermediate check has won you time.",
      "White declined the exchange. The f3 pawn no longer has its knight defender.",
      "Eliminate the bishop on c6. After the pawn recaptures, the knight on e4 is loose.",
    ],
  },
  {
    // Lichess 003S3
    id: "break-the-pin",
    start: "r2qkbnr/ppp2ppp/2np4/4p2b/2B1P3/2N2N1P/PPPP1PP1/R1BQK2R w KQkq - 1 6",
    line: "Nxe5 Bxd1 Bxf7+ Ke7 Nd5#", branch: "dxe5 Qxh5",
    test: ["1r3k1r/pNqnppb1/6pn/2p3Np/7P/2P2Q2/PP3PP1/R1B1K2R w KQ - 3 16", "Ne6+"],
    notes: [
      null,
      null,
      null,
      "The pawn took your knight instead of your queen. The open diagonal lets the queen take the bishop on h5.",
      "The f7 pawn is pinned to its king. The knight can fork king and queen without being captured by that pawn.",
    ],
  },
  {
    // Lichess 009zS, 00f1Y
    id: "open-mask",
    title: "Discover an attack",
    concept: "When a piece blocks your rook, look for a way to move it with an attack on the queen.",
    start: "r3r1k1/1p3p1p/p1p3p1/8/6bP/Q3b1P1/PP2B3/R3K2R b KQ - 0 20",
    line: "Bxe2 Kxe2 Bc5+ Kf3 Bxa3", branch: "Rh2 Bc4",
    replies: [
      "The king moved onto the same file as your e8 rook. Only your bishop stands between them.",
      "White attacked the capturing bishop instead. Check the line from h2 through g2 and f2.",
    ],
    test: ["2r5/p2n1pkp/4p1p1/2Np4/1r6/1P1K1P1P/P3R1P1/2R5 w - - 6 37", "Nxe6+"],
    notes: [
      "The first bishop takes on e2 to draw the king onto the e-file behind the second bishop.",
      "The bishop leaves e3 with an attack on a3. The rook behind it gives check.",
      "White had to answer the discovered check, so the queen on a3 is lost.",
      "The king stayed on e1. Withdraw the bishop from e2, where the rook on h2 attacks it. From c4 it still controls the path through d3.",
      "The checking knight vacates c5, opening the c-file for the rook to take on c8.",
    ],
  },
  {
    id: "pawn-weakness",
    title: "Create a weakness",
    concept: "Push a pawn at the enemy shelter. Aim to force a concession before committing the heavy pieces.",
    start: "5rk1/pp2qpbp/6p1/4p3/4P2P/8/PPBQ1PP1/5RK1 w - - 0 1",
    line: "h5 gxh5 Bb3 Qh4 Qd5", branch: "g5 Rd1",
    replies: [
      "The g-pawn has left the king’s shelter. There are now two black pawns on the h-file.",
      "The g-pawn passed your pawn and left the wing closed. Look for another file.",
    ],
    test: ["r2q1rk1/pp1bppbp/2np1np1/8/2BNP3/2N1BP2/PPPQ2PP/R3K2R w KQ - 5 10", "h4"],
    notes: [
      "The pawn on h5 challenges g6. If Black takes it, the kingside cover splits.",
      "The bishop shifts to the open diagonal towards f7. Black still has two pawns on the h-file.",
      "The queen joins the bishop on the a2–g8 diagonal and puts pressure on the pawn on f7.",
      "Black closed the wing. Use the open d-file and delay further pawn moves.",
      "With the enemy king on g8, advance the h-pawn to make contact with g6.",
    ],
  },
  // Intermediate+
  {
    id: "battery",
    title: "Build a battery",
    concept: "Put the queen in front of a bishop on a shared diagonal. Look for a point next to the king that both can reach.",
    start: "2b2rk1/pp2qppp/8/8/8/8/PPBQ1PPP/5RK1 w - - 0 1",
    line: "Qd3 g6 Bb3 Be6 Qe3", branch: "a6 Qxh7#",
    replies: [
      "The pawn blocks the diagonal from d3. The bishop behind the queen needs another job.",
      "Black spent a move on the other wing. Check if h7 is still guarded.",
    ],
    test: ["4rrk1/pp3ppp/8/8/8/8/PP1R1PPP/4R1K1 w - - 0 1", "Red1"],
    notes: [
      "The queen and bishop now line up on h7. The queen belongs in front so she can deliver mate.",
      "The pawn blocks h7. The bishop finds another route towards the king along the b3–f7 diagonal.",
      "The bishop on e6 blocks the new route. The queen adds pressure to the blocking piece.",
      "Black ignored the original battery. The c2 bishop protects the queen on h7.",
      "Doubling on the d-file lets the rear rook support the one that will enter first.",
    ],
  },
  {
    // Lichess 01M7o, 0068B
    id: "overload",
    title: "Overload a defender",
    concept: "A rook tied to the back rank cannot also save its king from every check. Drive the king away from the rook.",
    start: "3r2r1/p3kp1p/2q1p3/2p2p2/5Q2/6N1/PPP3PP/3R2K1 w - - 2 22",
    line: "Qh4+ f6 Qxh7+ Kf8 Rxd8+", branch: "Kf8 Qxd8+",
    replies: [
      "The pawn interrupted the diagonal. The king still has to watch the rook on d8.",
      "The king left the rook on d8 behind. Check the diagonal from your queen to that rook.",
    ],
    test: ["r1q3k1/3nbppp/pp2p3/4B3/8/2N2Q2/PPPR1PPP/6K1 w - - 1 19", "Rxd7"],
    notes: [
      "The check pulls the king’s attention away from the rook on d8.",
      "The pawn on f6 has blocked one diagonal. Check again from h7 to drive the king further away.",
      "The king has abandoned d8. Take the rook with check before Black can reorganize.",
      "The king left d8 undefended immediately, so your queen can take the rook herself.",
      "The queen on c8 guards both the knight and a8. Taking the knight draws her away from the rook.",
    ],
  },
  {
    // Lichess 00IUW
    id: "clearance",
    title: "Clear the line",
    concept: "A piece can serve the attack by leaving a square or diagonal at just the right moment.",
    start: "5rk1/pp2qppp/8/8/4B3/8/PP3PPP/4R1K1 w - - 0 1",
    line: "Bxh7+ Kxh7 Rxe7 b6 Rxa7", branch: "Kh8 Rxe7",
    replies: [
      "The king accepted your bishop. Follow the white rook’s file now that the bishop has gone.",
      "The king declined the bishop. Your rook gained exactly the same open line.",
    ],
    test: ["8/2p1r1kp/5pp1/3P3r/4P3/2N1QbPq/PPP2R1P/5RK1 b - - 4 23", "Qxg3+"],
    notes: [
      "Moving the bishop with check clears the e-file. The queen is now exposed to the rook.",
      "The king took the bishop. Collect the much more valuable queen on e7.",
      "The rook can now sweep across the seventh rank and pick up a7.",
      "The king declined the sacrifice. The e-file is still open and the queen is still loose.",
      "The queen leaves the h-file with check. After hxg3 the rook can reach h1 for mate.",
    ],
  },
  {
    // Lichess 00DII, 00QnO
    id: "in-between",
    title: "Insert a forcing move",
    concept: "Before recapturing, check for a stronger threat. An intermediate check can change the terms of the exchange.",
    start: "2rr2k1/p5p1/1p5p/2pq1p1P/8/P4QR1/5PP1/4R1K1 w - - 0 32",
    line: "Re8+ Kf7 Qxd5+ Rxd5 Rxc8", branch: "Kh7 Qxd5",
    replies: [
      "The king went towards the centre and is vulnerable to a second check.",
      "The king chose the corner. The queen on d5 is still exposed.",
    ],
    test: ["1k1r1r2/pp4p1/6q1/2Qp4/5NP1/2P4p/PPN4P/R4R1K b - - 0 30", "Qe4+"],
    notes: [
      "Check before resolving the queen tension. The king must move first.",
      "Now take the queen with another check. Black must answer before saving the c8 rook.",
      "The rook on e8 can take its neighbour on c8. The order of checks made the extra material possible.",
      "The king moved to h7. The queen on d5 is still available.",
      "The queen check from e4 forces a king move before the rook collects the knight on f4.",
    ],
  },
  // Advanced
  {
    id: "pawn-storm",
    title: "Launch a pawn storm",
    concept: "With kings on opposite wings, use your outside pawn to open a file before the other side breaks through.",
    start: "2rq1rk1/pp1bppbp/3p1np1/4n3/3NP3/1BN1BP2/PPPQ2PP/2KR3R w - - 9 12",
    line: "h4 Nc4 Bxc4 Rxc4 g4", branch: "h5 Bh6",
    replies: [
      "The knight attacks your queen on d2. Decide which attacker can deal with it.",
      "The h-pawn locks the wing. Consider trading the bishop that protects the dark squares.",
    ],
    test: ["r1bq1rk1/pppnn1bp/3p4/3Pp1p1/2P1Pp2/2NN1P2/PP1BB1PP/2RQ1RK1 b - - 1 13", "h5"],
    notes: [
      "The kings are on opposite wings, so the h-pawn can advance without exposing your own king.",
      "The knight attacks the queen on d2. Remove it before restarting the pawn storm.",
      "The rook has taken the bishop. Your g-pawn can now support an advance on the kingside.",
      "Black stopped h5. Challenge the bishop that protects the dark squares instead.",
      "The centre is closed. The h-pawn advances to support the g-pawn’s push against the white king.",
    ],
  },
  {
    // Lichess 01e0v
    id: "open-file-attack",
    title: "Open a file against the king",
    concept: "Trade a wing pawn to remove cover. Count how many heavy pieces can use the resulting file.",
    start: "3q1rk1/1p1bppbp/p2p1np1/8/2rNP2P/P1N1BP2/1PPQ2P1/2KR3R w - - 0 15",
    line: "h5 Nxh5 g4 Nf6 g5", branch: "gxh5 Kb1",
    replies: [
      "The knight is exposed on the edge of the board. A pawn can chase it with tempo.",
      "The g-pawn took instead. Check the open c-file before pushing again.",
    ],
    test: ["1k1r1r2/2p5/pp3p2/3qn2p/B4np1/1RQ2N2/PP3B2/5R1K w - - 0 36", "Bxb6"],
    notes: [
      "The h-pawn makes contact with g6 and offers itself to expose the h-file.",
      "The knight accepted. Chasing it with the g-pawn clears the line for your rook.",
      "Drive the knight away from f6 before bringing the heavy pieces in.",
      "The g-pawn captured instead. Move the king off the c-file before continuing the attack.",
      "The bishop removes b6. After the c-pawn captures, the rook enters on b6 with check.",
    ],
  },
  {
    id: "rook-lift",
    title: "Lift a rook into play",
    concept: "The third rank can act as a bridge. Move a rook off its home rank to join the queen on the flank.",
    start: "5rk1/ppq2pp1/2p1b2p/7Q/8/2P4P/PPB2PP1/4R1K1 w - - 0 1",
    line: "Re3 Rd8 Rg3 Qf4 Bd3", branch: "Re8 Qe2",
    replies: [
      "The rook has left the f-file and is aiming down the d-file. Your third rank is clear.",
      "The opposing rook is now directly opposite yours. Check whether yours is protected.",
    ],
    test: ["2b2rk1/p2q1pp1/1p5p/7Q/8/3B4/1PP2PPP/R5K1 w - - 0 1", "Ra3"],
    notes: [
      "The third rank gives the rook a route to the kingside without disturbing the pawns in front of your king.",
      "The rook joins the queen near g7. Check the pin on the g-pawn before planning the next check.",
      "The queen on f4 is active. The bishop develops towards h7 and protects the line through e4.",
      "The rook has occupied the e-file. The queen supports your rook on e3 from behind.",
      "The a-pawn has gone. Use the third rank to bring the distant rook towards the king.",
    ],
  },
  {
    // Lichess 0KLkD, 1bTtR
    id: "king-in-centre",
    title: "Keep the king in the centre",
    concept: "Open the centre with tempo before the king can castle. Checks can buy time to bring more pieces into play.",
    start: "r1bqkb1r/pp1n3p/2n1p1p1/3pP1pQ/3P4/8/PPB2PPP/RNB1K2R w KQkq - 0 11",
    line: "Bxg6+ hxg6 Qxg6+ Ke7 Bxg5+", branch: "Ke7 Bxg5+",
    replies: [
      "The pawn that guarded h7 now sits on g6. Can another check keep the king in the centre?",
      "The king walked away, leaving a pawn beside the queen on d8 vulnerable to a bishop check.",
    ],
    test: ["r3r3/p1pnq1p1/3k1b1p/3P3P/2p1pP1N/8/PP1Q4/2K3R1 w - - 1 29", "Nf5+"],
    notes: [
      "The bishop breaks up the pawn screen with check while the king is still on e8.",
      "Recapture with check so the king must move before Black can develop.",
      "The bishop enters with check and adds pressure on the exposed king.",
      "The king stepped away immediately. Take the g5 pawn with another check.",
      "The knight checks from f5 and forces the king towards a queen check on a5.",
    ],
  },
  // Advanced+
  {
    id: "fianchetto",
    title: "Dismantle a fianchetto",
    concept: "Exchange the bishop that holds the squares around a castled king. Bring the queen in behind your bishop.",
    start: "2rq1rk1/p2bppbp/3p1np1/1p2n3/3NP3/1BN1BP2/PPPQ2PP/1K1R3R w - - 0 13",
    line: "Bh6 Bxh6 Qxh6 Qa5 Nde2", branch: "Nc4 Bxc4",
    replies: [
      "The dark-squared bishop has accepted your challenge. Which piece should replace it on h6?",
      "The knight comes to c4 with an attack on your queen. The exchange on h6 can wait.",
    ],
    test: ["2rq1rk1/pp1bppbp/3p1np1/n7/3NP3/1BN1BP2/PPPQ2PP/2KR3R w - - 9 12", "Bh6"],
    notes: [
      "The bishop confronts the defender on g7. Your queen is ready to replace it on h6.",
      "The queen lands beside the king on a dark square that the exchanged bishop used to guard.",
      "Black’s queen has moved to a5. The knight returns to e2 to cover c3 and keep the queen on h6.",
      "The knight hits the queen. Remove it with the bishop before resuming the attack.",
      "Even with a knight on a5, the d2 queen supports the exchange of dark-squared bishops on h6.",
    ],
  },
  {
    id: "pawn-hook",
    title: "Use a pawn hook",
    concept: "A pawn that has moved in front of the king gives you a point of contact. Attack it with the neighbouring pawn.",
    start: "2rq1rk1/1p1bppb1/p2p1np1/4n2p/3NP2P/1BN1BP2/PPPQ2P1/1K1R3R w - - 0 14",
    line: "g4 hxg4 h5 Nxh5 Bh6", branch: "Nc4 Bxc4",
    replies: [
      "The h-pawn was drawn away. Your own pawn can now use h5 to attack the shelter.",
      "The knight challenges d2. Count the attackers and defenders of your queen.",
    ],
    test: ["5rk1/pb2qpp1/1p5p/8/6PP/8/PPBQ1P2/5RK1 w - - 0 1", "g5"],
    notes: [
      "The h5 pawn gives you a target. Advancing the g-pawn forces a decision about the pawn structure.",
      "The capture cleared h5. Push the other pawn to renew contact with g6.",
      "The knight took on h5. Remove the g7 bishop so the exposed squares matter.",
      "The knight on c4 attacks the queen. Capture it before completing the pawn break.",
      "The pawn on h6 gives the g-pawn a point of contact. A capture opens lines near the king.",
    ],
  },
  {
    // Lichess 005wy, 023gY
    id: "race",
    title: "Race on opposite wings",
    concept: "Compare the number of moves each side needs to reach the king. Open a line with a sacrifice when a slow move loses the race.",
    start: "1r6/pp2kppQ/2n1p1n1/3p2P1/5P2/2PqP3/PP1N4/2KR3R b - - 4 27",
    line: "Nb4 cxb4 Rc8+ Nc4 Rxc4#", branch: "a3 Na2#",
    replies: [
      "The c-pawn left the king’s file. Consider which rook can use that file immediately.",
      "The pawn on a3 attacks the knight but vacates a square beside the king.",
    ],
    test: ["2kq3r/pp2np2/2b1p3/1N5p/3b1B2/8/PPP1QPPP/4R1K1 w - - 4 20", "Nd6+"],
    notes: [
      "The knight offers itself to draw the c3 pawn off the c-file and open a path to the king.",
      "The rook moves onto the newly opened file with check, giving White no time for a counterattack.",
      "Remove the last blocker on c4. The queen on d3 covers the escape route.",
      "White tried to chase the knight with a3. The knight reaches a2 with mate instead.",
      "The knight checks from d6. The bishop behind it can take the queen if she captures the knight.",
    ],
  },
  {
    // Lichess 00KNK, 005Bm
    id: "colour-complex",
    title: "Invade weakened colour squares",
    concept: "Trace a route through the squares the enemy bishop can no longer defend. Use forcing moves to stay on that colour.",
    start: "r3r1k1/p1p4p/3b4/6qN/4p3/1P1b1Q2/P2P1PP1/B5KR w - - 0 23",
    line: "Nf6+ Kf8 Nxh7+ Ke7 Bf6+", branch: "Kg7 Rxh7+",
    replies: [
      "The king moved away from the h-file. Look for a second check that keeps it moving.",
      "The king stepped onto the seventh rank. The rook has a target on the same rank.",
    ],
    test: ["4rk2/p4q2/1p3Q1b/8/1p5N/2P1p3/P3P3/2K5 w - - 1 44", "Ng6+"],
    notes: [
      "The first jump checks from f6 and forces the king off g8.",
      "The knight enters on h7 with check, drawing the king closer to the centre.",
      "The bishop joins the attack on the dark squares. The queen behind it supports f6.",
      "The king chose g7. The rook can take on h7 with check instead.",
      "The knight on g6 checks while the queen guards h8. The pinned queen cannot stop the attack.",
    ],
  },
  // Expert
  {
    // Lichess 02SQK, 00TJN
    id: "king-hunt",
    title: "Sacrifice to expose the king",
    concept: "Calculate where the king will stand after the sacrifice. Find a second attacker before committing.",
    start: "1r2r1k1/3nbp1p/p1q1p1p1/3pR2Q/3B4/3B4/PPP2PPP/R5K1 w - - 0 20",
    line: "Qxh7+ Kxh7 Rh5+ Kg8 Rh8#", branch: "Kf8 Qh8#",
    replies: [
      "The king is now on the edge. Look along the fifth rank for a rook lift.",
      "The king declined the queen. The bishop still controls the corner.",
    ],
    test: ["r3r1k1/pp3pB1/2q3pp/3R4/8/P4Q2/BP3PPP/1b4K1 w - - 0 24", "Qxf7+"],
    notes: [
      "The queen draws the king to h7. Calculate how the rook gets to the h-file before making this sacrifice.",
      "The rook checks along the open file. The d4 bishop controls h8.",
      "The bishop guards h8, so the rook delivers mate next to the king.",
      "The king declined. The queen reaches h8 herself with the same bishop behind her.",
      "The queen draws the king onto f7. The rook can then check across the seventh rank.",
    ],
  },
  {
    // Lichess 00UqU, 02nkx
    id: "switch",
    title: "Switch the attack",
    concept: "Draw the pieces to one wing, then look for a check or capture on the opposite side of the board.",
    start: "2k4r/2q3p1/p2rpn1p/8/1RQP4/2P1P3/1P4PP/R5K1 w - - 1 26",
    line: "Rxa6 Qxc4 Rxc4+ Kd7 Ra7+", branch: "Rxa6 Qxa6+",
    replies: [
      "The queen chose material on c4. Your other rook can capture it with tempo.",
      "The rook accepted the offer instead. The queen has a diagonal to a6.",
    ],
    test: ["6r1/pppk4/2n1q3/3P2rp/3P4/2P4P/PP2QRP1/RN4K1 b - - 0 24", "Rxg2+"],
    notes: [
      "The rook takes a6 beside the king. The b4 rook still supports your queen on c4.",
      "Recapturing with check forces Black to answer on the queenside.",
      "The other rook swings across the seventh rank with another check.",
      "The rook accepted the offer on a6. Your queen can recapture there with check.",
      "The check on g2 draws the rook away from the queen on e2.",
    ],
  },
  {
    // Lichess 01oma, 00rqm
    id: "missed-threat",
    title: "Punish a defensive slip",
    concept: "A defender can accidentally block the king. Work backwards from the squares the king needs to escape.",
    start: "r4q1k/1p4pp/1n2Q1pN/p3P3/Pbp1P3/8/1P2p1PP/5RK1 w - - 0 26",
    line: "Rxf8+ Rxf8 Qg8+ Rxg8 Nf7#", branch: "Bxf8 Qg8#",
    replies: [
      "The recapturing rook can still slide across to g8. How can you make it block that square?",
      "The bishop now blocks the rook on a8. That changes the value of the next queen check.",
    ],
    test: ["2r2r1k/7n/p6q/1p1nNb2/7P/3P2Q1/PPP2P2/1K4RR w - - 1 31", "Qg8+"],
    notes: [
      "Removing the queen on f8 forces a black piece onto a square its own king needs.",
      "The queen forces the rook onto g8. The knight will be the only attacker needed.",
      "The knight mates a king boxed in by its own rook and pawns.",
      "The bishop on f8 blocks the a8 rook. The queen can now mate directly on g8.",
      "The queen sacrifice forces the rook to g8, setting up a smothered mate.",
    ],
  },
  {
    // Lichess 016b0, 0048r
    id: "cash-in",
    title: "Know when to stop",
    concept: "An attack has done its job if you can safely simplify into a better position. Look for a sequence of forced exchanges.",
    start: "r5k1/p2Q1pp1/1p2P2p/2p5/P1Pp4/5q2/1P3PrP/3RRK2 w - - 1 32",
    line: "Qxf7+ Qxf7 exf7+ Kxf7 Kxg2", branch: "Kh8 Qxf3",
    replies: [
      "The black queen has landed on f7. Can the e-pawn take it with check?",
      "The king declined the exchange. Look down the f-file towards your king.",
    ],
    test: ["1r3k2/5PbQ/p2p4/1q1Pp1P1/8/3R4/2P1K3/8 w - - 1 33", "Qg8+"],
    notes: [
      "Offer the queens with check. The e6 pawn will make the next capture with tempo.",
      "The pawn recaptures with check. The king has no time to save the rook on g2.",
      "The king can take the rook. The attack has turned into a material advantage.",
      "The king stepped aside. Capture the enemy queen directly along the diagonal.",
      "A check on g8 forces the king away from the bishop on g7. Take the bishop instead of chasing the king.",
    ],
  },
  // Expert+
  {
    // Lichess 0eWnK, 0DJ8X
    id: "quiet-move",
    title: "Find the quiet move",
    concept: "When immediate checks fail, change the geometry of the attack with a move that threatens mate next turn.",
    start: "1rbq3k/ppN2Q1p/2n1p1p1/2p5/2p1P3/3P4/PPP3PP/5R1K w - - 4 21",
    line: "Ne8 Qe7 Qf8+ Qxf8 Rxf8#", branch: "Qxe8 Qxe8+",
    replies: [
      "The queen can intercept a check on f8. Count how many times you can attack that square.",
      "The knight was taken. The enemy queen now stands on the back rank.",
    ],
    test: ["1r3rk1/p5bp/2ppb1p1/8/2P2q2/1P1QN3/P3PP1P/1RB2RK1 b - - 0 19", "Be5"],
    notes: [
      "The knight quietly occupies e8. It guards f6 and g7 and leaves the f-file clear for the rook.",
      "The queen on e7 can take on f8, but that places her in line with your rook.",
      "Recapturing on the open file finishes the attack. The knight still denies g7.",
      "The queen took the knight instead. Recapture on e8 with check.",
      "The bishop attacks the queen on f4 and points towards g7. Black has to deal with both threats.",
    ],
  },
  {
    // Lichess 0091A, 00C3O
    id: "initiative",
    title: "Hold the initiative",
    concept: "Use the threat of a new check to keep the opponent responding while your pieces move into place.",
    start: "5rk1/q4ppp/p3Pb2/3nN3/P2P4/7Q/1r4PP/1R3RK1 w - - 0 25",
    line: "exf7+ Rxf7 Qc8+ Rf8 Qe6+", branch: "Qxf7 Rxb2",
    replies: [
      "The rook left the back rank. How can the queen reach it with tempo?",
      "The queen has left a7. Check the threat against the rook on b2.",
    ],
    test: ["r2qkbnr/pp4pp/2p2p2/4n2b/2B1P3/2N2N2/PPP1Q1PP/R1B2RK1 b kq - 1 10", "Bxf3"],
    notes: [
      "The pawn captures with check. The rook must decide whether to leave the back rank.",
      "The queen crosses to c8 with check before the rook can retreat on its own terms.",
      "The queen returns to the diagonal with check. The exposed king is still dictating the rook’s moves.",
      "The queen took the pawn. Use the time to eliminate the invading rook on b2.",
      "Remove the knight on f3 to pull the g-pawn away and give the queen a check on d4.",
    ],
  },
  {
    // Lichess 01A5W, 00uL7
    id: "compensation",
    title: "Evaluate compensation",
    concept: "Look beyond the material count. Calculate whether forcing moves will recover enough material before the attack runs out.",
    start: "4r1k1/pp3p2/3p1Ppq/5P2/8/6RP/PP2rQ2/6RK w - - 3 40",
    line: "Rxg6+ fxg6 f7+ Kxf7 fxg6+", branch: "Qxg6 Qxa7",
    replies: [
      "The f-pawn has left its file. The two white pawns can advance with consecutive checks.",
      "The queen took the rook. White’s f6 pawn is still on the board.",
    ],
    test: ["4r1k1/p3qpp1/1bQ5/5p1p/1P5P/8/PBP2PP1/3R2K1 b - - 0 24", "Bxf2+"],
    notes: [
      "Bring the rook into contact with the king. The f-pawn must leave its file to capture it.",
      "The first passed pawn advances with check and drags the king onto f7.",
      "The second pawn captures with check. If the king goes to e7, the queen can recover the rook on e2 with check.",
      "Black used the queen to capture. Take a7 and keep the advanced f-pawn as a threat.",
      "The bishop draws the king out with check. The queen can keep checking until the rook on d1 falls.",
    ],
  },
  {
    // Lichess 00xHQ
    id: "convert",
    title: "Force a favourable ending",
    concept: "Threaten a forced trade before entering an ending. Check which piece will be left to stop the passed pawn.",
    start: "2q3k1/8/8/P2K4/4Q3/8/8/8 w - - 0 1",
    line: "Qe6+ Qxe6+ Kxe6 Kf8 a6", branch: "Kg7 Qxc8",
    replies: [
      "The queen exchange comes with check. Compare the kings’ distances to the a-pawn.",
      "The king declined the trade and abandoned the queen to a diagonal attack.",
    ],
    test: ["1r4k1/5p1p/3R2p1/1qN5/1r1Qp3/7P/5PPK/8 w - - 1 36", "Rd8+"],
    notes: [
      "The queen check offers a trade on a square the king protects. The a-pawn will be too fast in the ending.",
      "The king recaptures and blocks the enemy king’s route towards the a-file.",
      "The pawn needs just two more steps. The enemy king cannot get inside its square.",
      "Black declined the exchange and left the queen on c8 undefended.",
      "The rook check forces an exchange on d8. The queen can recapture with check and enter a favourable ending.",
    ],
  },
];
