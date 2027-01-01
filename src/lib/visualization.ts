import { Chess, DEFAULT_POSITION, type Move, type Square } from "chess.js";

export const visionSkills = [
  { kind: "squares", name: "Square vision", description: "Find squares, trace attacks and spot safe moves from both sides." },
  { kind: "recall", name: "Position recall", description: "Study a position, hide the pieces and rebuild it from memory." },
  { kind: "track", name: "Move tracking", description: "Follow the moves in your head and rebuild the final position." },
  { kind: "mate", name: "Blindfold mates", description: "Imagine the line, then play checkmate in one on the empty board." },
] as const;

export type VisionKind = typeof visionSkills[number]["kind"];
export const visionLevels = ["Basic", "Intermediate", "Advanced", "Expert"] as const;
type Level = 0 | 1 | 2 | 3;
type Coverage = { rule: "reach" | "both" | "safe"; pieces: string[] };
type Base = { id: string; level: Level; title: string; tip: string; side: "white" | "black" };
export type VisionDrill = Base & (
  | { kind: "squares"; targets: string[]; coverage?: Coverage }
  | { kind: "recall"; fen: string }
  | { kind: "track" | "mate"; fen: string; line: string }
);
export type VisionAnswer = { id: string; answers: string[] };

function coordinates(id: string, title: string, side: Base["side"], targets: string, tip: string): VisionDrill {
  return { id: "vis-" + id, level: 0, title, side, kind: "squares", targets: targets.split(" "), tip };
}

// The first piece determines the board perspective. The targets are checked
// against chess.js in tests without setting up 18 boards at page load.
function coverage(rule: Coverage["rule"], id: string, title: string, pieces: string, targets: string, tip: string): VisionDrill {
  const level = rule === "reach" ? 1 : rule === "both" ? 2 : 3;
  const side = pieces[0] === "w" ? "white" : "black";
  return {
    id: "vis-" + id, title, level, side, kind: "squares", tip,
    targets: targets.split(" "), coverage: { rule, pieces: pieces.split(" ") },
  };
}

function diagram(level: Level, id: string, title: string, fen: string, tip: string): VisionDrill {
  return { id: "vis-" + id, title, level, side: fen.includes(" w ") ? "white" : "black", kind: "recall", fen, tip };
}

function sequence(kind: "track" | "mate", level: Level, id: string, title: string, fen: string, line: string, tip: string): VisionDrill {
  // Every mating line ends with the learner on move. Track from the first mover’s side otherwise.
  const switchSides = kind === "mate" && line.split(" ").length % 2 === 1;
  const white = fen.includes(" w ") !== switchSides;
  return { id: "vis-" + id, title, level, side: white ? "white" : "black", kind, fen, line, tip };
}

