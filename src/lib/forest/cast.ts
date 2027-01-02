import { reactionSVG, type Reaction, type Rig } from "@/lib/reef/portraits";

type Ninja = {
  id: string;
  name: string;
  species: string;
  title: string;
  bio: string;
  color: string;
  profile: number;
  rig: Rig;
};

export const forest = [
  {
    id: "momi", name: "Momi", species: "Red panda", title: "Maple courier", color: "#ff985e", profile: 0,
    bio: "The fastest messenger in the canopy. Momi ties a bell to every delivery and still insists nobody can hear him coming.",
    rig: { eye: [200, 177, 57, 1], mouth: [200, 228, .84], pivot: "200px 242px",
      gesture: "rotate(12deg)", second: "translate(4px,-14px) rotate(-7deg)", extra: "rotate(-9deg)", tempo: 1.55 },
  },
  {
    id: "kiri", name: "Kiri", species: "Moon hare", title: "Mist runner", color: "#b4a0ff", profile: 1,
    bio: "Kiri races her reflection across the moon pond. She prefers a quiet opening, a sudden fork and a perfectly clean getaway.",
    rig: { eye: [200, 192, 57, 1], mouth: [200, 242, .77], pivot: "198px 192px",
      gesture: "rotate(12deg)", second: "rotate(-9deg)", extra: "rotate(7deg)", tempo: 1.7 },
  },
  {
    id: "suzu", name: "Suzu", species: "Sika deer", title: "Blossom keeper", color: "#ffa3bf", profile: 2,
    bio: "Suzu tends the mountain’s hidden garden. She gives every pawn a name and remembers exactly who took each one.",
    rig: { eye: [200, 186, 55, .99], mouth: [200, 232, .8], pivot: "200px 225px",
      gesture: "rotate(9deg)", second: "rotate(-12deg)", extra: "rotate(4deg)", tempo: 2.15 },
  },
  {
    id: "orin", name: "Orin", species: "Tawny owl", title: "Archive keeper", color: "#f5ca60", profile: 3,
    bio: "Orin has recorded every duel since the old cedar was a sapling. The margins contain his best traps and his worst jokes.",
    rig: { eye: [200, 176, 59, .94], mouth: [200, 231, .73], pivot: "200px 225px",
      gesture: "rotate(13deg)", second: "rotate(-13deg)", extra: "rotate(-5deg)", tempo: 2.45 },
  },
  {
    id: "renga", name: "Renga", species: "Grey wolf", title: "Storm warden", color: "#6ad8ff", profile: 4,
    bio: "Renga guards the ridge above the cedar gate. He can hear a branch snap three valleys away and a loose piece from across the board.",
    rig: { eye: [200, 173, 58, 1.05], mouth: [200, 232, .94], pivot: "200px 239px",
      gesture: "translate(-5px,-9px) rotate(6deg)", second: "rotate(8deg)", extra: "rotate(-10deg)", tempo: 1.8 },
  },
] as const satisfies readonly Ninja[];

export function forestPortrait(bot: Ninja, source: string, mood: Reaction) {
  if (mood === "Neutral") return "/forest/" + bot.id + ".svg";
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(reactionSVG(bot.id, source, mood, bot.rig));
}
