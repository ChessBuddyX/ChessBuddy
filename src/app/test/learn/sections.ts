import {
  BookOpen, ChessKnight, ChessPawn, Crown, History, Lightbulb, Repeat2,
  ScanEye, Shield, Swords, Target,
} from "lucide-react";

export const coachSection = { tab: "position-coach", label: "Position Coach", icon: Lightbulb };

export const courses = [
  {
    tab: "attacking-chess", label: "Attacking Chess", icon: Swords, color: "#ff9087",
    category: "Strategy", count: 3, total: 18, next: "Removing a defender",
    tip: "Which piece is holding the king’s position together? Look for a trade or threat that forces it away.",
  },
  {
    tab: "defensive-chess", label: "Defensive Chess", icon: Shield, color: "#80bcff",
    category: "Strategy", count: 2, total: 14, next: "Spotting threats",
    tip: "Imagine your opponent gets a second move. Check their forcing moves before deciding how to defend.",
  },
  {
    tab: "positional-chess", label: "Positional Chess", icon: ChessKnight, color: "#bf9bff",
    category: "Strategy", count: 6, total: 12, next: "Improving your worst piece",
    tip: "Find the piece with the fewest useful moves. Which square would give it a new job, and how can it get there?",
  },
  {
    tab: "calculation", label: "Calculation", icon: ScanEye, color: "#6cddba",
    category: "Strategy", count: 4, total: 15, next: "Choosing candidate moves",
    tip: "Choose two candidate moves and find the strongest reply to each before comparing the resulting positions.",
  },
  {
    tab: "woodpecker", label: "Woodpecker", icon: Repeat2, color: "#ff9981",
    category: "Technique", count: 2, total: 7, next: "Deflection and pins",
    tip: "Repeat the same 18 puzzles from your last session. Track how many you can solve correctly on the first try.",
  },
  {
    tab: "checkmates", label: "Checkmates", icon: Crown, color: "#ffcf75",
    category: "Technique", count: 8, total: 16, next: "Rook vs king",
    tip: "Use your rook to cut off the king. Bring your own king closer before tightening the box.",
  },
  {
    tab: "endgames", label: "Endgames", icon: ChessPawn, color: "#87baff",
    category: "Technique", count: 5, total: 32, next: "King opposition",
    tip: "Place the kings on the same file with one empty square between them. Which king has to give way?",
  },
  {
    tab: "openings", label: "Openings", icon: BookOpen, color: "#80dfba",
    category: "Strategy", count: 3, total: 20, next: "Plans after development",
    tip: "Identify a pawn break that would free your pieces. Which piece can help prepare it?",
  },
  {
    tab: "practical-chess", label: "Practical Chess", icon: Target, color: "#ffd184",
    category: "Strategy", count: 2, total: 10, next: "Trade or keep?",
    tip: "Before exchanging queens, compare king safety and pawn weaknesses in the resulting endgame.",
  },
  {
    tab: "personal-training", label: "Personal Training", icon: History, color: "#c5a6ff",
    category: "Personal", count: 4, total: 9, next: "A missed pawn break",
    tip: "Replay your last game from move 19. Look for a way to challenge the center before your opponent doubles rooks.",
  },
] as const;