export const visionDrills: VisionDrill[] = [
  coordinates("centre", "Around the centre", "white", "d4 e4 d5 e5 c3 f3 c6 f6",
    "Start with the four central squares. The c- and f-files sit just outside them."),
  coordinates("corners", "From the corners", "black", "a1 a8 h1 h8 b2 b7 g2 g7",
    "From Black’s side, h8 is the near left corner. The g-file is one step to its right."),
  coordinates("diagonal", "Long diagonals", "white", "a1 b2 c3 d4 e5 f6 g7 h8 a8 c6 f3 h1",
    "On a diagonal, each step changes both the file and the rank by one."),
  coordinates("ranks", "Across the board", "black", "a2 c2 e2 g2 b7 d7 f7 h7 c4 f5",
    "From Black’s side, the seventh rank is the second row from the bottom."),
  coordinates("knight", "Knight’s reach", "white", "b3 b5 c2 c6 e2 e6 f3 f5",
    "All eight squares are a knight move from d4. Each jump changes the square colour."),
  coordinates("far", "Far and near", "black", "c8 a3 e6 g1 h5 d2 b7 f4 g6 c1 a5 d8",
    "Anchor the files on h and a. Count from whichever edge is closer."),

  coverage("reach", "knight-rim", "Edge knight", "wNa4", "b6 c5 c3 b2",
    "From the edge, the knight has only four landing squares. Pair the short file change with the longer rank change."),
  coverage("reach", "bishop-line", "From the fianchetto", "bBg7", "f8 h8 f6 h6 e5 d4 c3 b2 a1",
    "Trace the long diagonal to a1 first, then find the three short rays back to the edges."),
  coverage("reach", "king-ring", "The king’s ring", "wKe3", "d4 e4 f4 d3 f3 d2 e2 f2",
    "Picture a three-by-three box with the king at its centre. The eight surrounding squares form its ring."),
  coverage("reach", "central-knight", "Eight jumps", "bNe5", "d7 f7 c6 g6 c4 g4 d3 f3",
    "Work in pairs. Find the two jumps to each of the c-, d-, f- and g-files."),
  coverage("reach", "open-rook", "Open lines", "wRc6", "c8 c7 a6 b6 d6 e6 f6 g6 h6 c5 c4 c3 c2 c1",
    "The rook has seven destinations on its file and seven on its rank, wherever it starts."),
  coverage("reach", "central-bishop", "Four diagonals", "bBe4", "a8 b7 h7 c6 g6 d5 f5 d3 f3 c2 g2 b1 h1",
    "Each step changes file and rank together. Only the ray toward a8 lasts four steps."),

  coverage("both", "meet-rooks", "Rooks across the board", "wRc2 wRf7", "c7 f2",
    "Each rook’s file crosses the other rook’s rank once."),
  coverage("both", "knight-duo", "Overlapping jumps", "bNd4 bNf4", "e6 e2",
    "The knights sit two files apart. Look for jumps that meet on the file in between."),
  coverage("both", "crossfire", "Knight and bishop", "wNf3 wBc5", "d4 g1",
    "Follow the bishop’s two diagonals and check which squares a knight can reach in one jump."),
  coverage("both", "queen-guard", "Queen and rook", "bQe6 bRc4", "c8 c6 e4 g4",
    "Trace the rook’s rank and file. Keep only squares on a line from the queen."),
  coverage("both", "queen-knight", "Close support", "wQd4 wNf5", "g7 d6 h4 e3",
    "Check all the knight’s jumps against the queen’s straight lines and diagonals."),
  coverage("both", "queen-bishop", "Two long ranges", "bQc6 bBf4", "c7 d6 h6 c1",
    "Follow the bishop’s rays until they cross a line from the queen."),

  coverage("safe", "dodge-rook", "Avoid the file", "wNd4 bRb6", "f5 f3 c2 e2",
    "Remove the rook’s file and rank from the knight’s eight candidate squares."),
  coverage("safe", "dodge-knight", "Past the knight", "bBe5 wNd3", "b8 h8 c7 g7 d6 f6 d4 c3 g3 h2 a1",
    "Mark the knight’s jumps in your head before tracing the bishop’s diagonals."),
  coverage("safe", "rook-lanes", "Rook through traffic", "wRc4 bBg7 bNf5", "c8 c7 c6 c5 a4 b4 e4 f4 g4 c2 c1",
    "The bishop and knight cover different parts of the rook’s route. Trace each line from c4."),
  coverage("safe", "guarded-exits", "King’s escape routes", "bKe5 wRd1 wBg2", "e6 f6 f5 f4",
    "The rook rules out the d-file. The bishop cuts diagonally through the king’s neighbourhood."),
  coverage("safe", "dodge-queen", "Escape the queen", "wNf4 bQb6 bPg4", "d5 h5 d3 e2 g2",
    "Check the queen’s lines first. A black pawn attacks one rank toward White."),
  coverage("safe", "thread-needle", "Between the guards", "bRd5 wBc3 wNf6 wRg2", "d8 d6 b5 c5 f5 d3 d1",
    "Check each empty square on the d-file and fifth rank against all three opposing pieces."),

  diagram(0, "opposition", "Opposition", "8/3k4/8/3K4/3P4/8/8/8 w - - 0 1",
    "All three pieces share the d-file. The white king is just ahead of the pawn, with one empty square between the kings."),
  diagram(0, "two-kings", "Three in a row", "8/8/8/8/2KPk3/8/8/8 b - - 0 1",
    "The pawn splits the two kings. Place all three on rank four."),
  diagram(0, "distant-bishop", "Distant bishop", "7k/7p/8/3B4/8/8/K7/8 w - - 0 1",
    "Connect the bishop to h1 on the long diagonal. The black king and pawn share the h-file."),
  diagram(0, "escort", "Two runners", "8/8/2k5/1p6/6P1/5K2/8/8 b - - 0 1",
    "Group each pawn with the king beside it. One pair is the half-turn image of the other."),
  diagram(0, "rook", "Rook and passer", "6k1/8/3r4/8/4P3/2K5/8/4R3 w - - 0 1",
    "Use the e-file as an anchor. The white rook stands behind its own passed pawn."),
  diagram(0, "last-rank", "Cut off", "5k2/2R5/2pp4/8/8/6K1/8/8 b - - 0 1",
    "The rook stands one rank above the connected pawns. The two kings stand on adjacent files."),

  diagram(1, "near-promotion", "One step short", "4k3/2P5/1K4p1/8/8/5r2/8/8 w - - 0 1",
    "The white king protects the advanced pawn diagonally. The rook is on the opposite wing."),
  diagram(1, "wings", "Opposite wings", "2k5/1p6/3b4/8/8/5N2/6P1/6K1 b - - 0 1",
    "Start with the two kings, then place each minor piece in relation to its own pawn."),
  diagram(1, "bishops", "Opposite colours", "8/6k1/4b2p/4P3/8/2B5/6K1/8 w - - 0 1",
    "Both kings share the g-file. The bishops stand on opposite square colours."),
  diagram(1, "passed-pair", "Two connected passers", "1r6/5k2/8/2PP4/8/R7/7K/8 b - - 0 1",
    "The c- and d-pawns share the fifth rank. The rooks occupy neighbouring files to their left from White’s view."),
  diagram(1, "chain", "Linked pawns", "6k1/8/3p4/4p3/3P4/2P2N2/8/6K1 w - - 0 1",
    "The two short pawn chains lean in opposite directions. Both kings are on the g-file."),
  diagram(1, "rook-duel", "Two files apart", "2r5/8/5k2/5p2/6P1/1P1K4/8/4R3 b - - 0 1",
    "Remember the two rooks on the back ranks and the pawn immediately in front of the black king."),

  diagram(2, "blockade", "Blockade on d5", "6k1/5p2/4p3/3n4/3P4/5N2/5P2/6K1 w - - 0 1",
    "The kings share the g-file, with a pawn on each side’s f-file. The black knight stops the white d-pawn."),
  diagram(2, "minor-pair", "Parallel knights", "8/5k2/2p4p/5n2/2N2P2/P5P1/2K5/8 w - - 0 1",
    "The knights sit one rank apart. One pawn shares the white knight’s rank and another shares its file."),
  diagram(2, "outposts", "Two strongholds", "1r4k1/5pp1/8/2n5/3N4/8/1PP5/1K4R1 b - - 0 1",
    "Notice the two pairs of pawns. The rooks line up with the opposing kings."),
  diagram(2, "third-rank", "Rook behind the line", "r5k1/5pp1/7p/8/4P3/5RP1/6KP/8 b - - 0 1",
    "Group the rooks with their ranks first. One rook is level with the g-pawn."),
  diagram(2, "central-post", "One central knight", "2r3k1/1p4p1/3b4/4N3/3P4/2P5/6P1/3R2K1 w - - 0 1",
    "Use e5 as the centre. Place the two white pawns that lead up to the knight."),
  diagram(2, "batteries", "Doubled rooks", "5rk1/6pp/p4r2/8/7P/3R4/PP6/2KR4 b - - 0 1",
    "Each side has two rooks on one file. Picture the empty square between each pair."),

  diagram(3, "split-wings", "Bishops on the wings", "r5k1/pb3p2/1p6/8/8/6P1/5PBP/R5K1 w - - 0 1",
    "Picture the two fianchettos first. Both rooks sit on the a-file."),
  diagram(3, "queen-rook", "Heavy pieces", "2r3k1/p4pp1/4q3/8/8/1PQ5/P4PP1/4R1K1 w - - 0 1",
    "The white rook shares the black queen’s file. The black rook shares the white queen’s file."),
  diagram(3, "minor-battle", "Knights against bishops", "2k5/1b2b3/pp4p1/3p4/2NP4/P4NP1/1P4K1/8 b - - 0 1",
    "Pair the locked d-pawns, then place both bishops on the seventh rank."),
  diagram(3, "open-d", "Open d-file", "3r2k1/p4pp1/4p3/5b2/2B5/2P2N2/P4PP1/3R2K1 w - - 0 1",
    "Start with the rooks on the open d-file. The bishops sit one rank apart."),
  diagram(3, "isolated", "An isolated pawn", "2rq2k1/1p3pp1/4pn2/8/3P4/5N2/P1Q2PP1/3R2K1 b - - 0 1",
    "The isolated white d-pawn has a rook behind it. The two knights share a file."),
  diagram(3, "symmetry", "Broken symmetry", "1r4k1/p4pb1/4n1p1/2p5/2P5/2N3P1/P4PB1/1R4K1 b - - 0 1",
    "The two formations almost mirror each other. Remember where the knights break the pattern."),

  sequence("track", 0, "king-steps", "Two king steps", "8/8/5k2/8/4P3/2K5/8/8 w - - 0 1", "Kd4 Ke6",
    "Keep the pawn fixed on e4. Both kings move one file closer to it."),
  sequence("track", 0, "wing-run", "Opposite advances", "8/5k1p/8/8/8/8/P1K5/8 b - - 0 1", "h5 a4",
    "Both pawns moved two squares. Check the fourth and fifth ranks from Black’s side."),
  sequence("track", 0, "exchange", "A pawn exchange", "4k3/2p5/8/8/8/8/3P4/4K3 w - - 0 1", "d4 c5 dxc5",
    "When a pawn captures, erase its old square and the opposing pawn. The kings stayed put."),
  sequence("track", 0, "intercept", "A rook check", "3r2k1/5pp1/8/8/8/8/5PP1/2R3K1 b - - 0 1", "Rd1+ Rxd1",
    "Both rooks visit d1. Only the white rook remains there after the exchange."),
  sequence("track", 0, "rook-turn", "Turn the corner", "4k3/8/3p4/8/8/8/R7/6K1 w - - 0 1", "Ra8+ Kd7 Ra7+",
    "Follow the rook up the a-file. It finishes one rank below the first check."),
  sequence("track", 0, "knight-fork", "A fork with check", "7k/8/8/7n/8/8/8/1K4R1 b - - 0 1", "Nf4 Kc1 Ne2+",
    "The knight finishes on e2 with a fork. The king and rook on c1 and g1 are both under attack."),

  sequence("track", 1, "castle", "Opposite castles", "r3k2r/5p2/8/8/8/8/5P2/R3K2R w KQkq - 0 1", "O-O O-O-O Rfc1+ Kb7",
    "Castling moves two pieces. Rfc1 tells you the rook from f1 moved again, leaving the a1 rook in place."),
  sequence("track", 1, "passing", "Passing capture", "6k1/3p4/8/4P3/8/8/1P6/6K1 b - - 0 1", "d5 exd6 Kf7 d7",
    "The en passant capture removes the pawn from d5. White’s pawn lands on d6 before advancing again."),
  sequence("track", 1, "retake", "Three on one square", "2r3k1/8/2p5/3p4/2B5/8/8/2R3K1 w - - 0 1", "Bxd5+ cxd5 Rxc8+ Kg7",
    "Clear the bishop and black rook. Only the c-pawn survives the pawn exchange on d5."),
  sequence("track", 1, "bishop-trade", "Crossing bishops", "8/1b1k4/8/4p3/8/5P2/4K1B1/8 b - - 0 1", "Bxf3+ Bxf3 Ke6 Ke3",
    "Both bishops visit f3, and only White’s remains. Finish with both kings on the e-file."),
  sequence("track", 1, "rook-lift", "Rook lift", "6k1/5pp1/8/8/8/8/P7/R5K1 w - - 0 1", "Rb1 Kh7 Rb4 Kg6",
    "The rook uses b1 to get around its own pawn. The black king moves to h7 and then to g6."),
  sequence("track", 1, "advance", "A protected passer", "8/8/4k3/1pp5/4N3/6P1/4K3/8 b - - 0 1", "c4 Nc3 b4 Ne4",
    "The knight comes back to e4. Both black pawns now stand on the fourth rank."),

  sequence("track", 2, "promotion", "A new piece", "7k/1P6/8/8/7p/8/6K1/8 w - - 0 1", "b8=Q+ Kh7 Qe5 h3+ Kxh3",
    "Replace the b-pawn with a queen. The other pawn advances with check and disappears on h3."),
  sequence("track", 2, "underpromotion", "Knight from a pawn", "8/7k/1R6/8/P7/8/2p2K2/8 b - - 0 1", "c1=N Ke3 Nd3 Kxd3 Kg7",
    "The pawn becomes a knight for just two turns. Remember where the white king captures it."),
  sequence("track", 2, "rook-raid", "A rook raid", "3r2k1/1p3p2/8/4N3/8/8/P7/6K1 w - - 0 1", "Nxf7 Kxf7 Kf2 Rd2+ Ke3 Rxa2",
    "The knight disappears on f7. Follow the rook down to d2 and then along to a2."),
  sequence("track", 2, "king-chase", "Back to c2", "6k1/5p2/8/8/8/8/1KP4r/5R2 b - - 0 1", "Rxc2+ Kb3 Rc5 Kb4 Rc2",
    "The rook ends on the first square it captured on. White’s king has travelled two ranks."),
  sequence("track", 2, "open-centre", "Open the centre", "3r2k1/4b3/2p1p3/8/3P1B2/2P5/8/3R2K1 w - - 0 1", "d5 cxd5 c4 dxc4 Rxd8+ Bxd8",
    "Both rooks leave the board on d8. Trace the black c-pawn all the way to c4."),
  sequence("track", 2, "switch", "Changing files", "3r2k1/5pp1/8/8/2N5/8/5PP1/4R1K1 b - - 0 1", "Rd4 Ne5 Rd2 Nc4 Rc2 Re4",
    "The knight returns to c4. Keep a separate mental path for each rook."),

  sequence("track", 3, "clear-c8", "Clearing c8", "2K5/2P3k1/8/8/8/8/r7/2R5 w - - 0 1", "Rc5 Kf7 Kd7 Rd2+ Kc6 Ke6 c8=Q+",
    "The king clears c8. The promoted queen shares the c-file with her king and rook."),
  sequence("track", 3, "two-queens", "A double promotion", "r7/6P1/5k2/8/8/2K5/1p6/7R b - - 0 1", "b1=Q Rxb1 Ra3+ Kc4 Kf7 g8=Q+ Kxg8 Rb7",
    "Both promoted queens disappear. Follow the white rook from h1 to b1 and up to b7."),
  sequence("track", 3, "diagonal-shift", "Knight round trip", "2r3k1/p4pp1/5n2/8/8/3B4/P4PP1/4R1K1 w - - 0 1", "Re7 Rc1+ Kh2 Ng4+ Kg3 Nf6 Rxa7 Rc3",
    "The knight loops back to f6. One rook changes rank, the other changes file to take a pawn."),
  sequence("track", 3, "mixed-trades", "Two exchanges", "3r2k1/5pp1/4bn2/8/8/2N5/P3BPP1/3R2K1 b - - 0 1", "Rxd1+ Bxd1 Nd5 Nxd5 Bxd5 a4 Kf8 a5",
    "Remove both rooks, then both knights. The bishops finish on one file."),
  sequence("track", 3, "relay", "A rook relay", "r3k2r/p4pp1/8/8/8/8/P4PP1/R4RK1 w - - 0 1", "Rfe1+ Kf8 Rad1 Rh6 Rd7 Re6 Rxe6 fxe6 Rxa7",
    "Track the rook that left a1 separately. The other rook is traded on e6."),
  sequence("track", 3, "running-pawns", "Race on both wings", "2r5/8/5k2/P5p1/7p/5P2/6K1/1R6 b - - 0 1", "h3+ Kxh3 Rh8+ Kg3 Ra8 Rb5 Ke6 Rxg5 Kd6 a6",
    "The h-pawn pulls the king off g2. Once both black pawns are gone, only the white a-pawn and f-pawn remain."),

  sequence("mate", 0, "escape", "No escape", "6k1/5ppp/8/8/8/3R4/PP4PP/6K1 w - - 0 1", "Rd1 Kh8",
    "The pawns block the king’s escape. The rook needs the whole eighth rank."),
  sequence("mate", 0, "long-sight", "The long diagonal", "7k/8/7p/4b3/8/6q1/PP6/K7 b - - 0 1", "Qf2 a3",
    "The bishop on e5 protects the queen when she takes on b2."),
  sequence("mate", 0, "ladder", "A ladder finish", "6k1/8/p7/8/8/5R2/8/K1R5 w - - 0 1", "Rf7 Kh8",
    "One rook takes away the seventh rank. Slide the other rook all the way up the c-file."),
  sequence("mate", 0, "pawn-sting", "A pawn’s last word", "8/8/8/8/8/5kp1/P6P/7K b - - 0 1", "Kf2 a4",
    "The black king covers g1 and g2. The white h-pawn traps its own king."),
  sequence("mate", 0, "one-rank", "Queen and king", "7k/8/5K2/8/8/8/2Q5/8 w - - 0 1", "Kg6 Kg8",
    "The king covers three squares on the seventh rank. The queen can seal the eighth."),
  sequence("mate", 0, "diagonal-door", "An open diagonal", DEFAULT_POSITION, "f3 e5 g4",
    "The f-pawn left the e1–h4 diagonal and the g-pawn can no longer block the check."),

  sequence("mate", 1, "two-attackers", "Two attackers", "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", "Bc4 Nc6 Qh5 Nf6",
    "The bishop and queen converge on f7. The bishop protects the queen after the capture."),
  sequence("mate", 1, "corner", "Corner net", "4r1k1/pp6/8/8/3n4/8/P7/6K1 b - - 0 1", "Re2 a3 Nf3+ Kh1",
    "The knight covers g1 and protects h2. The rook can give check from the protected square."),
  sequence("mate", 1, "opera", "Deflect the knight", "4kb2/p2n1p2/8/6B1/Q7/8/8/3R2K1 w - - 0 1", "Qb3 a6 Qb8+ Nxb8",
    "The knight has left the d-file. The bishop on g5 guards the rook’s landing square."),
  sequence("mate", 1, "support", "Distant support", "6k1/5ppp/4b3/8/3q4/8/PP3PPP/R5K1 b - - 0 1", "Bd5 b4 Qg4 a4",
    "Trace the bishop from d5 through e4 and f3. It guards the queen’s landing square on g2."),
  sequence("mate", 1, "closed-corner", "Sealed corner", "kr6/pp5p/8/8/8/7N/7K/8 w - - 0 1", "Nf4 h6 Nd5 h5",
    "Black’s own pieces occupy a7, b7 and b8. Jump to c7 to attack the corner."),
  sequence("mate", 1, "horse-bishop", "Two minor pieces", "k3b3/8/8/8/8/2n5/P6P/7K b - - 0 1", "Bd7 a3 Ne2 a4",
    "The knight on e2 covers g1. The bishop controls g2 on the way to checking the king on h1."),

  sequence("mate", 2, "open-file", "Clear the e-file", "r5k1/3p1ppp/8/4P3/8/8/8/4R1K1 b - - 0 1", "d5 exd6 Ra2 d7 Rd2",
    "En passant clears the e-file. The pawn on d7 now guards e8, where the rook gives check."),
  sequence("mate", 2, "shilling", "An early raid", "r1b1kbnr/pppp1ppp/8/4N1q1/2BnP3/8/PPPP1PPP/RNBQK2R w KQkq - 1 5", "Nxf7 Qxg2 Rf1 Qxe4+ Be2",
    "The bishop on e2 cannot move because the queen would check down the e-file. The knight can land on f3."),
  sequence("mate", 2, "offered-queen", "The queen is bait", "rn1qkbnr/ppp2ppp/3p4/4p3/2B1P1b1/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4", "Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7",
    "The queen is gone. The bishop on f7 and knight on e5 limit the king, leaving the other knight to jump in."),
  sequence("mate", 2, "interference", "The first rank", "4r1k1/p1q3pp/8/8/8/8/1P4PP/5R1K b - - 0 1", "a6 b3 Qc3 b4 Re1 Rxe1",
    "Both rooks disappear. The queen uses the first rank to deliver mate."),
  sequence("mate", 2, "arabian", "Knight on guard", "1r4k1/p7/8/8/8/2N5/1R6/6K1 w - - 0 1", "Nd5 a5 Rb7 Ra8 Nf6+ Kh8",
    "The knight guards h7 and g8. From h7 the rook cuts off the seventh rank and checks along the h-file."),
  sequence("mate", 2, "crossing-lines", "A broken shelter", "5b1k/4q2p/8/8/6b1/8/PP1N4/2KR4 b - - 0 1", "Bf5 Nb3 Qd6 Nd2 Qa3 bxa3",
    "One bishop guards c2 and b1. The other uses the newly opened a3–c1 diagonal."),

  sequence("mate", 3, "smother", "The last jump", "5rk1/6pp/3N4/8/4Q3/8/6PP/6K1 w - - 0 1", "Qe6+ Kh8 Nf7+ Kg8 Nh6+ Kh8 Qg8+ Rxg8",
    "The rook on g8 takes away the last escape square. A knight can jump over the king’s shelter."),
  sequence("mate", 3, "anastasia", "Open the h-file", "6k1/r7/3q4/5n2/8/8/P5PP/R5K1 b - - 0 1", "Nd4 a3 Ne2+ Kh1 Qg3 a4 Qxh2+ Kxh2",
    "The knight on e2 controls g1 and g3. The pawn blocks g2, so a rook check on the h-file is decisive."),
  sequence("mate", 3, "knight-promotion", "An unexpected knight", "3rkb2/p2pnp2/6P1/8/7B/8/7P/6K1 w - - 0 1", "h3 a6 g7 a5 g8=N a4 Bg5 a3",
    "The knight on g8 can check from f6. The black king is surrounded by five of its own pieces."),
  sequence("mate", 3, "castle-net", "Into the corner", "r1b1k3/5ppp/3q4/8/8/8/P4PPP/4K2R b Kq - 0 1", "Be6 O-O Bd5 a4 O-O-O a5 Qg6 a6",
    "Both kings have castled. The bishop on d5 now supports the queen’s capture on g2."),
  sequence("mate", 3, "double-rook", "A second wave", "4r2k/5ppp/8/q7/2Q5/8/8/R3R1K1 w - - 0 1", "Qxf7 Rg8 Re8 Qd8 Rxd8 Rxd8 Re1 Rf8",
    "The queen stands one step from the rook on f8. Capturing it gives check all along the eighth rank."),
  sequence("mate", 3, "pursuit", "A king on the run", "8/5k2/8/7q/8/2K5/8/8 b - - 0 1", "Qf5 Kb4 Ke6 Ka4 Qf8 Ka5 Kd5 Ka4 Kc5 Ka5",
    "The black king closes the escape route through b5. The queen can cover the entire a-file."),
];

