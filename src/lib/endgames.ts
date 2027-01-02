export const endgameTracks = ["pawns", "knights", "bishops", "rooks", "queens", "mixed"] as const;
export type EndgameTrack = typeof endgameTracks[number];
export const endgameLevels = ["Basic", "Intermediate", "Advanced", "Expert"] as const;

type EndgameStudy = {
  id: string; title: string; track: EndgameTrack; level: typeof endgameLevels[number]; goal: "Win" | "Draw";
  start: string; opening: string; plan: string; mistake: string;
  steps: [move: string, reply: string | null, prompt: string, explanation: string][];
};

// The opening leads into the lesson. Only the learner's moves receive progress IDs.
// Each example line preserves the starting win or draw in the Syzygy WDL tables.
export const endgameStudies: EndgameStudy[] = [
  {
    id: "rook-underpromotion", title: "A queen too many", track: "pawns", level: "Expert", goal: "Win",
    start: "k7/2P5/2K5/8/8/8/8/8 b - - 0 36", opening: "a8a7",
    plan: "Count the king’s exits before you promote. A rook can keep a winning check available.",
    mistake: "Queening controls a6 and stalemates the king.",
    steps: [
      ["c7c8r", "a7a6", "Promote without closing every exit.", "A rook leaves a6 free. A queen would cover a6 as well as the eighth rank, leaving Black without a legal move."],
      ["c8a8", null, "Finish along the a-file.", "The rook checks from a8. Your king covers b5, b6 and b7, and the rook also controls a5 and a7."],
    ],
  },
  {
    id: "pawn-counterrace", title: "Queen with tempo", track: "pawns", level: "Expert", goal: "Draw",
    start: "8/8/K6P/3k1P2/8/5p2/8/8 w - - 0 36", opening: "h6h7",
    plan: "Race the h-pawn. Look for a promotion with check and a way to remove the extra pawn.",
    mistake: "Chasing the h-pawn with your king loses the chance to promote.",
    steps: [
      ["f3f2", "h7h8q", "Run your most advanced pawn.", "The pawn on f2 is ready to queen. White promotes first, but your promotion comes with check."],
      ["f2f1q", "a6b6", "Answer the promotion with a check.", "The diagonal from f1 to a6 forces White to move the king. That buys time to target f5."],
      ["f1f5", "h8g8", "Eliminate White’s remaining pawn.", "With both pawns gone, you can look for a queen exchange to secure the draw."],
      ["f5e6", "g8e6", "Block the check and give one of your own.", "The queen on e6 blocks the g8–d5 diagonal and checks the king on b6. Your king can recapture."],
      ["d5e6", null, "Complete the queen trade.", "Both kings are alone. The earlier check on promotion made this exchange possible."],
    ],
  },
  {
    id: "knight-escort", title: "Clear a path for the pawn", track: "knights", level: "Basic", goal: "Win",
    start: "8/1P6/k1K5/3N4/8/8/8/8 b - - 0 36", opening: "a6a7",
    plan: "Keep the king close to the pawn. Use the knight to take away the defending king’s approach squares.",
    mistake: "Pushing without protection can leave the new queen within reach of the king.",
    steps: [
      ["c6c7", "a7a6", "Take control of the promotion square.", "Kc7 guards both b7 and b8. The knight covers b6, so the king has to move away."],
      ["b7b8q", null, "Promote the protected pawn.", "Your king guards the queen on b8. In Try, keep the knight clear of the queen’s mating net."],
    ],
  },
  {
    id: "knight-corner", title: "Catch a corner promotion", track: "knights", level: "Basic", goal: "Draw",
    start: "1k6/7n/6P1/8/8/3K4/8/8 w - - 0 36", opening: "g6g7",
    plan: "A knight can guard the promotion square from two files away. Work backwards from g8.",
    mistake: "Attacking the pawn is too slow if the knight cannot reach its destination.",
    steps: [
      ["h7f6", "g7g8q", "Find a square that attacks g8.", "Nf6 covers g8 in time. You can take whatever White promotes to."],
      ["f6g8", null, "Remove the new queen.", "After the capture, a lone knight and king cannot mate the bare king. The game is drawn."],
    ],
  },
  {
    id: "knight-clearance", title: "Remove the blockader", track: "knights", level: "Intermediate", goal: "Win",
    start: "8/8/3P4/5N2/2k5/8/2n5/7K b - - 0 36", opening: "c4c5",
    plan: "Push the pawn to draw out the knight. Exchange the defender before the king can catch up.",
    mistake: "An early knight move gives the black king time to approach d6.",
    steps: [
      ["d6d7", "c2d4", "Bring the pawn within one step of promotion.", "The threat of d8 draws the knight to d4, where your own knight can take it."],
      ["f5d4", "c5d4", "Trade the two knights.", "The black king must spend a move taking back on d4 and is too far from d8."],
      ["d7d8q", null, "Promote with check.", "The queen controls the d-file. Black cannot take it or promote a pawn in reply."],
    ],
  },
  {
    id: "knight-check", title: "Check before the capture", track: "knights", level: "Intermediate", goal: "Draw",
    start: "8/8/8/2N5/8/2kp4/1n6/6K1 b - - 0 36", opening: "d3d2",
    plan: "Use a check to reach the one square from which your knight can catch the passer.",
    mistake: "A quiet knight move allows the pawn to queen immediately.",
    steps: [
      ["c5e4", "c3c2", "Check the king and attack the pawn.", "Ne4+ forks c3 and d2. The king must answer the check before Black can promote."],
      ["e4d2", "c2d2", "Give up the knight for the pawn.", "Once Black recaptures, the only piece left is a knight. Neither side has mating material."],
    ],
  },
  {
    id: "knight-unblock", title: "Two checks and a rook", track: "knights", level: "Advanced", goal: "Win",
    start: "8/8/8/8/8/2kn4/2p5/K1N5 w - - 0 36", opening: "a1a2",
    plan: "Remove the knight on c1, then vacate the promotion square with check. Count White’s legal moves before promoting.",
    mistake: "A queen on c1 would also cover a3 and leave the king stalemated.",
    steps: [
      ["d3c1", "a2a1", "Remove the piece blocking promotion.", "Nxc1+ eliminates the opposing knight but puts your own knight in the pawn’s way."],
      ["c1b3", "a1a2", "Clear c1 while checking the king.", "Nb3+ drives the king back to a2. Your pawn can promote, but White has very little room."],
      ["c2c1r", null, "Choose a promotion that leaves a3 free.", "The rook covers the first rank and leaves a3 open. With a queen on c1 the position would be stalemate."],
    ],
  },
  {
    id: "knight-route", title: "A knight’s return route", track: "knights", level: "Advanced", goal: "Draw",
    start: "5K2/8/8/4P3/8/2n3N1/5k2/8 w - - 0 36", opening: "e5e6",
    plan: "Find a route to guard e7 before the pawn gets there. Let your king handle the intervening check.",
    mistake: "Following the pawn from behind can leave the knight one jump short.",
    steps: [
      ["c3d5", "g3e4", "Bring the knight towards e7.", "Nd5 gives the knight direct access to e7. A check cannot remove that control."],
      ["f2e3", "e6e7", "Step away from the knight check.", "Ke3 gets out of check while leaving the knight on d5 ready to take the passer."],
      ["d5e7", "f8e7", "Take the pawn before it promotes.", "After the exchange on e7, White has only a knight. The remaining material cannot force or deliver mate."],
    ],
  },
  {
    id: "knight-decoy", title: "Guard the final jump", track: "knights", level: "Expert", goal: "Win",
    start: "5n1k/3N4/8/8/8/K2p4/8/8 w - - 0 36", opening: "d7b8",
    plan: "Push the pawn and use your knight to cover the moves that can stop it.",
    mistake: "Waiting on the first move lets the king get closer. Keep track of the knight’s checking squares.",
    steps: [
      ["d3d2", "b8c6", "Create an immediate promotion threat.", "Only d2 keeps the win. White’s knight rushes from b8 towards the promotion square."],
      ["f8e6", "c6a5", "Bring your knight to the centre.", "Ne6 prepares a jump to c5, where the knight can challenge a blockade."],
      ["e6c5", "a5b3", "Cover the approach to d1.", "From c5 you control b3. White’s next jump to b3 will attack the pawn on d2."],
      ["c5b3", "a3b3", "Remove the knight attacking the pawn.", "The king must spend a move on the recapture, giving the pawn time to queen."],
      ["d2d1q", null, "Promote with check.", "The queen checks along d1–c2–b3. The exchange removed the last obstacle to promotion."],
    ],
  },
  {
    id: "knight-reserve", title: "Hold the last barrier", track: "knights", level: "Expert", goal: "Draw",
    start: "8/6K1/8/8/6p1/2N5/8/3k2n1 b - - 0 36", opening: "d1d2",
    plan: "Use a checking jump to cover g3. Keep the knight on guard while your king spends the spare moves.",
    mistake: "Wandering with the knight can let the g-pawn slip past its last obstacle.",
    steps: [
      ["c3e4", "d2e1", "Give check while guarding g3.", "From e4 the knight attacks the king on d2 and the pawn’s next square on g3."],
      ["g7f8", "g1e2", "Keep the knight on its post.", "Kf8 is a waiting move. The knight still covers g3 even as the other knight approaches."],
      ["f8f7", "g4g3", "Bring the king one step closer.", "Kf7 keeps the knight in place. When the pawn moves to g3, it can be exchanged for the knight."],
      ["e4g3", "e2g3", "Remove Black’s last winning chance.", "Nxg3 eliminates the pawn. The recapture leaves only one knight against a bare king."],
    ],
  },
  {
    id: "bishop-remove", title: "Clear the diagonal", track: "bishops", level: "Basic", goal: "Win",
    start: "8/8/3K4/8/3b4/8/2p3k1/B7 w - - 0 36", opening: "a1b2",
    plan: "Find the bishop that controls the promotion square and remove it with your own bishop.",
    mistake: "Promoting immediately lets the bishop capture the new queen.",
    steps: [
      ["d4b2", "d6d5", "Remove the defender of c1.", "The bishop on b2 guards c1. Taking it clears the way for a safe promotion."],
      ["c2c1q", null, "Promote on the c-file.", "The king is too far away to catch the queen. Keep your bishop coordinated with it."],
    ],
  },
  {
    id: "bishop-fork", title: "A diagonal rescue", track: "bishops", level: "Basic", goal: "Draw",
    start: "8/1B6/8/8/8/pk6/8/2K5 b - - 0 36", opening: "a3a2",
    plan: "A checking bishop can change diagonal with tempo. Look for a line through the king and pawn.",
    mistake: "A bishop move without check can give Black time to queen.",
    steps: [
      ["b7d5", "b3c3", "Find a check that also attacks the pawn.", "From d5 the bishop checks along c4 and b3. When the king moves, the line to a2 opens."],
      ["d5a2", null, "Take the passed pawn.", "The last pawn disappears. King and bishop alone cannot checkmate."],
    ],
  },
  {
    id: "right-bishop", title: "A bishop of the right colour", track: "bishops", level: "Intermediate", goal: "Win",
    start: "1k6/8/PK6/8/8/3B4/8/8 b - - 0 36", opening: "b8a8",
    plan: "The bishop can check on the promotion corner. Use its diagonal and let the pawn seal the last exit.",
    mistake: "Pushing a7 at once leaves Black stalemated. First give the king a move.",
    steps: [
      ["d3b5", "a8b8", "Prepare a check on the long diagonal.", "Bb5 puts the bishop one move from c6 and leaves b8 free for the black king."],
      ["a6a7", "b8a8", "Take b8 away with check.", "The pawn covers b8 and the king on b6 protects a7. The defender returns to a8."],
      ["b5c6", null, "Deliver mate on the colour of the corner.", "Bc6 checks along c6–b7–a8. The white king and pawn leave no escape squares."],
    ],
  },
  {
    id: "wrong-bishop", title: "The wrong bishop", track: "bishops", level: "Intermediate", goal: "Draw",
    start: "1k6/8/K7/8/P7/8/8/2B5 w - - 0 36", opening: "a4a5",
    plan: "A bishop that cannot control the rook pawn’s promotion square cannot drive your king from the corner.",
    mistake: "Leaving the back rank can allow the king to escort the pawn through.",
    steps: [
      ["b8a8", "a6b6", "Take the corner in front of the pawn.", "The bishop on c1 travels on dark squares. It can never check a king on light a8."],
      ["a8b8", "a5a6", "Stay on the back rank.", "Kb8 keeps the corner within reach. The bishop cannot prevent the return to a8."],
      ["b8a8", "a6a7", "Return to the corner.", "After a7, White’s own pawn blocks a7 and attacks b8. The white king covers b7, so Black is stalemated."],
    ],
  },
  {
    id: "bishop-pawn-wing", title: "The right exchange", track: "bishops", level: "Advanced", goal: "Win",
    start: "7K/7P/2B5/8/5k2/5b2/8/8 b - - 0 36", opening: "f3e4",
    plan: "Before exchanging bishops, compare both kings’ distances to the promotion square.",
    mistake: "Staying on h8 blocks your own pawn. Give it room without losing control of the corner.",
    steps: [
      ["c6e4", "f4e4", "Exchange the bishops.", "Bxe4 takes away the defender and draws the black king to e4, too far from h8."],
      ["h8g8", "e4d4", "Step out of the pawn’s way.", "Kg8 frees h8 while continuing to guard the promotion square."],
      ["h7h8q", null, "Promote with a diagonal check.", "The queen checks along h8–d4. Removing the defending bishop made promotion safe."],
    ],
  },
  {
    id: "bishop-king-route", title: "Meet the pawn with the king", track: "bishops", level: "Advanced", goal: "Draw",
    start: "8/8/6bP/8/5kBK/8/8/8 w - - 0 36", opening: "g4h5",
    plan: "Use the king to support a bishop exchange, then catch the remaining rook pawn.",
    mistake: "Abandoning the bishop without a recapture leaves White with an extra piece and a pawn.",
    steps: [
      ["f4f5", "h5g6", "Move the king closer to the bishop.", "Kf5 puts g6 within reach. White’s capture now gives your king a path to the pawn."],
      ["f5g6", "h4g4", "Recapture the bishop.", "The king on g6 attacks h6. White’s king is too far away to defend it."],
      ["g6h6", null, "Remove the last pawn.", "Both kings are alone. The bishop exchange gave you the tempo to arrive in time."],
    ],
  },
  {
    id: "bishop-distraction", title: "Break the blockade", track: "bishops", level: "Expert", goal: "Win",
    start: "8/4B3/4K3/8/5k2/1p6/b7/8 w - - 0 36", opening: "e6d7",
    plan: "Advance first. When the bishop covers the promotion square, deflect it or block it with check.",
    mistake: "Ignoring a long diagonal can cost the new queen.",
    steps: [
      ["b3b2", "e7d6", "Advance the b-pawn.", "The threat of promotion draws a check on d6. Keep track of the bishop’s route back to c5."],
      ["f4e4", "d6c5", "Move the king out of check.", "Ke4 steps off the d6–f4 diagonal. White now uses c5 to control b4 and d4."],
      ["a2e6", "d7e6", "Use a bishop check to gain a tempo.", "Be6+ drives the king away from the promotion area. The bishop can be given up because the pawn is ready."],
      ["b2b1q", null, "Promote the pawn.", "The new queen is beyond the bishop’s reach. Your earlier check won time to finish the race."],
    ],
  },
  {
    id: "bishop-retreat", title: "Defend from behind", track: "bishops", level: "Expert", goal: "Draw",
    start: "8/7k/5K2/B7/5p2/4b3/8/8 b - - 0 36", opening: "f4f3",
    plan: "Use your bishop to watch the promotion route. Let the checks help your king approach the pawn.",
    mistake: "A check from the wrong diagonal loses contact with the pawn.",
    steps: [
      ["a5e1", "e3d4", "Find a bishop move that guards f2.", "Be1 controls f2. The pawn has to cross that square before it can promote."],
      ["f6g5", "d4e3", "Evade the check and close in.", "Kg5 brings the king closer to f3 while the bishop continues to guard f2."],
      ["g5g4", "e3g1", "Move towards the pawn again.", "Kg4 steps off the bishop’s diagonal and attacks the pawn on f3."],
      ["g4f3", null, "Eliminate the passer.", "With the pawn gone, the bishops travel on the same colour and neither side can mate."],
    ],
  },
  {
    id: "rook-support", title: "Guard the last rank", track: "rooks", level: "Basic", goal: "Win",
    start: "2r5/8/8/8/8/3k2K1/4p3/8 w - - 0 36", opening: "g3f2",
    plan: "A rook can protect the promotion square from the side. Let it do the guarding while your king stays close to the pawn.",
    mistake: "An unprotected queen on e1 can be taken by the king on f2.",
    steps: [
      ["c8c1", "f2f3", "Use the rook to protect e1.", "From c1 the rook covers e1 along the first rank. The king cannot take a piece on that square."],
      ["e2e1q", null, "Promote on the protected square.", "The new queen and rook control the first rank. Use them together to drive the king to an edge."],
    ],
  },
  {
    id: "rook-block", title: "Meet a rook check", track: "rooks", level: "Basic", goal: "Draw",
    start: "8/4r3/8/8/7R/3K2k1/8/8 b - - 0 36", opening: "e7d7",
    plan: "Block with a protected rook. Look for a trade that leaves just the kings.",
    mistake: "Moving the king away can leave the rook on h4 loose. Check whether you can block first.",
    steps: [
      ["h4d4", "d7d4", "Block the check one square in front of your king.", "Rd4 invites a trade on a square defended by your king. Black takes with check."],
      ["d3d4", null, "Complete the exchange.", "Kxd4 leaves two kings. A protected interposition turned a check into a draw."],
    ],
  },
  {
    id: "rook-mating-net", title: "A rook instead of a queen", track: "rooks", level: "Intermediate", goal: "Win",
    start: "R7/5P1k/5K2/8/8/8/8/1r6 b - - 0 36", opening: "b1a1",
    plan: "Look for a mating net before promoting. The advanced pawn already controls two flight squares.",
    mistake: "An automatic promotion can miss a shorter finish. Count the exits the pawn covers right now.",
    steps: [
      ["a8a1", "h7h6", "Remove Black’s rook from the open file.", "Rxa1 leaves Black with no rook checks. The pawn still guards g8 and your king covers g7 and g6."],
      ["a1h1", null, "Check from a distance along the h-file.", "Rh1 seals the whole file. The king on f6 takes away g5, g6 and g7."],
    ],
  },
  {
    id: "rook-side-check", title: "Catch the pawn from the side", track: "rooks", level: "Intermediate", goal: "Draw",
    start: "5Rr1/8/2K5/8/1P6/8/8/k7 w - - 0 36", opening: "b4b5",
    plan: "Take the loose rook, then check from the side. Make the king stop protecting the pawn with tempo.",
    mistake: "A slow king move leaves the b-pawn two steps from promotion.",
    steps: [
      ["g8f8", "b5b6", "Eliminate the rook on the back rank.", "Rxf8 removes the rook. You still need to deal with the b-pawn because your king is far away."],
      ["f8f6", "c6b7", "Check along the pawn’s rank.", "Rf6+ attacks the king on c6, which stands between your rook and the pawn on b6."],
      ["f6b6", "b7b6", "Give up the rook for the passer.", "After Kxb6 only kings remain. The side check bought time to catch the pawn."],
    ],
  },
  {
    id: "rook-promotion", title: "Block the eighth rank", track: "rooks", level: "Advanced", goal: "Win",
    start: "8/P7/8/5R1K/8/8/4r3/1k6 b - - 0 36", opening: "e2e8",
    plan: "Use a check to get your rook onto the b-file. Then block the defending rook beside your pawn.",
    mistake: "An immediate promotion allows Rxa8. Repeated checks alone can leave the pawn stranded.",
    steps: [
      ["f5b5", "b1c2", "Gain time with a check on the b-file.", "Rb5+ improves the rook with check. Black cannot use this move to reposition the rook on e8."],
      ["b5b8", "e8b8", "Cut off the defender’s view of a8.", "Rb8 blocks the eighth rank. If Black takes, your pawn can capture away from the a-file."],
      ["a7b8q", null, "Promote by capturing the rook.", "axb8=Q removes the last defender. A straight push would let Black take your new queen."],
    ],
  },
  {
    id: "philidor", title: "Philidor defence", track: "rooks", level: "Advanced", goal: "Draw",
    start: "3k4/R7/7r/4K3/3P4/8/8/8 w - - 0 36", opening: "d4d5",
    plan: "Keep the white king off the sixth rank until the pawn advances. Switch to checks from behind when it can no longer shelter the king.",
    mistake: "Going behind the pawn before it advances can let the king reach the sixth rank safely.",
    steps: [
      ["h6b6", "d5d6", "Keep the barrier on the sixth rank.", "Rb6 keeps the king out. The d-pawn advances into the rank you control."],
      ["b6b1", "e5e6", "Switch to the back of the board.", "Rb1 prepares to check from a distance. The pawn on d6 cannot shield its king from below."],
      ["b1e1", "e6d5", "Check from behind on the e-file.", "Re1+ forces the king to leave the e-file. The pawn cannot move while White is in check."],
      ["e1d1", "d5e6", "Follow the king to the d-file.", "Rd1+ drives the king away from the pawn’s rear. Your rook has plenty of checking distance."],
      ["d1e1", "e6d5", "Repeat the check from the e-file.", "The king has returned to e6. Checking again prevents progress without abandoning the back rank."],
      ["e1d1", "d5e6", "Keep following the king.", "The same position after Rd1+ has appeared twice. Your king still guards d7."],
      ["d1e1", null, "Complete the repetition.", "The position after Re1+ has occurred three times with White to move. This line ends in a draw."],
    ],
  },
  {
    id: "lucena", title: "Lucena bridge", track: "rooks", level: "Expert", goal: "Win",
    start: "4K3/4P3/7k/8/8/8/7r/R7 b - - 0 36", opening: "h6g7",
    plan: "Drive the defending king away, lift your rook to the fourth rank and walk down towards it. Block a check with the rook when your king can protect it.",
    mistake: "Without the rook lift, the defending rook can keep checking the exposed king from behind.",
    steps: [
      ["a1g1", "g7h7", "Drive the king away along the g-file.", "Rg1+ separates the king from the pawn. In this line Black heads towards h7."],
      ["g1g4", "h2h1", "Prepare a future block on the fourth rank.", "Rg4 places the rook where it can slide across to e4. Keep that square in mind."],
      ["e8d7", "h1d1", "Step out on the far side of the pawn.", "Kd7 frees e8 and keeps the pawn protected. Black begins checking from behind."],
      ["d7e6", "d1e1", "Move diagonally back towards the bridge.", "Ke6 keeps e7 defended and brings your king closer to the fourth rank."],
      ["e6f6", "e1f1", "Sidestep towards the f-file.", "Kf6 still guards e7. The king is now one move from the square that supports the block."],
      ["f6e5", "f1e1", "Step onto the fifth rank.", "Ke5 controls e4. When the next check comes, your rook can safely interpose."],
      ["g4e4", "e1e4", "Build the bridge.", "Re4 stops the check. The king protects the blocking rook, so an exchange leaves a winning pawn ending."],
      ["e5e4", "h7g7", "Recapture with your king.", "Black has no rook left to check from behind. Your pawn is already on the seventh rank."],
      ["e7e8q", null, "Complete the promotion.", "The bridge gave the king shelter long enough for the pawn to queen. In Try, convert the queen advantage to mate."],
    ],
  },
  {
    id: "rook-distance", title: "Side checks against a rook pawn", track: "rooks", level: "Expert", goal: "Draw",
    start: "RK6/6k1/P4r2/8/8/8/8/8 w - - 0 36", opening: "b8a7",
    plan: "White’s rook blocks its own pawn. Keep checking from the side while the king stays exposed.",
    mistake: "Approaching too closely with the rook gives the king a chance to attack it.",
    steps: [
      ["f6f7", "a7b6", "Check from the seventh rank.", "Rf7+ moves the king out from under the rook on a8. Keep your rook on the distant f-file."],
      ["f7f6", "b6b5", "Follow on the sixth rank.", "Rf6+ checks from four files away. White has to answer before freeing the a-pawn."],
      ["f6f5", "b5b6", "Check once more on the fifth rank.", "Rf5+ keeps the king exposed. Black still has space to retreat if the king approaches."],
      ["f5f6", "b6b5", "Return to the sixth rank.", "The same position has appeared twice. The rook on a8 still blocks promotion."],
      ["f6f5", "b5b6", "Repeat the fifth-rank check.", "The white king has returned to b5. Following it keeps the a-pawn from advancing."],
      ["f5f6", null, "Secure the third occurrence.", "Rf6+ repeats the position with White to move for a third time. The game is drawn."],
    ],
  },
  {
    id: "queen-edge", title: "Seal the edge", track: "queens", level: "Basic", goal: "Win",
    start: "8/8/8/1Q6/8/4q3/8/5K1k b - - 0 36", opening: "e3e4",
    plan: "Use a long check to force the queen to block. Let your king handle the escape squares.",
    mistake: "A check that lets the enemy king run into the centre gives up the mating net.",
    steps: [
      ["b5h5", "e4h4", "Check down the h-file.", "Qh5+ leaves only a queen block. Your king controls g1 and g2."],
      ["h5h4", null, "Take the blocking queen.", "Qxh4 checks along the h-file. With both escapes guarded by your king, this is mate."],
    ],
  },
  {
    id: "queen-rook-pawn", title: "Shelter beside a rook pawn", track: "queens", level: "Basic", goal: "Draw",
    start: "5K2/8/8/8/1Q6/8/p7/k7 w - - 0 36", opening: "b4c3",
    plan: "Stay beside the a-pawn. The queen can check you, but its king is too far away to help.",
    mistake: "Straying from the corner may allow the queen to capture the pawn and win.",
    steps: [
      ["a1b1", "c3b3", "Escape the diagonal while guarding the pawn.", "Kb1 steps away from the c3–a1 diagonal and keeps a2 protected."],
      ["b1a1", "b3c3", "Retreat into the corner.", "Ka1 stays next to the pawn. White cannot use the checks to bring the king closer."],
      ["a1b1", "c3b3", "Return to the square beside the pawn.", "Kb1 is safe again. Watch the checking queen return to b3."],
      ["b1a1", "b3c3", "Return to the corner one last time.", "After Qc3+ the same position has occurred three times. The repeated checks secure a draw."],
    ],
  },
  {
    id: "queen-king-net", title: "Drive the king to the edge", track: "queens", level: "Intermediate", goal: "Win",
    start: "8/8/2K2k2/P7/7q/8/8/5Q2 b - - 0 36", opening: "f6e7",
    plan: "Use your king to deny exits on the seventh rank. Change the angle of the checks until you can mate with support.",
    mistake: "Allowing the opposing queen a free check can end your attack.",
    steps: [
      ["f1e2", "e7d8", "Check up the e-file.", "Qe2+ sends Black towards the edge. Your king already controls d7."],
      ["e2d1", "d8c8", "Change files to follow the king.", "Qd1+ forces another response. Your king covers b7, c7 and d7."],
      ["d1d7", "c8b8", "Check from a protected square on the seventh rank.", "Qd7+ takes away d8. The black king retreats to b8."],
      ["d7b7", null, "Mate with the queen beside the king.", "The queen on b7 controls a8 and c8. Your king protects it from capture."],
    ],
  },
  {
    id: "queen-cross-check", title: "Defend with a cross-check", track: "queens", level: "Intermediate", goal: "Draw",
    start: "8/1Q6/3P4/8/8/4k3/8/2K2q2 w - - 0 36", opening: "c1b2",
    plan: "Find a check that also targets the pawn. When the queen checks you back, look for a block that checks in return.",
    mistake: "Answering every check with a king move can let the opponent keep the extra pawn.",
    steps: [
      ["f1f6", "b2b1", "Check the king and attack d6.", "Qf6+ checks along the diagonal towards b2. Your queen also attacks d6 along the sixth rank."],
      ["f6d6", "b7b3", "Remove the pawn.", "The last pawn is gone. Now look for a way to trade queens if White checks."],
      ["d6d3", "b3d3", "Block the check with a check of your own.", "Qd3+ interposes on the third rank and checks the king on b1 along the diagonal."],
      ["e3d3", null, "Recapture the queen.", "Kxd3 leaves bare kings. The cross-check made the exchange possible."],
    ],
  },
  {
    id: "queen-passers", title: "Force a winning trade", track: "queens", level: "Advanced", goal: "Win",
    start: "8/8/2k5/7q/8/2p5/5Q2/K7 w - - 0 36", opening: "a1b1",
    plan: "Give consecutive checks to put your queen on a square where the pawn can recapture and advance.",
    mistake: "Pushing first can leave the pawn exposed to checks and a blockade.",
    steps: [
      ["h5d1", "b1a2", "Force the king towards the a-file.", "Qd1+ puts the white king on a2 in this line. A second check will line up both queens."],
      ["d1d2", "f2d2", "Offer the queen on a protected square with check.", "Qd2+ checks across the second rank. White can take the queen, but the c-pawn is ready to recapture."],
      ["c3d2", "a2a3", "Recapture towards the centre.", "The pawn reaches d2. White’s king cannot get to the promotion square in one move."],
      ["d2d1q", null, "Finish the pawn race.", "The queen trade left the king too far away. Now use the queen and king to finish the win in Try."],
    ],
  },
  {
    id: "queen-bishop-pawn", title: "The stalemate corner", track: "queens", level: "Advanced", goal: "Draw",
    start: "7K/q4P2/8/8/8/8/8/2k5 b - - 0 36", opening: "a7b6",
    plan: "A bishop pawn one step from promotion can draw against a queen. Use the nearby corner to create a stalemate threat.",
    mistake: "Standing directly in front of the pawn gives the queen time to bring its king closer.",
    steps: [
      ["h8g8", "b6g6", "Protect f7 while leaving the corner available.", "Kg8 threatens promotion. Black checks on g6 to drive you away from the pawn."],
      ["g8h8", "g6f7", "Leave the pawn undefended on purpose.", "Kh8 is the key. After Qxf7, the queen covers g7, g8 and h7 without giving check. White is stalemated."],
    ],
  },
  {
    id: "queen-screen", title: "Shelter from checks", track: "queens", level: "Expert", goal: "Win",
    start: "8/8/K7/8/8/Q7/5kp1/5q2 w - - 0 36", opening: "a6a7",
    plan: "Move the queen off the promotion square while keeping it close enough to shield your king from checks.",
    mistake: "A long queen retreat can leave the king exposed to repeated checks from behind.",
    steps: [
      ["f1e2", "a3f8", "Free the promotion square and prepare a block.", "Qe2 leaves g1 available. The queen can now slide to f3 if White checks down the f-file."],
      ["e2f3", "f8f3", "Shield the king with a protected queen.", "Qf3 blocks the check. Your king on f2 is ready to recapture."],
      ["f2f3", "a7b8", "Take back with the king.", "Kxf3 leaves the white king too far away to stop the pawn."],
      ["g2g1q", null, "Complete the promotion.", "Black has a queen again. The exchange removed White’s source of perpetual checks."],
    ],
  },
  {
    id: "queen-home", title: "Count before exchanging", track: "queens", level: "Expert", goal: "Draw",
    start: "8/8/1qk5/8/2p2K2/8/8/7Q b - - 0 36", opening: "c6c5",
    plan: "Check along a diagonal through the king and queen. Calculate whether your king can reach the c-pawn before you trade.",
    mistake: "Winning the queen exchange only helps if your king can still stop the pawn.",
    steps: [
      ["h1g1", "c5b5", "Line up king and queen with check.", "Qg1+ checks through c5 towards b6. Black’s king moves off the diagonal."],
      ["g1b6", "b5b6", "Trade the queens.", "The black king recaptures on b6. You have just enough time to bring your king to the pawn."],
      ["f4e3", "b6a6", "Approach the passer diagonally.", "Ke3 shortens the distance to c3 and keeps the pawn inside your king’s reach."],
      ["e3d4", "a6b6", "Take the central route.", "Kd4 attacks the pawn on c4. The opposing king cannot defend it from b6."],
      ["d4c4", null, "Finish the race.", "Kxc4 leaves bare kings. The queen exchange worked because you counted the king moves first."],
    ],
  },
  {
    id: "rook-bishop-pawn", title: "Give up the rook", track: "mixed", level: "Basic", goal: "Win",
    start: "8/8/8/8/8/6r1/KpB5/4k3 w - - 0 36", opening: "c2b3",
    plan: "Compare the value of your rook with the queen you can make. Remove the bishop before promoting.",
    mistake: "Moving the rook to safety gives the bishop time to attack the pawn.",
    steps: [
      ["g3b3", "a2b3", "Capture the bishop beside your passer.", "Rxb3 takes away the bishop and draws the king to b3. The pawn needs just one more move."],
      ["b2b1q", null, "Promote with check.", "The queen on b1 checks along the b-file. Sacrificing the rook left a winning queen ending."],
    ],
  },
  {
    id: "knight-rook-fork", title: "Fork the rook", track: "mixed", level: "Basic", goal: "Draw",
    start: "8/8/4k3/1r6/N7/8/6K1/8 b - - 0 36", opening: "e6d5",
    plan: "A knight can rescue a rook ending by attacking two targets at once. Start with a check.",
    mistake: "A quiet knight move may give the rook time to escape.",
    steps: [
      ["a4c3", "d5d4", "Check the king and attack the rook.", "Nc3+ attacks d5 and b5. The king has to move first."],
      ["c3b5", null, "Take the rook.", "Nxb5+ leaves a knight against a bare king. The position is drawn even though the king is in check."],
    ],
  },
  {
    id: "bishop-knight-promotion", title: "Clear the eighth rank", track: "mixed", level: "Intermediate", goal: "Win",
    start: "8/2n1P3/5K2/3k4/8/8/7B/8 b - - 0 36", opening: "d5e4",
    plan: "Find the knight guarding e8. Trade it off before advancing the pawn.",
    mistake: "Promoting immediately lets the knight capture on e8.",
    steps: [
      ["h2c7", "e4d5", "Remove the knight guarding e8.", "Bxc7 follows the long diagonal from h2. The pawn’s destination is now safe."],
      ["e7e8q", null, "Promote your passer.", "The knight has gone, so the pawn reaches e8 without being captured."],
    ],
  },
  {
    id: "bishop-interpose", title: "The last interposition", track: "mixed", level: "Intermediate", goal: "Draw",
    start: "k4K2/8/8/8/8/8/1R3b2/8 w - - 0 36", opening: "b2a2",
    plan: "A bishop can still save the game against a rook if it blocks on a square next to the king.",
    mistake: "A block far from your king leaves the bishop undefended.",
    steps: [
      ["f2a7", "a2a7", "Block the rook check next to the king.", "Ba7 puts the bishop on a square the king protects. White chooses to exchange."],
      ["a8a7", null, "Recapture the rook.", "The rook has disappeared. The two remaining kings cannot give mate."],
    ],
  },
  {
    id: "knight-bishop-fork", title: "Remove a distant defender", track: "mixed", level: "Advanced", goal: "Win",
    start: "8/8/8/2n5/8/B4k2/1K2p3/8 w - - 0 36", opening: "a3b4",
    plan: "A bishop guards the promotion square from a distance. Check its king while attacking it, then cover the pawn with your king.",
    mistake: "Promoting before removing the bishop can lose your new queen to a long diagonal capture.",
    steps: [
      ["c5d3", "b2c3", "Fork the king and bishop.", "Nd3+ attacks the king on b2 and the bishop on b4. The king leaves the fork first."],
      ["d3b4", "c3d2", "Take the bishop guarding e1.", "Nxb4 clears the b4–e1 diagonal. The opposing king now comes close enough to challenge promotion."],
      ["f3f2", "d2c3", "Protect the pawn and its destination.", "Kf2 covers e2 and e1. The white king has to move away from the key squares."],
      ["e2e1q", null, "Promote with check.", "The queen checks along e1–c3. The fork and the king’s approach made the promotion safe."],
    ],
  },
  {
    id: "knight-corner-block", title: "Block the last step", track: "mixed", level: "Advanced", goal: "Draw",
    start: "8/8/8/5N2/7K/2k4p/6b1/8 b - - 0 36", opening: "h3h2",
    plan: "Guard h1 and then occupy it. If the bishop takes the knight, it will block its own pawn.",
    mistake: "A king chase alone cannot reach the promotion square in time.",
    steps: [
      ["f5g3", "c3b2", "Guard the promotion square with the knight.", "Ng3 attacks h1. Black has to deal with the knight before queening safely."],
      ["g3h1", "g2h1", "Occupy h1 with the knight.", "Nh1 invites the bishop to capture. The bishop then stands in front of its own pawn."],
      ["h4g3", "b2c2", "Move the king towards the blocked pawn.", "Kg3 attacks h2. With the bishop on h1, Black cannot push the pawn."],
      ["g3h2", null, "Take the last pawn.", "The bishop cannot win against the lone king. The temporary blockade saved the game."],
    ],
  },
  {
    id: "rook-deflection", title: "Decoy on the fourth rank", track: "mixed", level: "Expert", goal: "Win",
    start: "8/5K2/1R6/3P4/8/1k6/6b1/8 b - - 0 36", opening: "b3c4",
    plan: "Advance the passed pawn before checking. Draw the defending king away while the bishop is far from the promotion diagonal.",
    mistake: "An early rook check can give the king time to capture the d-pawn.",
    steps: [
      ["d5d6", "g2d5", "Advance before checking.", "d6 gets the pawn closer to d8 while the rook still supports it along the sixth rank."],
      ["f7f6", "d5h1", "Sidestep the bishop check.", "Kf6 leaves the bishop’s diagonal while keeping the king active. In this line the bishop retreats to h1."],
      ["b6b4", "c4b4", "Offer the rook with check.", "Rb4+ invites the black king away from the pawn. After Kxb4, the king cannot reach d8 in time."],
      ["d6d7", "h1f3", "Advance to the seventh rank.", "d7 threatens promotion. The bishop on f3 cannot cover d8 in a single move."],
      ["d7d8q", null, "Convert the passer.", "The rook sacrifice gained the time for a safe promotion. Keep checking chances in mind as you convert against the bishop."],
    ],
  },
  {
    id: "knight-bishop-race", title: "A knight from the corner", track: "mixed", level: "Expert", goal: "Draw",
    start: "1k5n/7B/2K5/8/2P5/8/8/8 w - - 0 36", opening: "c4c5",
    plan: "Route the knight towards the c-pawn. Gain time with a check and keep the king close to the promotion route.",
    mistake: "Following the bishop instead of the pawn can allow the runner to get through.",
    steps: [
      ["h8f7", "h7g6", "Bring the knight back into play.", "Nf7 brings the knight towards d8. A checking jump is coming."],
      ["f7d8", "c6d5", "Give check on the back rank.", "Nd8+ drives the king away from c6. The knight now controls that square."],
      ["b8a7", "c5c6", "Step closer with the king.", "Ka7 keeps the king near the queenside. The knight still guards c6 when the pawn advances."],
      ["d8c6", "d5c6", "Exchange the knight for the pawn.", "Once White recaptures, only a bishop remains against the black king. The race is over."],
    ],
  },
];
