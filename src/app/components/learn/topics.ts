import {
  BookOpen, ChessKnight, ChessPawn, Crown, History, Lightbulb, Repeat2,
  ScanEye, Shield, Swords, Target,
} from "lucide-react";

const analysis = { href: "/analysis", action: "Open analysis board" };
const practice = { href: "/puzzles?tab=practice", action: "Practice puzzles" };
const play = { href: "/play/computer", action: "Play a bot" };

// Topic links offer existing practice tools while dedicated courses are built.
export const topics = [
  {
    tab: "checkmates", label: "Checkmates", icon: Crown, category: "Technique",
    goal: "Six mating techniques · Learn & Try",
  },
  {
    tab: "endgames", label: "Pawn endgames", icon: ChessPawn, category: "Technique",
    goal: "Three wins and three draws · Learn & Try",
  },
  {
    tab: "position-coach", label: "Position Coach", icon: Lightbulb, category: "Strategy",
    goal: "Find a plan in an unfamiliar position.",
    activity: "Open a position from your last game. Find your least active piece and name one square where it could do more.", ...analysis,
  },
  {
    tab: "attacking-chess", label: "Attacking Chess", icon: Swords, category: "Strategy",
    goal: "Choose a target and bring in attackers.",
    activity: "Pick a target in a puzzle. Count its attackers and defenders, then look for a way to draw a defender away.", ...practice,
  },
  {
    tab: "defensive-chess", label: "Defensive Chess", icon: Shield, category: "Strategy",
    goal: "Spot threats before they become urgent.",
    activity: "Play a slow game. After every reply, ask what your opponent would play if they had another turn.", ...play,
  },
  {
    tab: "positional-chess", label: "Positional Chess", icon: ChessKnight, category: "Strategy",
    goal: "Improve a piece or occupy a weak square.",
    activity: "Choose a quiet position and find a square that enemy pawns cannot attack. Trace a route for a knight to get there.", ...analysis,
  },
  {
    tab: "calculation", label: "Calculation", icon: ScanEye, category: "Strategy",
    goal: "Compare moves and anticipate replies.",
    activity: "Before moving a piece, choose two candidate moves. Calculate the opponent’s best reply to each.", ...practice,
  },
  {
    tab: "woodpecker", label: "Woodpecker", icon: Repeat2, category: "Training",
    goal: "Build a puzzle set and track your speed and accuracy over seven cycles.",
  },
  {
    tab: "openings", label: "Openings", icon: BookOpen, category: "Technique",
    goal: "Understand the ideas behind the first moves.",
    activity: "Pick an opening and follow one line until both sides have developed. Which pawn break would you prepare next?",
    href: "/openings", action: "Explore openings",
  },
  {
    tab: "practical-chess", label: "Practical Chess", icon: Target, category: "Strategy",
    goal: "Make decisions under time pressure.",
    activity: "Play a game and pause before each exchange. Which of the two pieces does more for its side?", ...play,
  },
  {
    tab: "personal-training", label: "Personal Training", icon: History, category: "Training",
    goal: "Turn past mistakes into practice.",
    activity: "Replay a position where you went wrong. Identify the first warning sign and try a different move.", ...analysis,
  },
];