export function visionStudy(drill: VisionDrill) {
  if (drill.kind === "squares") return { targets: drill.targets, moves: [] as Move[], fen: undefined };
  const game = new Chess(drill.fen);
  const moves = "line" in drill ? drill.line.split(" ").map(san => game.move(san, { strict: true })) : [];
  const targets = game.board().flatMap(rank => rank.flatMap(p => p ? [p.color + p.type.toUpperCase() + p.square] : []));
  return { targets, moves, fen: game.fen() };
}

export function visionMate(fen: string, uci: string) {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return;
  const game = new Chess(fen);
  try {
    const move = game.move(uci);
    if (game.isCheckmate() && move.lan === uci) return move;
  } catch { return; }
}

export function passedVisualization({ id, answers }: VisionAnswer) {
  const drill = visionDrills.find(item => item.id === id);
  if (!drill) return false;
  const { fen, targets } = visionStudy(drill);
  if (drill.kind === "mate") return answers.length === 1 && !!visionMate(fen!, answers[0]);
  // Pieces of the same colour and type are interchangeable. Order is randomized.
  return answers.length === targets.length && new Set(answers).size === answers.length &&
    answers.every(answer => targets.includes(answer));
}

export function visionSquare(target: string) {
  return target.slice(-2) as Square;
}
