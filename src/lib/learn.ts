export interface Exercise {
  id: string;
  fen: string;
  move: string;
  prompt: string;
  hint: string;
  explanation: string;
  initialFen?: string | null;
  lastMove?: { from: string; to: string };
  reply?: string;
  finalReply?: { from: string; to: string; after: string };
  comparison?: { replyNote: string; alternative: string; alternativeNote: string };
  mistake?: { move: string; feedback: string };
  strategy?: {
    tier: number;
    stage: "Study" | "Continue" | "Adapt" | "Test" | "Find the Plan";
    context: string;
    candidates?: string[];
  };
  assessment?: { choices: [string, string][]; correct: number };
}

export interface Lesson {
  id: string;
  title: string;
  concept: string;
  exercises: Exercise[];
}

// Stable exercise IDs are saved to the player's account. Each diagram starts
// from its own position, so the player can resume between exercises.
export const foundations: Lesson[] = [
  {
    id: "coordinates",
    title: "Read the board",
    concept: "Every square has a file (letter) and a rank (number). The names stay the same when you switch sides.",
    exercises: [
      {
        id: "white-e4",
        fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        move: "e2e4",
        prompt: "Move the pawn in front of White’s king to e4.",
        hint: "Start on e2. A pawn on its starting square can advance two squares if both are empty.",
        explanation: "The e-pawn now occupies the center and controls d5 and f5. It also opened a diagonal for the bishop on f1.",
      },
      {
        id: "black-c5",
        fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
        move: "c7c5",
        prompt: "Now play from Black’s side. Move a pawn to c5.",
        hint: "Find the c-file to the right of Black’s king. Black’s pawns move toward lower rank numbers.",
        explanation: "From c5 the pawn attacks d4. This reply to e4 begins the Sicilian Defense.",
      },
    ],
  },
  {
    id: "knights",
    title: "Follow the knight",
    concept: "A knight jumps two squares in one direction and one across. It can jump over other pieces and always lands on the opposite color.",
    exercises: [
      {
        id: "knight-f3",
        fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
        move: "g1f3",
        prompt: "Bring out a white knight that attacks Black’s pawn on e5.",
        hint: "Jump the knight beside the kingside rook two ranks forward and one file toward the center.",
        explanation: "From f3 the knight attacks e5 and controls d4. You developed a piece and made a threat in one move.",
      },
      {
        id: "knight-c6",
        fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
        move: "b8c6",
        prompt: "Develop a black knight to defend the pawn on e5.",
        hint: "Use the knight on b8. Its destination must also be a knight’s jump from e5.",
        explanation: "The knight on c6 protects e5. If White takes the pawn with the knight, Black can take that knight back.",
      },
    ],
  },
  {
    id: "captures",
    title: "Capture and recapture",
    concept: "Pawns advance straight ahead but capture one square diagonally forward. Before taking, look for a piece that can take back.",
    exercises: [
      {
        id: "pawn-takes-d4",
        fen: "r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3",
        move: "e5d4",
        prompt: "White just advanced the d-pawn. Capture it with a black pawn.",
        hint: "The e5 pawn can capture diagonally toward d4, even though e4 is blocked.",
        explanation: "The e-pawn has changed files. White’s knight on f3 can now recapture on d4.",
      },
      {
        id: "knight-takes-d4",
        fen: "r1bqkbnr/pppp1ppp/2n5/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 4",
        move: "f3d4",
        prompt: "Win back the pawn with a knight, keeping the queen on its starting square.",
        hint: "The knight on f3 can jump two files toward the center and one rank forward.",
        explanation: "The pawns have been traded. White’s knight occupies d4, where the queen on d1 supports it along the d-file.",
      },
    ],
  },
  {
    id: "castling",
    title: "Castle your king",
    concept: "Castle by moving the king two squares toward a rook. Neither piece can have moved. The path must be clear, and the king cannot start in, cross or land in check.",
    exercises: [
      {
        id: "white-castles-short",
        fen: "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
        move: "e1g1",
        prompt: "Castle White on the kingside. Move the king and the rook will follow.",
        hint: "Move the king from e1 across f1 to g1.",
        explanation: "The king is on g1 behind its pawns. The rook has crossed over to f1.",
      },
      {
        id: "black-castles-long",
        fen: "r3kbnr/pppqpppp/2n5/3p1b2/3P1B2/2N5/PPPQPPPP/2KR1BNR b kq - 7 5",
        move: "e8c8",
        prompt: "In this new position, castle Black on the queenside.",
        hint: "Move the king two squares toward the a8 rook. The king stops on the c-file.",
        explanation: "Black’s king reaches c8 and the rook lands on d8. On either side, the king travels exactly two squares.",
      },
    ],
  },
];

export const exercises = foundations.flatMap(lesson => lesson.exercises);

export function lessonProgress(lesson: Lesson, completed: readonly string[]) {
  const remaining = lesson.exercises.findIndex(step => !completed.includes(step.id));
  return remaining === -1 ? lesson.exercises.length : remaining;
}

export function isUnlocked(lesson: Lesson, completed: readonly string[]) {
  const first = exercises.indexOf(lesson.exercises[0]);
  return first >= 0 && exercises.slice(0, first).every(step => completed.includes(step.id));
}
