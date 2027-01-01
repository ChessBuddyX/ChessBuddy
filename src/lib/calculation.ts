import { Chess, type Move } from "chess.js";

export const calculationLevels = ["Basic", "Intermediate", "Advanced", "Expert"] as const;
export type Forecast = { move: string; reply: string };
export type CalculationAnswer = { id: string; candidates: Forecast[]; line: string[] };
type Candidate = { line: string; score: string };
export type CalculationCard = {
  id: string; level: number; title: string; fen: string; prompt: string; hint: string; explanation: string;
  initialFen: string;
  lastMove: { from: string; to: string };
  choices: [Candidate, Candidate, Candidate];
  branch: string;
};

// Keep the original puzzle start for Analysis. Candidate moves still begin
// after the opponent's setup move.
function position(initialFen: string, setup: string) {
  const { from, to, after } = new Chess(initialFen).move(setup);
  return { initialFen, lastMove: { from, to }, fen: after };
}

// The suffix of each ID identifies its source in the local Lichess puzzle bank.
// The first line is the puzzle solution. The other candidates, scores (centipawns
// or mate from the mover's side) and second defence come from Stockfish 19 Lite,
// MultiPV depth 12. Only this small selection goes to the lesson client.
export const calculationCards: CalculationCard[] = [
  {
    id: "calc-2UcUF", level: 0, title: "Two targets",
    ...position("8/1k1r4/p7/4n2p/1P2N3/P6P/5BPK/8 b - - 1 54", "e5c4"),
    prompt: "Which move attacks two pieces before the rook can escape?",
    hint: "Check where the knight could attack both the king and the rook.",
    explanation: "Nc5+ attacks b7 and d7 together. Black must answer the check, so the knight gets the rook on d7.",
    choices: [
      { line: "e4c5 b7c8 c5d7", score: "447" },
      { line: "g2g4 d7f7 g4h5 b7c6 h2g3", score: "1" },
      { line: "b4b5 d7f7 b5a6 b7a6 a3a4", score: "-9" },
    ],
    branch: "e4c5 b7c6 c5d7 c6d7 a3a4",
  },
  {
    id: "calc-2UV89", level: 0, title: "Clear the rank",
    ...position("8/8/7R/1k1K4/8/2r5/8/8 w - - 4 73", "h6h5"),
    prompt: "Find the check that leaves a rook exposed.",
    hint: "Look along the fifth rank. Which piece stands between the two rooks after your check?",
    explanation: "Rc5+ forces the white king off the fifth rank. The rook can then travel all the way to h5.",
    choices: [
      { line: "c3c5 d5d4 c5h5", score: "501" },
      { line: "c3c1 d5d4 b5b4 h5e5 c1d1", score: "11" },
      { line: "c3c6 h5e5 c6c3", score: "9" },
    ],
    branch: "c3c5 d5e6 c5h5 e6f6 h5c5",
  },
  {
    id: "calc-2Of1q", level: 0, title: "Open the file",
    ...position("2br1r1k/p3n1p1/1p1b3p/2p5/2BpN3/1PP2N1P/P5P1/4RR1K b - - 1 23", "d4c3"),
    prompt: "Which capture creates a second attack?",
    hint: "Imagine the e4 knight leaving the e-file. What would the rook see?",
    explanation: "Nxd6 takes the bishop and opens the e-file. After the rook recaptures on d6, Rxe7 takes the knight.",
    choices: [
      { line: "e4d6 d8d6 e1e7", score: "229" },
      { line: "e4c3 e7f5 h1g1 d6g3 f3e5", score: "-186" },
      { line: "h1g1 c3c2 e4d6 d8d6 e1c1", score: "-229" },
    ],
    branch: "e4d6 e7f5 d6f5 c8f5 f3e5",
  },
  {
    id: "calc-2UYDZ", level: 0, title: "Remove the guard",
    ...position("3k4/pp1n3p/2p1p1p1/4B3/3KP3/1P3P2/P1P3PP/8 w - - 2 22", "c2c4"),
    prompt: "How can you separate the king from its bishop?",
    hint: "A pawn check can force the white king away from e5.",
    explanation: "The king on d4 guards e5. The check on c5 forces it away and lets the knight take the bishop.",
    choices: [
      { line: "c6c5 d4e3 d7e5", score: "421" },
      { line: "b7b6 e5d6 a7a6 f3f4", score: "-281" },
      { line: "d8e7 c4c5 b7b6 e5d6 e7e8", score: "-320" },
    ],
    branch: "c6c5 d4d3 d7e5 d3e3 e5c6",
  },
  {
    id: "calc-2TIPm", level: 0, title: "Make way",
    ...position("2r5/3R2p1/5p1p/1Pk5/2p5/1r4P1/2R2P1P/6K1 b - - 3 34", "c5b5"),
    prompt: "Find the move that exposes the rook on b3.",
    hint: "Use the rook on d7 to check along a file.",
    explanation: "Rb7+ puts the king between your rook and its target. Once the king steps to c5, the b-file is clear.",
    choices: [
      { line: "d7b7 b5c5 b7b3", score: "414" },
      { line: "c2a2 b5c5 g1f1 g7g6 f1e2", score: "-138" },
      { line: "d7g7 c4c3 c2a2 b5c4 g7a7", score: "-189" },
    ],
    branch: "d7b7 b5a6 b7b3 c4b3 c2c8",
  },
  {
    id: "calc-2PlsC", level: 0, title: "Close the exits",
    ...position("2r3k1/6R1/p3p3/1p1bN3/3P1Q1q/8/PP3P1P/6K1 b - - 0 25", "g8g7"),
    prompt: "Find a forced mate in two moves.",
    hint: "Check with the queen first. Save the knight for the last move.",
    explanation: "The queen on f7 covers g7 and g8. After Kh8 the knight delivers mate from g6.",
    choices: [
      { line: "f4f7 g7h8 e5g6", score: "M2" },
      { line: "e5g4 c8c1 f4c1 h4g4 g1f1", score: "-460" },
      { line: "f4e3 b5b4 b2b3 c8c2 h2h3", score: "-506" },
    ],
    branch: "f4f7 g7h6 f7g6",
  },
  {
    id: "calc-2RkGd", level: 1, title: "Change files",
    ...position("4R3/6p1/7p/K2k4/1P6/7P/P7/3q4 b - - 1 57", "d5c4"),
    prompt: "Use consecutive checks to win the queen.",
    hint: "The first check should drive the king toward the d-file.",
    explanation: "Rc8+ drives the king to d3. Rd8+ puts it in front of the queen, so moving the king gives up d1.",
    choices: [
      { line: "e8c8 c4d3 c8d8 d3e2 d8d1", score: "576" },
      { line: "e8e4 c4d5 e4e8 d1c2 e8d8", score: "-404" },
      { line: "b4b5 d1d7 e8e4 c4d5 e4e2", score: "-468" },
    ],
    branch: "e8c8 c4d4 c8d8 d4e3 d8d1",
  },
  {
    id: "calc-2U9ml", level: 1, title: "Survive the countercheck",
    ...position("r2qk3/1p1n3p/p2p2pP/2pP2P1/Q1PpBr2/8/PP6/R4RK1 w q - 0 22", "f1f4"),
    prompt: "Win material and calculate your king’s escape.",
    hint: "The queen can check along the g-file while attacking a rook.",
    explanation: "Qxg5+ attacks the rook on f4. After taking it, meet Re1+ by moving the king to the empty d8 square.",
    choices: [
      { line: "d8g5 e4g2 g5f4 a1e1 e8d8", score: "272" },
      { line: "b7b5 a1e1 d8g5 e4g2 d7e5", score: "-46" },
      { line: "d8e7 a4d1 e8c8 d1g4 e7e5", score: "-416" },
    ],
    branch: "d8g5 f4g4 g5g4 e4g2 e8c8",
  },
  {
    id: "calc-2TDhG", level: 1, title: "Draw in the knight",
    ...position("3r2k1/pp3ppp/1q2p3/2r1R3/8/3PnN2/PP3PPP/R2Q2K1 w - - 0 19", "f2e3"),
    prompt: "How can a rook trade expose a second target?",
    hint: "Imagine the knight recapturing on e5. Look for a queen check.",
    explanation: "The rook trade pulls the knight to e5. Qxe3+ wins a pawn with tempo, leaving the knight for the next move.",
    choices: [
      { line: "c5e5 f3e5 b6e3 g1h1 e3e5", score: "382" },
      { line: "c5c6 d3d4 f7f6 e5e4 b6b2", score: "-411" },
      { line: "c5c7 d3d4 f7f6 e5e4 g7g5", score: "-424" },
    ],
    branch: "c5e5 d1e1 e5e3 e1f2 e3d3",
  },
  {
    id: "calc-2UcXB", level: 1, title: "Pin the queen",
    ...position("4r1k1/ppp2p1p/2b1r1pB/2b5/2P2Q1P/8/P4PP1/3R2K1 w - - 1 27", "h4h5"),
    prompt: "Prepare a pin by changing which piece controls the first rank.",
    hint: "Trade one pair of rooks with check before moving a bishop.",
    explanation: "The two rook checks force the king to h2. Bd6 pins the queen on f4 to that king along the d6–h2 diagonal.",
    choices: [
      { line: "e6e1 d1e1 e8e1 g1h2 c5d6", score: "511" },
      { line: "c5d6 f4d2 g6h5 h6f4 e6g6", score: "41" },
      { line: "g6h5 f4g5 e6g6 g5c5 g6h6", score: "-4" },
    ],
    branch: "e6e1 g1h2 e1d1 f4g5 c5d4",
  },
  {
    id: "calc-2Pu43", level: 1, title: "One more check",
    ...position("1qr3k1/6pp/1pP1p3/p2n1p2/PbBPp3/1Q2P3/1BR2PPP/6K1 b - - 0 25", "c8c6"),
    prompt: "Can you win a knight even if Black takes your rook?",
    hint: "After the rook falls on c2, check before recapturing.",
    explanation: "Bxd5 wins the knight. Bxe6+ takes a second target with check before the queen recaptures on c2.",
    choices: [
      { line: "c4d5 c6c2 d5e6 g8f8 b3c2", score: "562" },
      { line: "g2g4 g8h8 c4d5 c6c2 b3c2", score: "7" },
      { line: "b2a3 b8d6 c4d5 e6d5 a3b4", score: "-37" },
    ],
    branch: "c4d5 c6c7 d5e6 g8f8 d4d5",
  },
  {
    id: "calc-2UcP8", level: 1, title: "Strip the shelter",
    ...position("4rrk1/p2n2pp/1p1bb3/3p4/2pPnp2/2P3qP/PPBB1PPK/R1Q1RNN1 w - - 8 21", "f1g3"),
    prompt: "Which sequence forces mate in three?",
    hint: "Open the diagonal to h2 before the knight jumps.",
    explanation: "The pawn and bishop checks pull the f-pawn off the board. With the king driven to h1, Nf2# ends the game.",
    choices: [
      { line: "f4g3 f2g3 d6g3 h2h1 e4f2", score: "M3" },
      { line: "e4f2 g3h1 f4f3 h1g3 e6h3", score: "-342" },
      { line: "e4d2 g3h1 f4f3 g2g3 d2e4", score: "-491" },
    ],
    branch: "f4g3 h2h1 e4f2",
  },
  {
    id: "calc-2UX5K", level: 2, title: "Interrupt the exchange",
    ...position("1r3rk1/q2Nppbp/p1np1np1/8/1p2P1P1/1P2QP2/PBP4P/1K2RBNR b - - 0 16", "a7e3"),
    prompt: "Which check improves the immediate queen capture?",
    hint: "The d7 knight is attacked. Move it with check before taking the queen.",
    explanation: "Nxf6+ takes a knight with check before the knight on d7 can fall. After Bxf6, take the queen and answer Bxb2 with the king.",
    choices: [
      { line: "d7f6 g7f6 e1e3 f6b2 b1b2", score: "558" },
      { line: "e1e3 f6d7 b2g7 g8g7 f1a6", score: "39" },
      { line: "b2c1 e3a7 g1h3 f6d7", score: "-657" },
    ],
    branch: "d7f6 e7f6 e1e3 f8e8 e3d3",
  },
  {
    id: "calc-2USCD", level: 2, title: "A pawn or a queen",
    ...position("4r2k/pp3q1p/2p1rpP1/4PR2/1P4Q1/1PB3PK/2P5/8 b - - 0 36", "f7g6"),
    prompt: "Calculate through a possible queen exchange.",
    hint: "The e-pawn can capture toward the king. Trace its next two squares.",
    explanation: "The queen exchange brings the white king to g4. After Black plays Kg8, f7+ checks the king and uncovers the bishop’s control of h8.",
    choices: [
      { line: "e5f6 g6g4 h3g4 h8g8 f6f7", score: "252" },
      { line: "g4f4 f6e5 c3e5 h8g8 f5g5", score: "35" },
      { line: "g4f3 f6e5 c3e5 h8g8 e5d4", score: "-233" },
    ],
    branch: "e5f6 g6f7 f5g5 e6e1 c3e1",
  },
  {
    id: "calc-2Ubsh", level: 2, title: "Keep the attack alive",
    ...position("2kr3r/ppp2pp1/4qn1p/2b1N3/4P3/2P3Pb/PPQ2PBP/R1B2RK1 w - - 1 14", "e5d3"),
    prompt: "What happens if White takes your other bishop?",
    hint: "Clear the h3 square for the queen.",
    explanation: "Bxg2 clears h3 and attacks the f1 rook. After Nxc5, Qh3 threatens mate on h1. White’s f3 makes room for the king but leaves the rook.",
    choices: [
      { line: "h3g2 d3c5 e6h3 f2f3 g2f1", score: "485" },
      { line: "c5d6 f2f3 h3g2 g1g2 g7g5", score: "-120" },
      { line: "d8d3 c2d3 h6h5 g2h3 e6h3", score: "-213" },
    ],
    branch: "h3g2 f1e1 d8d3 c2d3 g2e4",
  },
  {
    id: "calc-2UZGO", level: 2, title: "Deflect the rook",
    ...position("4Q3/p5pk/8/4p1q1/7p/2P3r1/PP4P1/4R1K1 w - - 3 30", "e8e5"),
    prompt: "Which checks take the e1 rook away from its queen?",
    hint: "Use both ranks next to the white king.",
    explanation: "Rxg2+ drives the king to h1. Rg1+ forces the rook away from the e-file, leaving the queen on e5 undefended.",
    choices: [
      { line: "g3g2 g1h1 g2g1 e1g1 g5e5", score: "666" },
      { line: "g5g6 e5e4 h4h3 e4g6 h7g6", score: "-39" },
      { line: "g5e5 e1e5 g7g5 g1h2 h7g6", score: "-63" },
    ],
    branch: "g3g2 g1f1 g2g1 f1e2 g5e5",
  },
  {
    id: "calc-2Tu7O", level: 2, title: "A second capture",
    ...position("r1b2rk1/pp1n2pp/2pb2q1/3p4/3Pn2B/2N1PN2/PPQ1BPPP/R4RK1 w - - 9 14", "h4g3"),
    prompt: "Calculate both queen captures and the move in between.",
    hint: "When White takes on g6, search for a knight check before recapturing.",
    explanation: "Nxg3 takes a bishop. When White takes the queen on g6, Nxe2+ takes the other bishop before the h-pawn recaptures on g6.",
    choices: [
      { line: "e4g3 c2g6 g3e2 c3e2 h7g6", score: "400" },
      { line: "d6g3 h2g3 e4g3 c2g6 g3e2", score: "-200" },
      { line: "e4c3 c2c3 d6g3 f2g3 g6h6", score: "-208" },
    ],
    branch: "e4g3 e2d3 g3e4 c3e4 d5e4",
  },
  {
    id: "calc-2UTEA", level: 2, title: "Break the shield",
    ...position("4r1r1/5ppk/5n1p/p2p4/5Q1R/2q1PP2/P4P1P/6RK b - - 5 34", "c3e5"),
    prompt: "Find mate in three against a defended king.",
    hint: "Clear g7, then look for a queen check supported by the h-rook.",
    explanation: "The sacrifice on g7 draws the defending rook away from g8. Qxh6+ forces Kg8 and the rook on h4 supports Qh8#.",
    choices: [
      { line: "g1g7 g8g7 f4h6 h7g8 h6h8", score: "M3" },
      { line: "f4e5 e8e5 h4a4 e5e6", score: "-493" },
      { line: "g1b1 e5f4 h4f4 h7h8 b1g1", score: "-499" },
    ],
    branch: "g1g7 h7h8 f4h6 f6h7 g7h7",
  },
  {
    id: "calc-2UXkj", level: 3, title: "Race to the last rank",
    ...position("1r6/2p2pp1/5k1p/2PPR3/1p1K1P2/8/5P1P/8 w - - 2 36", "d5d6"),
    prompt: "Calculate the pawn race and stop White promoting first.",
    hint: "Remove the more advanced pawn before pushing the b-pawn.",
    explanation: "Trading on d6 leaves White with one passed pawn. The b-pawn reaches b2 and the rook switches to d8 in time to block promotion.",
    choices: [
      { line: "c7d6 c5d6 b4b3 e5e1 b3b2 d6d7 b8d8", score: "220" },
      { line: "b8d8 e5e1 c7d6 c5c6 d6d5", score: "-185" },
      { line: "b4b3 d6c7 b8c8 d4c3 c8c7", score: "-189" },
    ],
    branch: "c7d6 e5e2 d6c5 d4c5 b4b3",
  },
  {
    id: "calc-1dhI6", level: 3, title: "The king hunt",
    ...position("5R2/p1R1Q1pk/1p2b2p/4q3/4P3/P2rB3/6PP/6K1 w - - 10 30", "e3h6"),
    prompt: "Find four consecutive checks that end in mate.",
    hint: "Begin with the queen on the diagonal to g1. Keep the rook for the next check.",
    explanation: "Qd4+ drives the king to f1 in this line. The rook check brings it up the board, where Qd3+ and Rf1# close the net.",
    choices: [
      { line: "e5d4 g1f1 d3d1 f1e2 d4d3 e2f2 d1f1", score: "M4" },
      { line: "h7h6 f8h8 h6g6 e7e8 g6f6", score: "-611" },
      { line: "d3d1 g1f2 e5b2 f2g3 d1d3", score: "-660" },
    ],
    branch: "e5d4 h6e3 d4e3 g1h1 d3d1",
  },
  {
    id: "calc-2Ub5H", level: 3, title: "Open the diagonal",
    ...position("3r3k/p2r4/1p2Rq2/2p2P1p/3p1Qb1/P2B4/1P4P1/6K1 b - - 0 33", "f6f8"),
    prompt: "How can you turn a rook sacrifice into a queen attack?",
    hint: "Check along the h-file before moving the queen.",
    explanation: "Rh6+ draws the rook to h7. After the queen checks on e5 and the rooks come off, f6+ uncovers the bishop on d3 and attacks the queen on g7.",
    choices: [
      { line: "e6h6 d7h7 f4e5 f8g7 h6h7 h8h7 f5f6", score: "406" },
      { line: "f4e5 h8g8 f5f6 g4e6 e5g5", score: "-80" },
      { line: "e6g6 d8e8 f5f6 d7h7 g6g5", score: "-223" },
    ],
    branch: "e6h6 f8h6 f4h6 d7h7 h6f6",
  },
  {
    id: "calc-2HPDm", level: 3, title: "The second knight",
    ...position("5rr1/pp3qbk/1n1p3p/5p1N/3P1P2/5N1Q/PP4P1/R4RK1 b - - 0 23", "b6d5"),
    prompt: "Find a way to attack the queen after sacrificing both knights.",
    hint: "Check with the f3 knight before moving the knight on h5.",
    explanation: "Ng5+ draws the h-pawn to g5. Nf6+ brings the king to g6. The f-pawn recaptures on g5 and can then take the queen when it captures on f6.",
    choices: [
      { line: "f3g5 h6g5 h5f6 h7g6 f4g5 f7f6 g5f6", score: "542" },
      { line: "a1e1 h7h8 a2a3 f8e8 e1e8", score: "13" },
      { line: "f1e1 h7h8 e1e2 f7g6 a1e1", score: "5" },
    ],
    branch: "f3g5 h7g6 g5f7 g7d4 g1h1",
  },
  {
    id: "calc-2UVWa", level: 3, title: "Count to the end",
    ...position("r4r2/p3Q1k1/1pq1p1pp/8/5N2/8/P4PPP/3R2K1 b - - 0 30", "f8f7"),
    prompt: "Can a queen sacrifice come out ahead? Calculate all five moves.",
    hint: "Start with a knight check. Keep track of both rooks and the queen on c6.",
    explanation: "The checks on d8 and f7 draw both rooks into the combination. Nxd8+ takes a rook with check and the knight takes the queen on c6 next.",
    choices: [
      { line: "f4e6 g7g8 d1d8 a8d8 e7f7 g8f7 e6d8 f7f6 d8c6", score: "523" },
      { line: "e7e6 c6e6 f4e6 g7h7 h2h3", score: "-449" },
      { line: "e7b4 e6e5 f4d3 c6c2", score: "-466" },
    ],
    branch: "f4e6 c6e6 e7e6 a8f8 e6d6",
  },
  {
    id: "calc-2U2xE", level: 3, title: "Promotion under fire",
    ...position("2kr1b1r/ppp2p2/2n2pq1/1P1p4/8/P1N1Q1B1/2P2PpP/R2R2K1 b - - 0 19", "d5d4"),
    prompt: "Can you let Black take your queen and promote a pawn?",
    hint: "White can lose a queen on e3 if the b-pawn gets through. Look for a rook check.",
    explanation: "The rook check on d8 pulls the king away from c8. The pawn captures on b7, the bishop stops Black’s countercheck and b8=Q restores the queen.",
    choices: [
      { line: "b5c6 d4e3 d1d8 c8d8 c6b7 e3f2 g3f2 d8d7 b7b8q", score: "291" },
      { line: "e3e4 d4c3 e4g6 f7g6 b5c6", score: "-270" },
      { line: "e3d3 d4c3 d3g6 f7g6 b5c6", score: "-270" },
    ],
    branch: "b5c6 f8c5 e3f4 c5d6 c6b7",
  },
];

