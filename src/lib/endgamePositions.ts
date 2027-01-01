type Position = [initialFen: string, opening: string];

export type EndgamePool = {
  positions: readonly [Position, Position, Position, Position, Position];
  tryNotes: { plan: string; mistake: string };
};

// The server replays attempts by lesson ID and index. Keep the order stable.
// Each legal opening leads to a Syzygy-verified win or draw for the learner.
// At least two legal first moves give away the target result on every board.
export const endgamePractice: Record<string, EndgamePool> = {
  "escort": {
    positions: [
      ["6k1/8/6P1/5K2/8/8/8/8 b - - 0 36", "g8h8"],
      ["7k/8/8/5P2/5K2/8/8/8 b - - 0 36", "h8h7"],
      ["8/7k/5P2/6K1/8/8/8/8 b - - 0 36", "h7g8"],
      ["8/8/6k1/3P4/3K4/8/8/8 b - - 0 36", "g6f7"],
      ["2k5/8/4P3/5K2/8/8/8/8 b - - 0 36", "c8d8"],
    ],
    tryNotes: {
      plan: "Walk your king alongside the pawn and protect the next square before pushing.",
      mistake: "A push with check can let the defender get in front of the pawn.",
    },
  },
  "rook-pawn": {
    positions: [
      ["8/8/3k4/PK6/8/8/8/8 w - - 0 36", "a5a6"],
      ["8/3k4/8/P1K5/8/8/8/8 w - - 0 36", "c5b6"],
      ["2k5/8/1K6/8/8/P7/8/8 w - - 0 36", "a3a4"],
      ["4k3/8/8/6KP/8/8/8/8 w - - 0 36", "g5f6"],
      ["4k3/8/8/5K1P/8/8/8/8 w - - 0 36", "f5g6"],
    ],
    tryNotes: {
      plan: "Head for the corner ahead of the rook pawn. Stay close enough to return if the king drives you out.",
      mistake: "A detour towards the pawn can let the other king cut you off.",
    },
  },
  "key-squares": {
    positions: [
      ["8/8/4k3/8/8/8/4PK2/8 b - - 0 36", "e6e5"],
      ["8/2k5/8/8/8/1K6/3P4/8 b - - 0 36", "c7c6"],
      ["8/8/1k6/8/8/3K4/2P5/8 b - - 0 36", "b6b5"],
      ["1k6/8/8/8/8/1PK5/8/8 b - - 0 36", "b8a7"],
      ["8/8/7k/8/4KP2/8/8/8 b - - 0 36", "h6g6"],
    ],
    tryNotes: {
      plan: "Find the key squares in front of the pawn. Use opposition to reach one with your king.",
      mistake: "A pawn push can give the defender the move they need to take the opposition.",
    },
  },
  "square-rule": {
    positions: [
      ["8/4K3/8/8/8/P3k3/8/8 w - - 0 36", "e7d6"],
      ["8/K7/8/8/8/k4P2/8/8 w - - 0 36", "a7b6"],
      ["8/8/8/8/1k3P2/8/8/2K5 w - - 0 36", "c1d1"],
      ["K7/5k2/8/3P4/8/8/8/8 w - - 0 36", "d5d6"],
      ["8/8/8/8/2P3k1/8/8/6K1 w - - 0 36", "g1f2"],
    ],
    tryNotes: {
      plan: "Count how many moves the pawn needs to promote. Move towards its promotion square while closing the gap.",
      mistake: "A pawn on its starting rank can save a move with a double push.",
    },
  },
  "breakthrough": {
    positions: [
      ["8/1p6/6K1/1PP5/8/2k5/8/8 b - - 0 36", "c3c4"],
      ["8/2p5/6k1/1PP5/8/6K1/8/8 b - - 0 36", "g6f5"],
      ["8/5p2/8/4PP2/8/6k1/8/1K6 b - - 0 36", "g3f4"],
      ["8/6p1/3K4/5PP1/8/5k2/8/8 b - - 0 36", "f3g4"],
      ["8/5p2/8/4PP1K/8/5k2/8/8 b - - 0 36", "f3e4"],
    ],
    tryNotes: {
      plan: "Compare both pawn pushes. Look for a sacrifice that pulls the defender off the other pawn’s file.",
      mistake: "Count the king moves left after the capture. A passed pawn can still be caught.",
    },
  },
  "reti": {
    positions: [
      ["5K2/8/5p2/8/k1P5/8/8/8 b - - 0 36", "f6f5"],
      ["1k6/5K2/2P4p/8/8/8/8/8 b - - 0 36", "h6h5"],
      ["8/8/6k1/K2P3p/8/8/8/8 b - - 0 36", "g6f6"],
      ["4K3/8/8/2P5/5k1p/8/8/8 b - - 0 36", "f4e5"],
      ["1K3k2/8/8/3P4/7p/8/8/8 b - - 0 36", "f8e7"],
    ],
    tryNotes: {
      plan: "Find a diagonal that brings your king closer to both races. Support your passer if the opponent keeps running.",
      mistake: "A direct chase can leave you one move short.",
    },
  },
  "rook-underpromotion": {
    positions: [
      ["8/1P6/1k6/8/1K6/8/8/8 b - - 0 36", "b6a6"],
      ["7k/5P2/8/7K/8/8/8/8 b - - 0 36", "h8h7"],
      ["6k1/3P3p/7P/5K2/8/8/8/8 b - - 0 36", "g8f7"],
      ["8/5P1p/7P/5k2/7K/8/8/8 b - - 0 36", "f5g6"],
      ["8/1p1P4/1P1k4/8/2K5/8/8/8 b - - 0 36", "d6c6"],
    ],
    tryNotes: {
      plan: "Compare the squares a queen and a rook would cover after promotion. Leave the king a legal move.",
      mistake: "A queen can take away the last escape square without giving check.",
    },
  },
  "pawn-counterrace": {
    positions: [
      ["8/4k3/7P/8/8/2p2P2/8/7K w - - 0 36", "h6h7"],
      ["8/8/5P2/1k3P1K/8/7p/8/8 w - - 0 36", "f6f7"],
      ["8/7K/5P2/8/P3k3/7p/8/8 w - - 0 36", "f6f7"],
      ["8/4k3/7P/K7/8/4pP2/8/8 w - - 0 36", "h6h7"],
      ["8/8/1P5P/8/8/6p1/8/2K4k w - - 0 36", "b6b7"],
    ],
    tryNotes: {
      plan: "Count both races through the first queen check. Look for a promotion that gains time to stop the second pawn.",
      mistake: "Chasing the nearer pawn can leave the farther one unstoppable.",
    },
  },
  "knight-escort": {
    positions: [
      ["8/2K3k1/6N1/5P2/8/8/8/8 b - - 0 36", "g7f6"],
      ["8/2k5/P7/8/8/3K4/N7/8 b - - 0 36", "c7b6"],
      ["8/8/3P1k2/8/7N/5K2/8/8 b - - 0 36", "f6e6"],
      ["5k2/5N2/6P1/8/8/7K/8/8 b - - 0 36", "f8g7"],
      ["8/2k5/P1N5/8/8/K7/8/8 b - - 0 36", "c7b6"],
    ],
    tryNotes: {
      plan: "Find a knight route that denies the defending king a square on the pawn’s path.",
      mistake: "A check that sends the king towards the pawn can hurt your chances.",
    },
  },
  "knight-corner": {
    positions: [
      ["8/8/P7/K7/3n4/6k1/8/8 w - - 0 36", "a6a7"],
      ["8/8/8/8/P6n/2K5/8/5k2 w - - 0 36", "a4a5"],
      ["8/7n/7P/5K2/8/8/6k1/8 w - - 0 36", "f5g6"],
      ["8/2n3K1/8/7P/1k6/8/8/8 w - - 0 36", "h5h6"],
      ["7K/8/7P/8/8/6n1/4k3/8 w - - 0 36", "h6h7"],
    ],
    tryNotes: {
      plan: "Work backwards from the corner. Find the squares from which the knight can stop the pawn or take the new queen.",
      mistake: "Near the edge, a knight has fewer ways to change direction.",
    },
  },
  "knight-clearance": {
    positions: [
      ["8/2n5/4P3/8/3k1N2/K7/8/8 b - - 0 36", "c7a6"],
      ["n7/8/2K2P2/7k/8/8/8/4N3 b - - 0 36", "a8c7"],
      ["2K5/8/8/1P2N3/8/k7/8/2n5 b - - 0 36", "c1b3"],
      ["1K5n/8/8/4P3/5N2/7k/8/8 b - - 0 36", "h3g4"],
      ["2K5/8/5k1n/3P4/1N6/8/8/8 b - - 0 36", "h6g8"],
    ],
    tryNotes: {
      plan: "Calculate the pawn push and the defender’s best knight jump. Look for a chance to exchange knights on the way through.",
      mistake: "The defending king can join the chase if you spend a move too early.",
    },
  },
  "knight-check": {
    positions: [
      ["4n3/8/8/8/3N3k/7p/8/4K3 b - - 0 36", "h3h2"],
      ["8/8/3N1n2/8/K5pk/8/8/8 b - - 0 36", "g4g3"],
      ["8/8/7K/3N4/4k3/4p3/5n2/8 b - - 0 36", "e3e2"],
      ["1K6/8/1N3k2/5p2/8/5n2/8/8 b - - 0 36", "f5f4"],
      ["4K3/8/3N4/8/6p1/4k3/8/4n3 b - - 0 36", "g4g3"],
    ],
    tryNotes: {
      plan: "Look for a knight check that also attacks the pawn. Count the king’s replies before committing.",
      mistake: "An immediate attack on the pawn may give it time to escape.",
    },
  },
  "knight-unblock": {
    positions: [
      ["8/8/8/8/8/1nkN4/K1p5/8 w - - 0 36", "d3c1"],
      ["8/8/8/3nkN2/4p3/8/8/3K4 w - - 0 36", "f5e3"],
      ["8/8/8/1k6/4N3/1n1p4/8/1K6 w - - 0 36", "e4d2"],
      ["8/8/8/k7/1N6/p1n5/8/2K5 w - - 0 36", "b4a2"],
      ["8/8/6k1/8/6p1/8/4N3/5n1K w - - 0 36", "e2g3"],
    ],
    tryNotes: {
      plan: "Look for a checking capture to clear the pawn’s path. If your knight lands on the promotion square, look for another check to free it.",
      mistake: "Count the king’s exits before choosing a promotion piece.",
    },
  },
  "knight-route": {
    positions: [
      ["8/8/2n1KP2/8/8/7k/8/7N w - - 0 36", "e6d6"],
      ["8/4N1n1/5K2/3P4/8/4k3/8/8 w - - 0 36", "d5d6"],
      ["5n2/8/8/2P3k1/KN6/8/8/8 w - - 0 36", "c5c6"],
      ["8/8/1K6/8/3P2k1/1n6/4N3/8 w - - 0 36", "d4d5"],
      ["8/2K5/8/8/1k2P3/6N1/1n6/8 w - - 0 36", "e4e5"],
    ],
    tryNotes: {
      plan: "Trace the knight’s return route from the squares ahead of the pawn. Account for checks by the other knight.",
      mistake: "Following the pawn from behind can leave the knight a jump short.",
    },
  },
  "knight-decoy": {
    positions: [
      ["8/4n3/8/8/8/K2p4/8/5Nk1 w - - 0 36", "f1g3"],
      ["4K3/8/6k1/8/8/1p6/8/5n1N w - - 0 36", "h1f2"],
      ["5k2/K4Nn1/8/8/8/7p/8/8 w - - 0 36", "f7g5"],
      ["4K3/7N/8/8/2p5/8/8/k5n1 w - - 0 36", "h7g5"],
      ["8/1K4k1/8/6n1/4p3/1N6/8/8 w - - 0 36", "b3d2"],
    ],
    tryNotes: {
      plan: "Push the passer when your knight can intercept the defender’s next jump.",
      mistake: "The defending knight may fork your king and pawn after a hasty advance.",
    },
  },
  "knight-reserve": {
    positions: [
      ["8/3n4/Npk5/8/8/8/7K/8 b - - 0 36", "c6b5"],
      ["8/1K6/8/8/2N2p2/8/2k5/2n5 b - - 0 36", "c2d3"],
      ["7K/8/7p/5k2/8/8/4N1n1/8 b - - 0 36", "h6h5"],
      ["8/4K3/2p5/7N/4k3/8/4n3/8 b - - 0 36", "c6c5"],
      ["8/3n1N2/8/4kp2/2K5/8/8/8 b - - 0 36", "e5e6"],
    ],
    tryNotes: {
      plan: "Use a checking jump to gain time, then keep the knight on the route to the promotion square.",
      mistake: "Moving the knight again too soon can remove the last barrier to promotion.",
    },
  },
  "bishop-remove": {
    positions: [
      ["8/5B2/5K2/1k6/3p4/8/8/3b4 w - - 0 36", "f7b3"],
      ["8/7K/4b3/8/8/3p2k1/8/3B4 w - - 0 36", "d1b3"],
      ["K7/8/3b4/8/6p1/8/1k6/6B1 w - - 0 36", "g1h2"],
      ["8/8/3K3k/8/1p6/8/2B5/1b6 w - - 0 36", "c2f5"],
      ["8/8/1B6/8/1b3k2/4p2K/8/8 w - - 0 36", "b6a5"],
    ],
    tryNotes: {
      plan: "Identify the bishop that can stop your pawn. Calculate the race after removing it.",
      mistake: "A bishop far from the pawn can still control its path.",
    },
  },
  "bishop-fork": {
    positions: [
      ["7k/4B3/2K5/8/8/1p6/8/8 b - - 0 36", "b3b2"],
      ["7k/8/3B4/8/4K3/1p6/8/8 b - - 0 36", "b3b2"],
      ["6K1/8/6k1/3B4/8/2p5/8/8 b - - 0 36", "c3c2"],
      ["6B1/8/8/K7/8/2pk4/8/8 b - - 0 36", "c3c2"],
      ["8/3K4/8/8/8/pk6/8/7B b - - 0 36", "a3a2"],
    ],
    tryNotes: {
      plan: "Look for a bishop check that lines up the king and the pawn on the same diagonal.",
      mistake: "A quiet change of diagonal may give the pawn time to promote.",
    },
  },
  "right-bishop": {
    positions: [
      ["8/3K3B/P7/2k5/8/8/8/8 b - - 0 36", "c5b6"],
      ["7k/5K2/1B5P/8/8/8/8/8 b - - 0 36", "h8h7"],
      ["8/1K6/8/5B2/Pk6/8/8/8 b - - 0 36", "b4a5"],
      ["8/5B2/3k4/P7/8/8/K7/8 b - - 0 36", "d6c6"],
      ["8/7K/8/5k2/5B1P/8/8/8 b - - 0 36", "f5g4"],
    ],
    tryNotes: {
      plan: "Use your bishop’s control of the promotion corner to help the king escort the rook pawn.",
      mistake: "A bishop on the right colour still needs to keep the pawn safe.",
    },
  },
  "wrong-bishop": {
    positions: [
      ["8/8/3k4/8/PK6/8/5B2/8 w - - 0 36", "b4a5"],
      ["7B/3k4/8/P7/1K6/8/8/8 w - - 0 36", "a5a6"],
      ["8/2k5/P7/2K5/8/B7/8/8 w - - 0 36", "a6a7"],
      ["8/3B4/8/4k3/7P/5K2/8/8 w - - 0 36", "h4h5"],
      ["2K5/8/7B/P1k5/8/8/8/8 w - - 0 36", "a5a6"],
    ],
    tryNotes: {
      plan: "Head for the promotion corner. The bishop cannot attack your king there.",
      mistake: "The other king can seal off your route if you wander towards the bishop.",
    },
  },
  "bishop-pawn-wing": {
    positions: [
      ["8/1k6/1b1K4/1P6/3B4/8/8/8 b - - 0 36", "b6a7"],
      ["2b5/2k5/BP6/2K5/8/8/8/8 b - - 0 36", "c7d8"],
      ["8/5B2/1k6/P2b4/1K6/8/8/8 b - - 0 36", "b6c6"],
      ["8/8/5K1P/8/1B6/8/2k5/4b3 b - - 0 36", "e1c3"],
      ["8/6b1/8/KP1k4/8/4B3/8/8 b - - 0 36", "g7d4"],
    ],
    tryNotes: {
      plan: "Compare both kings’ routes to the promotion square after a bishop exchange.",
      mistake: "An extra pawn alone does not guarantee a win after the bishops disappear.",
    },
  },
  "bishop-king-route": {
    positions: [
      ["b7/K7/8/P6B/1k6/8/8/8 w - - 0 36", "a5a6"],
      ["8/8/1B5K/8/8/5k1P/8/b7 w - - 0 36", "h3h4"],
      ["8/8/5B2/7P/3b3K/4k3/8/8 w - - 0 36", "f6e7"],
      ["8/B3b3/8/P7/k1K5/8/8/8 w - - 0 36", "a5a6"],
      ["8/8/1Kb5/P7/8/k7/5B2/8 w - - 0 36", "f2c5"],
    ],
    tryNotes: {
      plan: "Move your king towards the rook pawn while your bishop limits the opposing king.",
      mistake: "Before exchanging bishops, check whether your king can reach the corner.",
    },
  },
  "bishop-distraction": {
    positions: [
      ["8/8/1k4K1/8/4pB2/8/2b5/8 w - - 0 36", "f4d2"],
      ["1K6/8/1B6/8/4p3/8/8/5kb1 w - - 0 36", "b6a5"],
      ["8/K7/8/8/1p6/3B1k2/8/7b w - - 0 36", "d3h7"],
      ["8/1b6/6B1/8/8/3pk3/K7/8 w - - 0 36", "g6h5"],
      ["8/8/8/6B1/2p5/K7/1b6/1k6 w - - 0 36", "a3b4"],
    ],
    tryNotes: {
      plan: "Test the pawn advance first. See where the defending bishop must go and how you can force it away.",
      mistake: "A distant bishop may still control the promotion diagonal.",
    },
  },
  "bishop-retreat": {
    positions: [
      ["7K/8/3B3p/8/8/5k2/5b2/8 b - - 0 36", "h6h5"],
      ["8/8/8/p1K5/8/k7/b7/7B b - - 0 36", "a5a4"],
      ["8/8/8/2B5/kp6/8/4K3/4b3 b - - 0 36", "b4b3"],
      ["6b1/8/3B4/8/1p2K3/8/k7/8 b - - 0 36", "b4b3"],
      ["8/2b5/8/1K6/4p3/1B6/3k4/8 b - - 0 36", "e4e3"],
    ],
    tryNotes: {
      plan: "Look behind the pawn for a diagonal that controls its route and gives your king time to approach.",
      mistake: "A tempting check can let the pawn slip past the bishop.",
    },
  },
  "rook-support": {
    positions: [
      ["8/7r/8/4k3/R7/3p4/8/1K6 w - - 0 36", "a4a8"],
      ["8/8/8/k7/8/8/1rp5/2KR4 w - - 0 36", "d1h1"],
      ["8/k7/3K4/8/7R/6p1/8/3r4 w - - 0 36", "d6e5"],
      ["R7/8/8/8/3r4/2p2k2/8/K7 w - - 0 36", "a8a7"],
      ["8/4k3/8/2R5/8/5K1p/8/2r5 w - - 0 36", "c5f5"],
    ],
    tryNotes: {
      plan: "Use your rook to cover the promotion square from the side. Check whether you can do it with tempo.",
      mistake: "An unprotected promotion can let the king or rook capture the new queen.",
    },
  },
  "rook-block": {
    positions: [
      ["8/8/4K3/R7/1k6/8/2r5/8 b - - 0 36", "c2e2"],
      ["8/8/1K6/7r/3k4/2R5/8/8 b - - 0 36", "h5h6"],
      ["8/8/7r/2k5/1R6/5K2/8/8 b - - 0 36", "h6f6"],
      ["4R3/3k4/8/8/5K2/8/1r6/8 b - - 0 36", "b2b4"],
      ["2K2k2/6R1/8/8/r7/8/8/8 b - - 0 36", "a4c4"],
    ],
    tryNotes: {
      plan: "Interpose your rook where your king can recapture. Trading the last two rooks secures the draw.",
      mistake: "Moving out of check can leave your rook undefended.",
    },
  },
  "rook-mating-net": {
    positions: [
      ["2k5/1P3R2/2K5/8/7r/8/8/8 b - - 0 36", "c8b8"],
      ["1k6/P7/K7/5R2/8/8/2r5/8 b - - 0 36", "b8a8"],
      ["2k5/1P6/2K5/8/1r6/8/8/5R2 b - - 0 36", "c8b8"],
      ["5k2/4R1P1/5K2/8/8/2r5/8/8 b - - 0 36", "f8g8"],
      ["8/8/6P1/5K2/7k/2r5/1R6/8 b - - 0 36", "h4h5"],
    ],
    tryNotes: {
      plan: "Count the escape squares covered by your pawn and king. Look for a rook check that tightens the net.",
      mistake: "Promoting too soon can remove the pawn’s control of a critical diagonal.",
    },
  },
  "rook-side-check": {
    positions: [
      ["8/8/R3K3/8/8/3P4/7r/6k1 w - - 0 36", "d3d4"],
      ["6R1/1r6/7K/7P/8/5k2/8/8 w - - 0 36", "h6g5"],
      ["8/8/1K6/P7/k3r3/6R1/8/8 w - - 0 36", "a5a6"],
      ["8/7R/2r5/8/4K2P/8/8/5k2 w - - 0 36", "e4f3"],
      ["8/8/R7/1K6/P7/8/3k3r/8 w - - 0 36", "a4a5"],
    ],
    tryNotes: {
      plan: "Look for a check from the side that separates the king from the pawn.",
      mistake: "Checking from too close can let the king attack the rook.",
    },
  },
  "rook-promotion": {
    positions: [
      ["3k1r2/8/6P1/8/8/8/1R5K/8 b - - 0 36", "f8g8"],
      ["5r1k/4P3/8/8/8/6K1/3R4/8 b - - 0 36", "f8e8"],
      ["3k4/8/P4K2/8/1R6/8/4r3/8 b - - 0 36", "e2e8"],
      ["5k2/8/R4P2/K7/7r/8/8/8 b - - 0 36", "h4h8"],
      ["1K6/8/3P4/8/6r1/2R5/1k6/8 b - - 0 36", "g4g8"],
    ],
    tryNotes: {
      plan: "Use your rook on the promotion rank to interfere with the defending rook. Check whether a trade helps the pawn.",
      mistake: "Pushing first can leave the promotion square under enemy control.",
    },
  },
  "philidor": {
    positions: [
      ["3k4/8/8/1K5r/2P5/8/6R1/8 w - - 0 36", "c4c5"],
      ["3k4/8/2r5/4K3/3P3R/8/8/8 w - - 0 36", "d4d5"],
      ["5k2/8/7r/2R2K2/6P1/8/8/8 w - - 0 36", "g4g5"],
      ["6k1/8/7r/5K2/6P1/8/8/3R4 w - - 0 36", "g4g5"],
      ["3k4/8/4r3/2P5/R1K5/8/8/8 w - - 0 36", "c4d5"],
    ],
    tryNotes: {
      plan: "Hold the sixth rank while the pawn shelters its king. Switch to checks from behind once the pawn advances.",
      mistake: "Moving behind the pawn too early lets the attacking king approach.",
    },
  },
  "lucena": {
    positions: [
      ["4K1k1/4P3/8/2r5/7R/8/8/8 b - - 0 36", "c5a5"],
      ["k1K5/2P5/8/3r4/5R2/8/8/8 b - - 0 36", "d5g5"],
      ["4K3/4P1k1/8/8/8/3r4/7R/8 b - - 0 36", "d3a3"],
      ["5K2/5P1k/8/8/8/8/3r4/6R1 b - - 0 36", "d2c2"],
      ["4K3/4P1k1/8/8/5R2/6r1/8/8 b - - 0 36", "g3a3"],
    ],
    tryNotes: {
      plan: "Keep the other king cut off. Make room for your king to leave the promotion square, then use your rook to block checks.",
      mistake: "Leaving the pawn unguarded can give the defending rook time to take it.",
    },
  },
  "rook-distance": {
    positions: [
      ["7R/k7/6K1/7P/3r4/8/8/8 w - - 0 36", "h5h6"],
      ["7R/1k6/7K/8/7P/2r5/8/8 w - - 0 36", "h4h5"],
      ["7R/1k4K1/8/7P/8/2r5/8/8 w - - 0 36", "h5h6"],
      ["R7/K6k/8/P3r3/8/8/8/8 w - - 0 36", "a5a6"],
      ["8/1k4KR/3r3P/8/8/8/8/8 w - - 0 36", "h7h8"],
    ],
    tryNotes: {
      plan: "Check from the side while the attacking rook blocks its own pawn. Keep your rook far from the king.",
      mistake: "Checking from too close lets the king approach your rook with tempo.",
    },
  },
  "queen-edge": {
    positions: [
      ["8/8/6Q1/3q4/8/2K5/8/1k6 b - - 0 36", "b1a1"],
      ["8/8/Q7/8/8/8/8/2q1k1K1 b - - 0 36", "c1b1"],
      ["7Q/8/7q/8/8/6K1/8/5k2 b - - 0 36", "h6c1"],
      ["7Q/1q6/8/8/8/8/3K4/5k2 b - - 0 36", "b7b1"],
      ["8/8/8/8/3Q4/3K4/8/2qk4 b - - 0 36", "c1g5"],
    ],
    tryNotes: {
      plan: "Use your king to cover the escape squares. Check along the edge and calculate the opponent’s queen blocks.",
      mistake: "An inaccurate check can drive the king back towards the centre.",
    },
  },
  "queen-rook-pawn": {
    positions: [
      ["8/8/3K4/8/8/6k1/7p/5Q2 w - - 0 36", "f1a1"],
      ["1K6/8/8/8/8/6Q1/p1k5/8 w - - 0 36", "g3e1"],
      ["8/8/1K6/8/4Q3/8/p7/2k5 w - - 0 36", "e4e5"],
      ["5Q2/8/K7/8/8/8/p1k5/8 w - - 0 36", "f8g7"],
      ["8/6K1/8/6Q1/8/8/7p/5k2 w - - 0 36", "g5c1"],
    ],
    tryNotes: {
      plan: "Stay close to the rook pawn and its promotion corner. Keep the opposing king too far away to help the queen.",
      mistake: "Attacking the queen can leave the pawn undefended.",
    },
  },
  "queen-king-net": {
    positions: [
      ["8/3k4/1P6/4K3/8/8/5q2/2Q5 b - - 0 36", "f2h4"],
      ["3Q4/8/8/P4q2/1K6/8/k7/8 b - - 0 36", "f5e6"],
      ["5k2/8/P4K2/7q/8/8/1Q6/8 b - - 0 36", "h5a5"],
      ["8/2q5/5P2/8/4k3/8/3Q1K2/8 b - - 0 36", "c7h7"],
      ["8/6Q1/8/5P2/8/8/K1kq4/8 b - - 0 36", "d2c1"],
    ],
    tryNotes: {
      plan: "Use your king’s control of nearby squares to drive the other king to the edge with checks.",
      mistake: "A loose check can let the opposing queen take over the attack.",
    },
  },
  "queen-cross-check": {
    positions: [
      ["1Q6/5k2/K7/4q3/5P2/8/8/8 w - - 0 36", "b8b3"],
      ["8/1k6/3q4/8/2K1P3/5Q2/8/8 w - - 0 36", "e4e5"],
      ["8/8/K7/7Q/3P4/1k6/8/2q5 w - - 0 36", "h5d5"],
      ["3k4/1q6/P7/8/8/8/7K/Q7 w - - 0 36", "a1a5"],
      ["8/4Q3/1k2P3/8/q7/2K5/8/8 w - - 0 36", "e7d6"],
    ],
    tryNotes: {
      plan: "Block the check with a check of your own. See what happens to the pawn after a queen exchange.",
      mistake: "A king move can leave the other queen free to protect the passer.",
    },
  },
  "queen-passers": {
    positions: [
      ["8/5k2/7q/4K3/3p4/8/8/2Q5 w - - 0 36", "c1a3"],
      ["8/8/6K1/7Q/7p/8/8/4q1k1 w - - 0 36", "h5f3"],
      ["8/6K1/8/8/1p3k2/7q/8/1Q6 w - - 0 36", "b1b2"],
      ["8/Q7/8/8/2p3k1/K7/2q5/8 w - - 0 36", "a7e3"],
      ["8/8/k7/5K2/6p1/1q5Q/8/8 w - - 0 36", "h3g2"],
    ],
    tryNotes: {
      plan: "Look for a check that invites a queen exchange on a square your pawn attacks.",
      mistake: "Before offering the trade, calculate whether the other king can catch the pawn.",
    },
  },
  "queen-bishop-pawn": {
    positions: [
      ["8/K1P5/8/6q1/8/1k6/8/8 b - - 0 36", "g5g8"],
      ["8/2PK4/8/7k/2q5/8/8/8 b - - 0 36", "c4g4"],
      ["7K/5P2/8/8/8/3q4/1k6/8 b - - 0 36", "d3d8"],
      ["8/K1P5/8/1q6/8/8/8/7k b - - 0 36", "b5c6"],
      ["1k3K2/5P2/8/8/8/4q3/8/8 b - - 0 36", "e3h6"],
    ],
    tryNotes: {
      plan: "Keep your king near the bishop pawn and look for a stalemate resource in the corner.",
      mistake: "Standing in front of your own pawn can give the other king time to approach.",
    },
  },
  "queen-screen": {
    positions: [
      ["3K4/8/3Q4/8/1p6/8/2k5/1q6 w - - 0 36", "d6b6"],
      ["8/8/5K2/8/8/8/1p6/Qqk5 w - - 0 36", "a1a8"],
      ["6K1/8/8/8/8/6k1/3Q3p/7q w - - 0 36", "d2c3"],
      ["3Q4/8/8/8/K1p5/8/4k3/2q5 w - - 0 36", "d8e7"],
      ["8/3K4/8/8/1p1k4/1Q6/8/1q6 w - - 0 36", "b3g3"],
    ],
    tryNotes: {
      plan: "Free the promotion square while keeping your queen close enough to block checks.",
      mistake: "A long retreat can leave the king exposed to perpetual check.",
    },
  },
  "queen-home": {
    positions: [
      ["8/5k1q/Q7/2K5/5p2/8/8/8 b - - 0 36", "h7e4"],
      ["8/3q4/8/2p5/8/5K2/4Q3/1k6 b - - 0 36", "d7c6"],
      ["8/8/8/2p5/k7/3K4/5Q2/q7 b - - 0 36", "a1b1"],
      ["8/8/6q1/6k1/1p6/2Q5/8/3K4 b - - 0 36", "g6d6"],
      ["8/3q4/8/3p3Q/5K2/8/1k6/8 b - - 0 36", "d7c7"],
    ],
    tryNotes: {
      plan: "Offer a queen exchange with check. Count the moves your king needs to catch the remaining pawn.",
      mistake: "A queen trade only saves the game if the pawn ending holds.",
    },
  },
  "rook-bishop-pawn": {
    positions: [
      ["8/8/8/8/2r5/3K1p2/kB6/8 w - - 0 36", "b2d4"],
      ["8/6B1/6K1/7r/8/8/2pk4/8 w - - 0 36", "g7h6"],
      ["5B2/8/8/2K5/p2r4/6k1/8/8 w - - 0 36", "f8d6"],
      ["1k6/8/8/8/7r/4BK1p/8/8 w - - 0 36", "e3f4"],
      ["8/7k/4K3/3r4/3p2B1/8/8/8 w - - 0 36", "g4f5"],
    ],
    tryNotes: {
      plan: "Calculate the pawn race after your rook takes the bishop. Consider the king’s recapture as well as a retreat.",
      mistake: "Saving the rook can give the bishop time to stop the pawn.",
    },
  },
  "knight-rook-fork": {
    positions: [
      ["8/2r5/2N5/8/8/5k2/8/6K1 b - - 0 36", "c7f7"],
      ["8/2r5/8/6K1/8/1N1k4/8/8 b - - 0 36", "c7b7"],
      ["8/8/1r6/5N2/4k3/8/8/7K b - - 0 36", "b6b5"],
      ["8/3r4/1N6/8/8/k7/8/2K5 b - - 0 36", "d7d6"],
      ["8/1k1K4/N7/8/8/8/r7/8 b - - 0 36", "a2a4"],
    ],
    tryNotes: {
      plan: "Look for a knight check that attacks the rook at the same time.",
      mistake: "Check whether the king can protect the rook as it escapes.",
    },
  },
  "bishop-knight-promotion": {
    positions: [
      ["4n3/4k3/P7/6K1/8/6B1/8/8 b - - 0 36", "e8c7"],
      ["8/8/P7/8/2nB4/1k3K2/8/8 b - - 0 36", "c4b6"],
      ["3k4/2n5/5P2/8/8/8/B1K5/8 b - - 0 36", "c7e6"],
      ["3B1k2/3n4/2P5/8/8/8/8/4K3 b - - 0 36", "d7b6"],
      ["7n/8/3P3k/8/8/8/B7/2K5 b - - 0 36", "h8f7"],
    ],
    tryNotes: {
      plan: "Find the knight guarding the promotion square. Calculate the pawn race once your bishop removes it.",
      mistake: "A knight can reach the promotion square from outside the pawn’s file.",
    },
  },
  "bishop-interpose": {
    positions: [
      ["8/K7/8/6b1/6R1/8/2k5/8 w - - 0 36", "g4g2"],
      ["8/8/7K/8/3k4/8/7R/7b w - - 0 36", "h2h4"],
      ["2K5/5k2/8/8/3b2R1/8/8/8 w - - 0 36", "g4f4"],
      ["8/5R2/8/2k5/8/5b2/8/1K6 w - - 0 36", "f7f5"],
      ["8/3k4/8/8/3K1b2/8/8/3R4 w - - 0 36", "d4e4"],
    ],
    tryNotes: {
      plan: "Block the check with your bishop on a square your king protects.",
      mistake: "A distant block can lose the bishop for nothing.",
    },
  },
  "knight-bishop-fork": {
    positions: [
      ["8/8/3K4/1B3n2/4k3/5p2/8/8 w - - 0 36", "d6e6"],
      ["8/8/8/5n2/2k5/3p4/4B3/5K2 w - - 0 36", "e2g4"],
      ["2K5/8/8/3n4/7k/5p2/4B3/8 w - - 0 36", "e2c4"],
      ["6n1/7B/2K5/8/8/1p6/k7/8 w - - 0 36", "h7g6"],
      ["8/8/8/8/4K3/1p5B/k3n3/8 w - - 0 36", "h3f5"],
    ],
    tryNotes: {
      plan: "Look for a knight fork that checks the king and attacks the bishop guarding the pawn’s path.",
      mistake: "An early promotion can run into a bishop capture from across the board.",
    },
  },
  "knight-corner-block": {
    positions: [
      ["8/8/8/8/6KN/7p/5b2/7k b - - 0 36", "h3h2"],
      ["8/8/8/1kb5/8/p1K5/7N/8 b - - 0 36", "b5a4"],
      ["8/8/4N3/7K/1b5p/8/8/6k1 b - - 0 36", "h4h3"],
      ["8/2N5/1b6/8/1k6/8/p7/K7 b - - 0 36", "b4a3"],
      ["4b3/3N4/8/7k/5K1p/8/8/8 b - - 0 36", "h4h3"],
    ],
    tryNotes: {
      plan: "Route the knight towards the corner. Calculate where the bishop will stand if it takes the knight.",
      mistake: "Chasing the pawn with the king alone may leave the corner exposed.",
    },
  },
  "rook-deflection": {
    positions: [
      ["6R1/8/2P5/k7/6b1/8/8/2K5 b - - 0 36", "g4f3"],
      ["8/7K/8/3R4/3b2kP/8/8/8 b - - 0 36", "d4f2"],
      ["8/8/8/2b2R2/3P4/1k6/8/K7 b - - 0 36", "c5a7"],
      ["8/7b/8/1R6/4P3/8/1k6/3K4 b - - 0 36", "b2c3"],
      ["8/8/8/7R/1P4K1/k7/7b/8 b - - 0 36", "h2d6"],
    ],
    tryNotes: {
      plan: "Calculate the pawn push before giving checks. Look for a way to draw the king away with your rook.",
      mistake: "A check that brings the king nearer to the pawn can cost the win.",
    },
  },
  "knight-bishop-race": {
    positions: [
      ["8/8/8/6K1/6B1/3k3P/8/5n2 w - - 0 36", "h3h4"],
      ["2k5/8/7B/8/4P3/8/4K3/1n6 w - - 0 36", "h6c1"],
      ["8/5K2/8/8/5P2/8/8/4Bn1k w - - 0 36", "f4f5"],
      ["8/8/k7/8/3P1K2/8/3B4/7n w - - 0 36", "d4d5"],
      ["8/K7/8/3B4/2P5/7n/3k4/8 w - - 0 36", "c4c5"],
    ],
    tryNotes: {
      plan: "Find a route from the edge that gives the knight a chance to stop the passer. Look for checks along the way.",
      mistake: "Chasing the bishop can leave the pawn a tempo ahead.",
    },
  },
};
