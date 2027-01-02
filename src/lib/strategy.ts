import { Chess } from "chess.js";
import type { Exercise, Lesson } from "./learn";
import { buildCourse } from "./strategy/course";
import { attackStudies } from "./strategy/attack";
import { defStudies } from "./strategy/def";
import { posStudies } from "./strategy/pos";
import { attackPlans, defPlans, posPlans } from "./strategy/plans";

type Step = Pick<Exercise, "move" | "prompt" | "hint" | "explanation" | "reply" | "comparison" | "mistake">;

// The lesson follows the first reply. Exploring the alternative never changes
// the next diagram, the expected move or the learner's saved progress.
function lesson(id: string, title: string, concept: string, start: string, steps: Step[]): Lesson {
  const game = new Chess(start);
  let previous: Exercise["lastMove"];
  const exercises = steps.map((step, index) => {
    const fen = game.fen();
    const lastMove = previous;
    const move = game.move(step.move).lan;
    const reply = step.reply && game.move(step.reply);
    previous = reply ? { from: reply.from, to: reply.to } : undefined;
    return { ...step, id: id + "-" + (index + 1), fen, move, lastMove };
  });
  return { id, title, concept, exercises };
}

const attacking = [
  lesson(
    "aim-at-h7", "Bring in a second attacker",
    "Trace the bishop’s diagonal from d3. A queen can deliver mate on a square the bishop protects.",
    "r1bq1rk1/ppp2ppp/2n1p3/3p4/3P4/2PB4/PP3PPP/R1BQ1RK1 w - - 0 1",
    [
      {
        move: "Qh5",
        prompt: "How can your queen threaten mate on h7?",
        hint: "Follow the diagonal from d1 to the h-file. Keep the bishop on d3.",
        explanation: "The queen now attacks h7 along the file. The bishop guards her landing square, so the king cannot take her there.",
        mistake: { move: "Bxh7+", feedback: "After Kxh7 the bishop is gone. Bring the queen into the attack before taking the pawn." },
        reply: "a6",
        comparison: {
          replyNote: "Black spends a move on the queenside. Check whether anything changed on the d3–h7 diagonal.",
          alternative: "g6",
          alternativeNote: "The pawn cuts off your bishop and attacks the queen. Qxh7+ now loses her to Kxh7. Save the queen, for example with Qh6.",
        },
      },
      {
        move: "Qxh7#",
        prompt: "Black ignored the threat. Deliver mate in one.",
        hint: "Take the h7 pawn with the piece that can also cover h8.",
        explanation: "The queen covers h8 and g8. The bishop protects h7, and the rook on f8 blocks its own king.",
        mistake: { move: "Bxh7+", feedback: "The bishop gives check, but the king can slip to h8. Which attacker covers that square too?" },
      },
    ],
  ),
  lesson(
    "set-up-a-fork", "Set up a pawn fork",
    "Work backwards from a double attack. The bishop is already on c4. Which white piece could you draw onto e4?",
    "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 5 4",
    [
      {
        move: "Nxe4",
        prompt: "Lure the c3 knight into the fork.",
        hint: "Offer your f6 knight for the e4 pawn. Look at the d-pawn before worrying about the recapture.",
        explanation: "Taking the pawn invites the knight to e4. Count the pieces again after the fork before deciding what this exchange costs.",
        mistake: { move: "d5", feedback: "Right square, too early. The knight is still on c3 and White can simply take the pawn with exd5." },
        reply: "Nxe4",
        comparison: {
          replyNote: "The recapture puts both targets on light squares, two files apart. One pawn can reach them both.",
          alternative: "Bxf7+",
          alternativeNote: "White checks first. Answer Kxf7. If Nxe4 follows, the bishop is gone, so the original fork no longer has two targets.",
        },
      },
      {
        move: "d5",
        prompt: "Attack the bishop and knight in one move.",
        hint: "Advance the pawn from d7 two squares.",
        explanation: "The d5 pawn attacks both pieces. As one retreats you can recover the piece you offered.",
        reply: "Bd3",
      },
      {
        move: "dxe4",
        prompt: "The bishop moved. Recover your piece.",
        hint: "The other target is still on e4.",
        explanation: "After Bxe4, each side has traded a knight and a pawn. The combination has freed your c8 bishop and broken up White’s centre.",
      },
    ],
  ),
  lesson(
    "trap-the-bishop", "Trap a bishop",
    "Count the bishop’s exits on b3. White’s own pawns occupy a2 and c2. Your b5 pawn controls a4 and c4.",
    "r1bqkbnr/2p2ppp/p2p4/1p6/3QP3/1B6/PPP2PPP/RNB1K2R b KQkq - 0 8",
    [
      {
        move: "c5",
        prompt: "Prepare to trap the bishop while chasing the queen.",
        hint: "Push the c-pawn two squares. The queen on d4 will have to respond.",
        explanation: "The attack on the queen buys time for the c-pawn to advance again. The d6 pawn protects it on c5.",
        mistake: { move: "a5", feedback: "This threatens a4, but White has time to play c3 and open c2 for the bishop. Attack the queen first." },
        reply: "Qe3",
        comparison: {
          replyNote: "The queen has stepped away from the attack. White still has no escape square for the bishop.",
          alternative: "Qd5",
          alternativeNote: "The queen attacks a8 along the diagonal. Be6 attacks the queen and clears c8 so your queen defends a8. Deal with this threat before pushing the pawn.",
        },
      },
      {
        move: "c4",
        prompt: "Close the trap on b3.",
        hint: "Your b5 pawn will protect the attacker on c4.",
        explanation: "The bishop has no safe retreat. Bxc4 gives up a bishop for a pawn after bxc4, and waiting lets you take on b3.",
      },
    ],
  ),
  lesson(
    "break-the-pin", "Look past the pin",
    "A knight pinned to a queen can still move. Before allowing the capture, calculate every check against the exposed king.",
    "r2qkbnr/ppp2ppp/2np4/4p2b/2B1P3/2N2N1P/PPPP1PP1/R1BQK2R w KQkq - 1 6",
    [
      {
        move: "Nxe5",
        prompt: "Which knight capture invites Black to take the queen?",
        hint: "Move the f3 knight to attack f7 alongside the bishop.",
        explanation: "The knight attacks f7 and uncovers your queen’s attack on h5. Black must decide whether taking your queen is safe.",
        reply: "Bxd1",
        comparison: {
          replyNote: "Black takes the queen and leaves the king exposed. You have two checks in a row that end the game.",
          alternative: "dxe5",
          alternativeNote: "Black removes the knight supporting f7. Take the bishop with Qxh5 instead. You come out a pawn ahead.",
        },
      },
      {
        move: "Bxf7+",
        prompt: "Force the king onto e7 with a bishop check.",
        hint: "The knight on e5 protects the bishop on f7 and covers d7.",
        explanation: "The king cannot capture on f7. Its own pieces block d8 and f8, so e7 is the only legal move.",
        reply: "Ke7",
      },
      {
        move: "Nd5#",
        prompt: "Bring the last attacker in for mate.",
        hint: "The c3 knight can attack e7 from d5.",
        explanation: "The bishop seals e8 and e6. The e5 knight covers d7 and f7. The c3 knight finishes the attack by covering e7 and f6 from d5.",
      },
    ],
  ),
];