export function calculationLine(fen: string, line: string) {
  const game = new Chess(fen);
  return line.split(" ").map(move => game.move(move));
}

export function calculationStudy(card: CalculationCard) {
  const choices = card.choices.map(choice => {
    const moves = calculationLine(card.fen, choice.line);
    return { moves, first: moves[0], score: choice.score };
  });
  const main = choices[0].moves;
  const branch = calculationLine(card.fen, card.branch);
  // Display in notation order so the best move isn't always the first button.
  const candidates = choices.slice().sort((a, b) => a.first.san.localeCompare(b.first.san, "en"));
  return { main, branch, candidates, choices };
}

export function tryMove(fen: string, uci: string): Move | undefined {
  try {
    const move = new Chess(fen).move(uci);
    return move.lan === uci ? move : undefined;
  } catch { return; }
}

// Predictions are hypotheses. A different legal reply can be equally strong.
// Credit requires exploring two distinct candidates and solving the full line.
export function passedCalculation(answer: CalculationAnswer) {
  const card = calculationCards.find(item => item.id === answer.id);
  if (!card || answer.candidates.length < 2 || answer.candidates.length > 3 ||
      new Set(answer.candidates.map(item => item.move)).size !== answer.candidates.length) return false;
  if (card.choices[0].line !== answer.line.join(" ")) return false;
  return answer.candidates.every(({ move, reply }) => {
    if (!card.choices.some(choice => choice.line.split(" ")[0] === move)) return false;
    const start = tryMove(card.fen, move);
    return start && !!tryMove(start.after, reply);
  });
}
