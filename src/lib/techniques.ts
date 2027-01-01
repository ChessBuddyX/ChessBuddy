import { Chess, type Move } from "chess.js";
import { endgameStudies, type EndgameTrack, type endgameLevels } from "./endgames";
import { checkmatePositions } from "./checkmatePositions";
import { endgamePractice, type EndgamePool } from "./endgamePositions";
import type { Exercise, Lesson } from "./learn";

export type TechniqueGroup = "checkmates" | "endgames";
type TechniqueBase = Lesson & {
  level: typeof endgameLevels[number];
  plan: string;
  mistake: string;
  fen: string;
};

export type Technique = TechniqueBase & (
  | { group: "checkmates"; goal: "Mate"; positions: readonly string[] }
  | ({ group: "endgames"; track: EndgameTrack; goal: "Win" | "Draw" } & EndgamePool)
);

type Guide = Omit<TechniqueBase, "exercises"> & (
  | { goal: "Mate"; id: keyof typeof checkmatePositions }
  | { goal: "Win" | "Draw"; track?: EndgameTrack }
) & {
  line: string;
  notes: [prompt: string, hint: string, explanation: string][];
};

// Alternate learner moves and illustrative replies. Derive every diagram from
// the same line so the board, reply notation and progress IDs stay in sync.
function technique({ line, notes, ...input }: Guide, opening?: Move): Technique {
  const game = new Chess(input.fen);
  const moves = line.split(" ");
  let previous = opening;
  const exercises = notes.map(([prompt, hint, explanation], index) => {
    const fen = game.fen();
    const initialFen = previous?.before;
    const lastMove = previous && { from: previous.from, to: previous.to };
    const move = game.move(moves[2 * index]);
    const response = moves[2 * index + 1];
    const reply = response ? game.move(response) : undefined;
    previous = reply;
    return {
      id: input.id + "-" + (index + 1), fen, move: move.lan,
      prompt, hint, explanation, initialFen, lastMove, reply: reply?.san,
      finalReply: reply && game.isGameOver() ? { from: reply.from, to: reply.to, after: reply.after } : undefined,
    };
  });
  if (input.goal === "Mate") {
    return { ...input, group: "checkmates", positions: checkmatePositions[input.id], exercises };
  }
  return { ...input, ...endgamePractice[input.id], group: "endgames", track: input.track ?? "pawns", exercises };
}

// Endgame studies have no castling or en passant rights.
export function mirrorEndgame(fen: string) {
  return fen.replace(/^[^ ]+/, board =>
    board.split("/").map(rank => [...rank].reverse().join("")).join("/"));
}

// Apply the same file reflection to SAN, coordinates, UCI and references
// such as "g-pawn". The rank and the player's colour stay unchanged.
export function mirrorFiles(text: string) {
  return text.replace(/[a-h](?=[1-8]|-file|-pawn|x[a-h][1-8])/g, file => "hgfedcba"["abcdefgh".indexOf(file)]);
}

// Personal Training can still review a reflected guided exercise independently of Try.
export function mirroredPosition({ fen, initialFen, lastMove }: Exercise) {
  return {
    fen: mirrorEndgame(fen),
    initialFen: initialFen && mirrorEndgame(initialFen),
    lastMove: lastMove && { from: mirrorFiles(lastMove.from), to: mirrorFiles(lastMove.to) },
  };
}