const defensive = [
  lesson(
    "shield-f7", "Stop a mating threat",
    "Imagine White had another move. The queen and bishop both attack f7, and your king is its only defender.",
    "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
    [
      {
        move: "g6",
        prompt: "Block the queen’s diagonal and attack her at the same time.",
        hint: "Use the pawn between the f- and h-files to cut the line from h5 to f7.",
        explanation: "The g6 pawn breaks the queen’s line to f7 and attacks h5. Your knight on c6 already protects the loose e5 pawn.",
        mistake: { move: "Nf6", feedback: "The knight attacks the queen, but Qxf7# comes first. Cut the diagonal before developing the knight." },
        reply: "Qf3",
        comparison: {
          replyNote: "The queen tries again, this time down the f-file. Check what now stands between f3 and f7.",
          alternative: "Qe2",
          alternativeNote: "The queen no longer attacks f7. You have time to develop the g8 knight normally and prepare to castle.",
        },
      },
      {
        move: "Nf6",
        prompt: "Develop a knight that cuts off the new threat.",
        hint: "Move the g8 knight onto the f-file.",
        explanation: "The knight blocks the file. Now only the bishop can take on f7 and the king can capture it. You have also cleared g8 for castling.",
      },
    ],
  ),
  lesson(
    "back-rank", "Give your king an exit",
    "Your own pawns can trap your king. Follow the black rook down the open e-file and picture the check on e1.",
    "4r1k1/5ppp/1p6/8/2P5/8/1R3PPP/6K1 w - - 0 1",
    [
      {
        move: "h3",
        prompt: "Free h2 with the smallest pawn move.",
        hint: "Move the h-pawn one square and leave the f- and g-pawns in place.",
        explanation: "The king now has an escape square on h2. You can use the rook actively without leaving a back-rank mate.",
        mistake: { move: "Rxb6", feedback: "The b6 pawn is free, but Re1# ends the game. Give your king an exit before taking material." },
        reply: "Re1+",
        comparison: {
          replyNote: "The check arrives. Your rook cannot block on f1, so look for the square you just cleared.",
          alternative: "h6",
          alternativeNote: "Black also makes an escape square. You can now take on b6 because a check on e1 is no longer mate.",
        },
      },
      {
        move: "Kh2",
        prompt: "Step off the back rank.",
        hint: "Use the square behind your h-pawn.",
        explanation: "The king is safe on h2. You kept the rook on an active file and Black has to spend another move to protect b6.",
      },
    ],
  ),
  lesson(
    "defend-with-tempo", "Defend with tempo",
    "The queen threatens mate on h2, backed by the d6 bishop. Find a move that makes the attacker retreat.",
    "5rk1/ppp2ppp/3b4/8/7q/3Q4/PPP2PPP/4NRK1 w - - 0 1",
    [
      {
        move: "Nf3",
        prompt: "Guard h2 and attack the queen with one knight move.",
        hint: "Which square can the e1 knight reach that is one knight’s jump from both h2 and h4?",
        explanation: "The knight covers h2, attacks h4 and frees e1 for your rook. A useful defensive move can improve several pieces at once.",
        mistake: { move: "Qg3", feedback: "Offering queens looks safe, but Black can play Bxg3 and keep the queen. Look for a knight move." },
        reply: "Qh5",
        comparison: {
          replyNote: "The queen stays on the h-file. The knight holds h2, so you can put your rook to work.",
          alternative: "Qxh2+",
          alternativeNote: "The bishop protects the queen from your king, but Nxh2 still wins the queen for a knight after Bxh2+.",
        },
      },
      {
        move: "Re1",
        prompt: "Claim the open file your knight just cleared.",
        hint: "Move the f1 rook one square toward the centre.",
        explanation: "The rook has room to move up the e-file. Keep the knight on f3 while the queen and bishop still point at h2.",
      },
    ],
  ),
  lesson(
    "disrupt-the-attack", "Break up the attack",
    "White’s knight and bishop are aiming at f7. Look for a central pawn break that interrupts their coordination.",
    "r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4",
    [
      {
        move: "d5",
        prompt: "Cut off the bishop and hit two targets.",
        hint: "Advance the d-pawn far enough to attack c4 and e4.",
        explanation: "The pawn blocks the bishop’s path to f7 and attacks both the bishop and the e4 pawn. White has to respond to the centre.",
        mistake: { move: "h6", feedback: "The knight can escape with Nxf7, forking your queen and rook. First cut the bishop’s support." },
        reply: "exd5",
        comparison: {
          replyNote: "White’s own pawn now blocks the c4 bishop. The pawn attacks your c6 knight, so find an active retreat.",
          alternative: "Bb5",
          alternativeNote: "The bishop pins your c6 knight but abandons the attack on f7. You can take the centre pawn with dxe4.",
        },
      },
      {
        move: "Na5",
        prompt: "Rescue the knight and chase the bishop.",
        hint: "The knight on c6 can reach a square on the a-file that attacks c4.",
        explanation: "The knight attacks the bishop while White’s d5 pawn blocks its path to f7. After Bb5+ you can block with c6 and keep fighting for the centre.",
        mistake: { move: "Nxd5", feedback: "Taking with the f6 knight reopens the diagonal. Nxf7 Kxf7 Qf3+ draws your king into a dangerous attack." },
      },
    ],
  ),
];

