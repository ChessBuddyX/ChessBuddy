import {
  BookOpen, ChessKnight, ChessPawn, Crown, Eye, History, Lightbulb, Repeat2,
  ScanEye, Shield, Swords, Target,
} from "lucide-react";

export const strategyTopics = [
  {
    tab: "attacking-chess", label: "Attacking Chess", short: "Attack", icon: Swords, category: "Strategy",
    goal: "Choose a target, prepare an attack and punish a missed threat.",
  },
  {
    tab: "defensive-chess", label: "Defensive Chess", short: "Defence", icon: Shield, category: "Strategy",
    goal: "Spot threats, protect your king and find active replies.",
  },
  {
    tab: "positional-chess", label: "Positional Chess", short: "Position", icon: ChessKnight, category: "Strategy",
    goal: "Control weak squares, improve your pieces and challenge pawn chains.",
  },
] as const;

// Topic links offer existing practice tools while dedicated courses are built.
export const topics = [
  {
    tab: "checkmates", label: "Checkmates", icon: Crown, category: "Technique",
    goal: "Six mating techniques · Learn & Try",
  },
  {
    tab: "endgames", label: "Endgames", icon: ChessPawn, category: "Technique",
    goal: "Win or hold a draw with pawns, knights, bishops, rooks, queens and mixed pieces.",
  },
  {
    tab: "position-coach", label: "Position Coach", icon: Lightbulb, category: "Strategy",
    goal: "Import a FEN or PGN, spot threats and build a plan.",
  },
  ...strategyTopics,
  {
    tab: "calculation", label: "Calculation", icon: ScanEye, category: "Strategy",
    goal: "Predict replies, play forcing lines and compare variations.",
  },
  {
    tab: "visualization", label: "Visualization", icon: Eye, category: "Training",
    goal: "Recall positions, track hidden moves and find blindfold mates.",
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
    goal: "Weigh trades, avoid blunders and practise decisions against the clock.",
  },
  {
    tab: "personal-training", label: "Personal Training", icon: History, category: "Training",
    goal: "Replay missed chances and train the skills your games highlight.",
  },
];