export const techniques: Technique[] = [
  technique({
    id: "two-rooks", title: "Two rooks", level: "Basic", goal: "Mate",
    plan: "Keep the rooks on different files so they can pass each other. Alternate checks until one rook guards the last escape rank and the other checks on the edge.",
    mistake: "Checking with an undefended rook beside the king lets it take the rook. Move the threatened rook away along the rank it guards.",
    concept: "Use a ladder. One rook seals off a rank while the other gives check. If the king approaches a rook, slide it to safety on the same rank.",
    fen: "8/8/4k3/R7/1R6/8/8/4K3 w - - 0 1",
    line: "b4b6 e6e7 a5a7 e7e8 b6b8",
    notes: [
      ["Check on the sixth rank with the rook furthest back.", "The rook on a5 already closes the fifth rank. Move the b-rook past it.", "Rb6+ drives the king back. The other rook keeps it from returning to the fifth rank."],
      ["Leapfrog the checking rook to cut off the seventh rank.", "Move the rook on a5 two squares up.", "Ra7+ forces the king onto the back rank. Leave this rook on the seventh."],
      ["Deliver mate with the b-rook.", "Cover the eighth rank from b8.", "The two rooks cover adjacent ranks. The king has no escape, and neither rook is within reach."],
    ],
  }),
  technique({
    id: "queen", title: "Queen vs king", level: "Basic", goal: "Mate",
    plan: "Keep the queen a knight’s jump from the enemy king while you shrink its space. Once it reaches the edge, bring your king close to support a checking queen.",
    mistake: "A queen a knight’s jump from a cornered king may leave it no legal move. Check for stalemate before moving your own king.",
    concept: "Use the queen to shrink the king’s box. Once it is small, bring your king closer. Always leave a legal move until you give check.",
    fen: "8/7k/8/4K1Q1/8/8/8/8 w - - 0 1",
    line: "e5f6 h7h8 g5g7",
    notes: [
      ["Bring your king close enough to defend g7.", "Step diagonally toward the corner from e5.", "The queen cuts off the g-file and h6. The king now guards g7 and leaves Black just h8."],
      ["Mate on a square protected by your king.", "Place the queen next to the king on g7.", "The queen controls g8 and h7. Your king protects the queen, so Black cannot capture it."],
    ],
  }),
  technique({
    id: "rook", title: "Rook vs king", level: "Intermediate", goal: "Mate",
    plan: "Use the rook to cut the board into two parts. March your king up behind the barrier. When the two kings face each other, a rook check can force the defender one rank back.",
    mistake: "A check with the kings out of alignment can let the defender approach your rook or slip past the barrier. Try a waiting move first.",
    concept: "Cut the king off with your rook. Bring the kings face to face with a square between them before checking along the edge.",
    fen: "1k6/7R/2K5/8/8/8/8/8 w - - 0 1",
    line: "h7f7 b8a8 c6b6 a8b8 f7f8",
    notes: [
      ["Play a waiting move two files left with the rook.", "Stay on the seventh rank and slide from h7 to f7.", "The rook keeps the barrier. The white king covers b7 and c7, so the black king must move along the edge."],
      ["Take the b-file with your king.", "Move one square left. Keep the rook on the seventh rank.", "The white king covers a7, b7 and c7. Black must step opposite your king."],
      ["Give the final check along the back rank.", "Lift the rook to f8.", "The rook checks along the eighth rank. Your king denies all three squares below it."],
    ],
  }),
  technique({
    id: "two-bishops", title: "Two bishops", level: "Intermediate", goal: "Mate",
    plan: "Place the bishops on neighboring diagonals and support them with your king. Advance the fence one diagonal at a time. Near the corner, use a waiting move to line up the final two checks.",
    mistake: "Moving the bishop that covers the exit too soon gives the king a route back to the center. Check both square colors before moving.",
    concept: "The bishops cover different colors. Use their diagonals as a fence and your king to block the route back toward the center.",
    fen: "k7/8/2K5/8/2BB4/8/8/8 w - - 0 1",
    line: "d4e5 a8a7 c6c7 a7a8 c4b5 a8a7 e5d4 a7a8 b5c6",
    notes: [
      ["Move the d4 bishop toward the center to take away b8.", "From e5 the bishop looks through d6 and c7.", "The bishop covers b8 and the king guards b7. Only a7 remains."],
      ["Bring the king to the seventh rank.", "Step from c6 to c7.", "Your king now covers b6, b7 and b8. The bishop on c4 still guards a6."],
      ["Keep a6 guarded by moving the c4 bishop closer.", "Stop on b5, one step short of a6.", "The bishop is ready to give the final check from c6. The a7 square is still available, so there is no stalemate."],
      ["Check with the bishop on e5 and force the king back.", "From d4 the diagonal runs through c5 and b6 to a7.", "Bd4+ closes a7. Your other bishop takes a6, so Black must go to a8."],
      ["Mate on the diagonal through b7.", "Move the b5 bishop to c6.", "One bishop gives check, the other covers a7, and the king seals the b-file."],
    ],
  }),
  technique({
    id: "bishop-knight", title: "Bishop and knight", level: "Advanced", goal: "Mate",
    plan: "Centralize your king and keep the minor pieces close. If the king runs to the wrong corner, use the knight to cut off its return while the bishop guards diagonal exits. Steer it along the edge toward a corner of the bishop’s color.",
    mistake: "Repeated checks can drive the king back toward the wrong corner. Map the knight’s next two jumps before giving a check.",
    concept: "Drive the king to a corner the same color as your bishop. Here the bishop can check on a8, while the knight must cover the opposite color.",
    fen: "k7/8/2K5/2N5/4B3/8/8/8 w - - 0 1",
    line: "c6c7 a8a7 e4f5 a7a8 c7b6 a8b8 c5a6 b8a8 f5e4",
    notes: [
      ["Uncover the bishop’s check while controlling b8.", "Move your king from c6 to c7, off the long diagonal.", "The bishop checks from e4. Your king closes b7 and b8."],
      ["Make a waiting move with the bishop toward f5.", "Leave the a8 diagonal open to the enemy king.", "The knight guards a6. Bf5 gives Black room to return to a8 without releasing the king toward the center."],
      ["Control a7 with your king and leave b8 open.", "Move diagonally from c7 to b6.", "The white king takes away a7 and b7. Black must step onto b8."],
      ["Use a knight check to send the king back into the corner.", "A knight on a6 attacks b8 and c7.", "Na6+ guards b8 even after the king leaves it. The bishop can now deliver mate."],
      ["Return the bishop to its original square for mate.", "Check along e4–d5–c6–b7–a8.", "The knight guards b8 and your king covers a7 and b7. The bishop checks on the color of the corner."],
    ],
  }),
  technique({
    id: "queen-rook", title: "Queen vs rook", level: "Advanced", goal: "Mate",
    plan: "Approach with your king while keeping the queen active. When the rook moves away from its king, look for a queen check that also attacks the rook. After winning it, switch to queen mate.",
    mistake: "Taking the rook immediately can leave a cornered king stalemated. Check whether the capture gives check or leaves a legal reply.",
    concept: "Keep your king close. Look for checks that separate the rook from its king, then convert the queen ending without stalemate.",
    fen: "1k6/4r3/2K5/8/8/8/6Q1/8 w - - 0 1",
    line: "g2g3 e7e5 g3e5 b8a8 e5g7 a8b8 g7b7",
    notes: [
      ["Check diagonally by lifting the queen one rank.", "The line from g3 to b8 passes through e5.", "Qg3+ restricts Black. In this line the rook blocks the check on an unprotected square."],
      ["Take the blocking piece with check.", "Follow the check diagonal to e5.", "The rook is gone. Your king on c6 already supports a mating square on b7."],
      ["Place the queen on g7 to force the king toward b8.", "Stay on the e5–h8 diagonal without checking.", "The queen controls the seventh rank. Black has one legal move and must step onto b8."],
      ["Deliver a protected queen check on b7.", "Slide the queen across the seventh rank.", "The queen covers every escape square. The king on c6 prevents its capture."],
    ],
  }),
  technique({
    id: "escort", title: "Escort the pawn", level: "Basic", goal: "Win",
    plan: "Keep the king beside the pawn as it approaches the seventh rank. When the defender steps away, cover the promotion square and only then promote.",
    mistake: "If you leave the pawn unprotected for a move, the defending king may capture it and draw.",
    concept: "A protected pawn on the seventh rank can force the defending king aside. Keep the promotion square under control.",
    fen: "4k3/8/3KP3/8/8/8/8/8 w - - 0 1",
    line: "e6e7 e8f7 d6d7 f7f6 e7e8q",
    notes: [
      ["Advance the e-pawn while your king can protect it.", "The pawn can go one rank forward to e7.", "Black must leave e8. Your king protects the pawn against capture."],
      ["Take control of the promotion square.", "Move the king to d7, next to the pawn.", "Your king now protects both the pawn and e8."],
      ["Promote the pawn to a queen.", "Move to e8 and choose the queen.", "The new queen is safe. In Try mode, finish the win by mating the lone king."],
    ],
  }),
  technique({
    id: "rook-pawn", title: "The corner fortress", level: "Basic", goal: "Draw",
    plan: "Occupy the corner in front of the rook pawn. If forced out, stay one step away. Return when the pawn approaches the seventh rank.",
    mistake: "Chasing the opposing king can give up the promotion square. Defend the corner even when the pawn appears vulnerable.",
    concept: "Against a rook pawn, reach its promotion corner. Stay on the back rank and use stalemate to compensate for the missing file beyond the edge.",
    fen: "1k6/8/K7/P7/8/8/8/8 b - - 0 1",
    line: "b8a8 a6b6 a8b8 a5a6 b8a8 a6a7",
    notes: [
      ["As Black, occupy the pawn’s promotion square.", "The pawn is on the a-file. Its destination is a8.", "The white king cannot force you out through the edge of the board."],
      ["Stay on the back rank as White approaches.", "From a8, step to b8.", "You can return to the corner as soon as the pawn advances."],
      ["Return directly to the corner.", "Move back to a8.", "After White pushes a7, the pawn covers b8 and the king covers a7 and b7. You have no legal move and are not in check. That is stalemate."],
    ],
  }),
  technique({
    id: "key-squares", title: "Reach a key square", level: "Intermediate", goal: "Win",
    plan: "For a central pawn on its fourth rank, aim for one of the three squares two ranks ahead, on its file or either neighbor. Once the defender gives way, step around it and escort the pawn.",
    mistake: "A premature push can allow the defending king to take the opposition. Move the king ahead of the pawn first.",
    concept: "For this e4 pawn, the key squares are d6, e6 and f6. Get the king onto one before advancing the pawn.",
    fen: "8/3k4/8/4K3/4P3/8/8/8 w - - 0 1",
    line: "e5f6 d7e8 f6e6 e8f8 e6d7 f8f7 e4e5 f7g6 e5e6 g6f6 e6e7 f6f7 e7e8q",
    notes: [
      ["Occupy the key square farthest from Black’s king.", "Go diagonally toward f6.", "Your king has reached f6. Keep it ahead of the pawn."],
      ["Take direct opposition on the e-file.", "Leave one empty square between the kings on e6 and e8.", "The defending king has to give way, allowing you to enter on the other side."],
      ["Step onto the seventh rank on the queenside.", "Advance diagonally to d7.", "Your king controls e8. Now the pawn can advance safely."],
      ["Bring the pawn one rank closer.", "Push the e-pawn to e5.", "The king holds its post. White can advance without losing control of e8."],
      ["Advance again while the defending king is distant.", "Push to e6.", "The pawn guards f7, keeping the defending king away."],
      ["Move the pawn next to its king.", "Play e7.", "The king on d7 guards the pawn and the promotion square."],
      ["Promote with check.", "Choose a queen on e8.", "The king’s early march secured the promotion. Now you have queen against king."],
    ],
  }),
  technique({
    id: "square-rule", title: "Catch the runner", level: "Intermediate", goal: "Draw",
    plan: "Trace a diagonal from the pawn to the promotion rank. That endpoint marks the far corner of the square. Stay inside it as the pawn runs, then capture the pawn or its newly promoted piece.",
    mistake: "Going straight toward the pawn can cost a tempo. Approach diagonally to stay close to its promotion square.",
    concept: "Count the pawn’s steps to promotion. Imagine a square that many files wide. Enter the square with your king and shorten the distance diagonally.",
    fen: "4k3/8/8/8/P7/8/8/6K1 b - - 0 1",
    line: "e8d7 a4a5 d7c6 a5a6 c6b6 a6a7 b6a7",
    notes: [
      ["As Black, approach the a-pawn diagonally.", "From e8 move one file left and one rank down.", "The king on d7 stays inside the shrinking square."],
      ["Cut across the board toward the pawn.", "Continue on the same diagonal to c6.", "Each diagonal move approaches the pawn and the promotion route together."],
      ["Get beside the pawn on the sixth rank.", "Move from c6 to b6.", "The pawn can run one more step, but your king will catch it."],
      ["Remove White’s last pawn.", "Capture on a7.", "Only two kings remain. Neither can mate, so the game is drawn."],
    ],
  }),
  technique({
    id: "breakthrough", title: "Three-pawn breakthrough", level: "Advanced", goal: "Win",
    plan: "Push the middle pawn first. If an outside pawn takes, offer your pawn on the opposite wing to distract the center pawn. The remaining runner can then pass the defenders.",
    mistake: "Recapturing automatically after the first sacrifice can leave a blocking pawn in front of your runner.",
    concept: "Give up two pawns to divert the defenders away from the third. Check the distances to promotion before sacrificing.",
    fen: "8/ppp4k/8/PPP5/8/8/8/7K w - - 0 1",
    line: "b5b6 c7b6 a5a6 b7a6 c5c6 h7g6 c6c7 g6f6 c7c8q",
    notes: [
      ["Push the middle pawn to attack both outside pawns.", "Advance b5 to b6.", "Whichever outside pawn takes, its file opens. In this example Black takes from c7."],
      ["Divert the b7 pawn away from the c-file.", "Offer the a-pawn on a6.", "If Black accepts, neither remaining pawn can stop your c-pawn."],
      ["Start the passed pawn running.", "Push c6.", "The black pawns are behind the runner and the king is too far away."],
      ["Get within one step of promotion.", "Advance to c7.", "Black cannot catch the pawn on its next move."],
      ["Make a queen.", "Push to c8 and select queen.", "The breakthrough worked. Use the queen to stop the remaining black pawns before mating."],
    ],
  }),
  technique({
    id: "reti", title: "The diagonal race", level: "Advanced", goal: "Draw",
    plan: "Move diagonally toward the center. If the opponent races, support your own runner. If the opposing king spends time capturing it, turn back and catch their pawn.",
    mistake: "A direct chase abandons the counterthreat. Keep both choices available until your opponent commits.",
    concept: "Pursue two goals on one diagonal. Your king can threaten to support the c-pawn while still chasing the h-pawn.",
    fen: "7K/8/k1P5/7p/8/8/8/8 w - - 0 1",
    line: "h8g7 h5h4 g7f6 a6b6 f6e5 b6c6 e5f4 h4h3 f4g3 h3h2 g3h2",
    notes: [
      ["Move diagonally toward both pawns.", "Head from h8 to g7.", "White threatens to support the passer. A straight chase down the h-file would be too slow."],
      ["Keep both options open with another diagonal step.", "Approach the center via f6.", "If Black only races, White can help the c-pawn promote. Here Black turns toward c6."],
      ["Threaten to support your pawn from d6.", "Go one square diagonally toward e5.", "Taking on c6 costs Black a tempo. That is the time you need to catch the h-pawn."],
      ["Switch direction to chase the remaining pawn.", "From e5 head for f4.", "Your king can now get alongside the pawn before it queens."],
      ["Stay next to the pawn as it advances.", "Move diagonally toward g3.", "Your king reaches h2 in time."],
      ["Capture the pawn to secure the draw.", "Take on h2.", "The threat on the queenside won enough time to eliminate the last pawn."],
    ],
  }),
  ...endgameStudies.map(({ start, opening, steps, ...study }) => {
    const setup = new Chess(start).move(opening);
    return technique({
      ...study, fen: setup.after, concept: study.plan,
      line: steps.flatMap(([move, reply]) => reply ? [move, reply] : [move]).join(" "),
      notes: steps.map(([move, , prompt, explanation]) => {
        const promote = move[4] === "r" ? " and choose a rook" : move[4] === "q" ? " and choose a queen" : "";
        return [prompt, "Move from " + move.slice(0, 2) + " to " + move.slice(2, 4) + promote + ".", explanation];
      }),
    }, setup);
  }),
];