const positional = [
  lesson(
    "knight-outpost", "Build a knight outpost",
    "Look for a square protected by your pawns that enemy pawns can no longer attack. Black’s c- and e-pawns have both passed d5.",
    "5rk1/pp3pbp/3p2p1/2p1p3/2P1P3/3P4/PP3PPP/1N3RK1 w - - 0 1",
    [
      {
        move: "Nc3",
        prompt: "Develop the knight one jump away from d5.",
        hint: "Move the b1 knight toward the centre. Find a square where it also protects e4.",
        explanation: "From c3 the knight can jump to d5. The pawns on c4 and e4 support that square, and Black’s bishop is stuck behind its e5 pawn.",
        mistake: { move: "Nd2", feedback: "The knight supports e4, but it cannot reach d5 on the next move. Find a more direct route." },
        reply: "h6",
        comparison: {
          replyNote: "Black controls g5 but does nothing to d5. Your knight can move in immediately.",
          alternative: "f5",
          alternativeNote: "Black attacks one of the pawns supporting d5. Even after exf5, your c4 pawn still guards the outpost.",
        },
      },
      {
        move: "Nd5",
        prompt: "Occupy the square that Black’s pawns cannot challenge.",
        hint: "Put the knight directly in front of the d6 pawn.",
        explanation: "The knight blockades d6 and attacks b6, c7, e7 and f6. Black’s dark-squared bishop can never trade itself for a knight on this light square.",
      },
    ],
  ),
  lesson(
    "open-file", "Turn a file into an entry point",
    "An open file is useful when it leads somewhere. Find a route to the seventh rank, where Black’s pawns are lined up.",
    "5rk1/pp3ppp/2p5/4p3/4P3/2P5/PP3PPP/R5K1 w - - 0 1",
    [
      {
        move: "Rd1",
        prompt: "Which file gives the rook a clear path into Black’s position?",
        hint: "Scan the files from the a1 rook. Find the one with no pawns of either colour.",
        explanation: "The d-file is clear from d1 to d8. Your rook threatens to enter on d7, where it can attack pawns on both sides.",
        mistake: { move: "Re1", feedback: "The e4 pawn blocks your own rook. Look one file to the left." },
        reply: "h6",
        comparison: {
          replyNote: "Black makes an escape square on h7 but leaves the file open. Use it before the other rook can contest it.",
          alternative: "Rd8",
          alternativeNote: "Black tries to contest the file too soon. Rxd8# works because the pawns on f7, g7 and h7 trap their king.",
        },
      },
      {
        move: "Rd7",
        prompt: "Attack b7 and f7 with one rook move.",
        hint: "Keep the rook on the d-file and line it up with both pawns.",
        explanation: "The king protects f7, so b7 is the real target. If Rb8 defends it, your rook can switch to c7 and attack the pawn on c6 from behind.",
      },
    ],
  ),
  lesson(
    "free-the-bishop", "Activate the quiet bishop",
    "The e6 pawn blocks the c8 bishop. Open its other diagonal to put pressure on e4 from a distance.",
    "rnbqkb1r/pppp1ppp/4pn2/8/2PP4/5N2/PP2PPPP/RNBQKB1R b KQkq - 1 3",
    [
      {
        move: "b6",
        prompt: "Make a home on b7 for your bishop without offering a pawn to c4.",
        hint: "Advance the b-pawn just one square.",
        explanation: "The bishop can now join the f6 knight in controlling e4. Developing a bishop on b7 like this is called a fianchetto.",
        mistake: { move: "b5", feedback: "That also vacates b7, but White can take the pawn with cxb5. A single step is enough." },
        reply: "g3",
        comparison: {
          replyNote: "White is preparing Bg2 on the same long diagonal. Take your place on it while you can.",
          alternative: "Nc3",
          alternativeNote: "The knight supports e4. You can still develop on b7 or play Bb4 to pin this new defender to the king.",
        },
      },
      {
        move: "Bb7",
        prompt: "Put a second piece in control of e4.",
        hint: "Slide the c8 bishop onto the square you just opened.",
        explanation: "Trace b7–c6–d5–e4. Together with the f6 knight, the bishop makes it harder for White to build a broad pawn centre with e4.",
      },
    ],
  ),
  lesson(
    "pawn-chain", "Attack the base of a pawn chain",
    "White’s d4 pawn supports the space-gaining pawn on e5. Challenge its support before trying to dislodge the front pawn.",
    "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
    [
      {
        move: "c5",
        prompt: "Which pawn break attacks the base on d4?",
        hint: "Advance the c7 pawn two squares to challenge White from the side.",
        explanation: "The c-pawn challenges d4 without disturbing your own d5 pawn. If White trades, the pawn on e5 loses its neighbour’s support.",
        mistake: { move: "f6", feedback: "This attacks the front pawn on e5. Which pawn is holding that pawn in place?" },
        reply: "c3",
        comparison: {
          replyNote: "White adds a new link to the chain. Keep attacking d4 by bringing an undeveloped piece into play.",
          alternative: "dxc5",
          alternativeNote: "After Bxc5 your bishop develops with a capture and the e5 pawn has lost its support from d4.",
        },
      },
      {
        move: "Nc6",
        prompt: "Develop a knight that also attacks d4.",
        hint: "The b8 knight can sit behind the pawn you just pushed.",
        explanation: "The knight and c-pawn now both attack d4. White has to keep track of the pressure as the pieces develop.",
        reply: "Nf3",
      },
      {
        move: "Qb6",
        prompt: "Aim at b2 and line up behind the c5 pawn.",
        hint: "Find the queen square on the b-file that looks through c5 toward d4.",
        explanation: "The queen attacks b2 and supports c5. After cxd4, the diagonal to d4 opens. Count the defenders again before exchanging.",
      },
    ],
  ),
];

export const strategyCourses = {
  "attacking-chess": buildCourse("attack", attackStudies, attackPlans, attacking),
  "defensive-chess": buildCourse("defence", defStudies, defPlans, defensive),
  "positional-chess": buildCourse("position", posStudies, posPlans, positional),
};

export const strategyLessons = {
  "attacking-chess": strategyCourses["attacking-chess"].lessons,
  "defensive-chess": strategyCourses["defensive-chess"].lessons,
  "positional-chess": strategyCourses["positional-chess"].lessons,
};
