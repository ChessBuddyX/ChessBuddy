export const chapters = [
  {
    number: "I", title: "The Mortal Realm", first: 1, last: 6,
    pawn: "Wooden pawn",
    story: "The shepherd’s son slips a carved pawn into your pocket. Its base is still warm from his hands.",
    description: "Follow a wooden pawn from a shepherd’s cottage to the twin towers of the king.",
    achievement: "From the first hearth to the last watchtower, every door now bears your mark.",
  },
  {
    number: "II", title: "The Forbidden Realms", first: 7, last: 12,
    pawn: "Enchanted pawn",
    story: "A spark from the dragon’s breath settles in the wood. The little pawn begins to glow.",
    description: "Climb the living staircase, cross the sunken court and wake the dragon behind the gates.",
    achievement: "The dragon opened one golden eye and bowed to the keeper of the six secrets.",
  },
  {
    number: "III", title: "The Age of Invention", first: 13, last: 18,
    pawn: "Clockwork pawn",
    story: "The smith fits the pawn with brass armor. Beneath the plates, its wooden heart ticks like a clock.",
    description: "Trace a spark from the foundry to a machine that claims to know every move.",
    achievement: "The machine has given your move a name of its own. It calls it imagination.",
  },
  {
    number: "IV", title: "Beyond the Physical World", first: 19, last: 25,
    pawn: "Celestial pawn",
    story: "Starlight turns the armor to crystal. Through it, you can still see the grain of the shepherd’s wood.",
    description: "Cross floating islands and frozen hours to answer a knock from the other side of the stars.",
    achievement: "Seven impossible worlds now share a single sky, lit by the star you rekindled.",
  },
  {
    number: "V", title: "Ascension", first: 26, last: 26,
    pawn: "Golden pawn",
    story: "The last ten doors stand open to the sky. Your pawn shines like gold, one rank away from its crown.",
    description: "Climb the last ten steps to the golden throne and discover what became of the shepherd’s pawn.",
    achievement: "The shepherd’s son looks up. Above his door, a queen now wears a crown of gold.",
  },
] as const;

const places = [
  {
    name: "The Pawn’s Refuge",
    lore: "A shepherd carved a pawn above the door to remind her son that even the smallest piece can become a queen.",
    landscape: "grove", accent: "#9de4a7",
    achievement: "The shepherd’s son has carved your first winning move beside the pawn.",
  },
  {
    name: "The Burrow of Whispers",
    lore: "Only the mushrooms know which of the burrow’s eight tunnels leads behind enemy lines.",
    landscape: "grove", accent: "#ffc487",
    achievement: "You found the ninth tunnel. The mushrooms promised to keep it a secret.",
  },
  {
    name: "The Viking’s Hearth",
    lore: "Two rival captains play for the first tide while their crews share a single fire.",
    landscape: "tide", accent: "#7cdde8",
    achievement: "Both captains sailed on the same tide, flying your colors from their masts.",
  },
  {
    name: "The Clockmaker’s Manor",
    lore: "The clockmaker spent a lifetime building a clock that gives you one more second when you need it most.",
    landscape: "city", accent: "#f6b977",
    achievement: "You spent the extra second well. The clockmaker has set it aside for you again.",
  },
  {
    name: "The Sakura Dojo",
    lore: "An apprentice may draw her sword only after she catches a falling petal on the tip of a bishop.",
    landscape: "grove", accent: "#ffaece",
    achievement: "A single petal rests on your bishop, and the dojo falls silent.",
  },
  {
    name: "The Ivory Bastion",
    lore: "The mason who saved the king was rewarded with two towers and the right to name the move castling.",
    landscape: "peaks", accent: "#c4d6ff",
    achievement: "Your rooks stand watch on the walls while the king sleeps in peace.",
  },
  {
    name: "The Elderwood Sanctuary",
    lore: "The elves carve each winning move into the bark. Every spring, the tree grows a staircase along the best line.",
    landscape: "grove", accent: "#90e6c1",
    achievement: "A new staircase winds through the branches, following the line you found.",
  },
  {
    name: "The Alchemist’s Observatory",
    lore: "A brass telescope points to the one star that moves like a knight.",
    landscape: "stars", accent: "#c9a6ff",
    achievement: "The alchemist drew your knight’s path across the sky in silver ink.",
  },
  {
    name: "The Coral Dominion",
    lore: "At low tide the great shell opens, revealing a pearl where the lost queen once stood.",
    landscape: "tide", accent: "#63e9dc",
    achievement: "You returned the pearl to the tide and a crown rose from the foam.",
  },
  {
    name: "The Obsidian Coven",
    lore: "Each chain binds a witch to a promise. Find the forced mate and the whole coven walks free.",
    landscape: "peaks", accent: "#dc9ffc",
    achievement: "The last chain fell. At dawn, ten lanterns rose above the coven.",
  },
  {
    name: "The Pharaoh’s Ascension",
    lore: "Two jackals guard the sunrise until a challenger offers the one sacrifice the pharaoh refused.",
    landscape: "dunes", accent: "#ffd179",
    achievement: "The jackals stepped aside, and your shadow crossed the sunlit gate.",
  },
  {
    name: "The Dragonheart Citadel",
    lore: "The dragon has slept through a thousand sieges. Only the sound of a pawn reaching the last rank wakes it.",
    landscape: "peaks", accent: "#ff9671",
    achievement: "Your pawn reached the far rank. The mountain answered with a roar.",
  },
  {
    name: "The Ironclad Foundry",
    lore: "The smiths melt down captured swords to cast a single rook for the city gates.",
    landscape: "city", accent: "#ffad80",
    achievement: "Your rook still glows where the smiths set it above the gate.",
  },
  {
    name: "The Nomad Colossus",
    lore: "Each dawn the village votes on a move, and the great brass tortoise takes one step.",
    landscape: "dunes", accent: "#efcf8a",
    achievement: "The great tortoise turned east, carrying your flag into the dawn.",
  },
  {
    name: "The Neon Ronin",
    lore: "A knight flickers above the rooftops whenever the last free courier finds a way through the patrols.",
    landscape: "city", accent: "#ff8acc",
    achievement: "Every rooftop sign flashed your knight’s signal as the courier slipped through.",
  },
  {
    name: "The Helix Habitat",
    lore: "After every loss, the house grows a new room where its keeper can try the move again.",
    landscape: "grove", accent: "#85edbe",
    achievement: "The room that once held your mistakes has grown into a garden.",
  },
  {
    name: "The Vanguard Headquarters",
    lore: "When the beacon lights, six guardians gather to decide which square they can afford to leave undefended.",
    landscape: "city", accent: "#8ccfff",
    achievement: "Six guardians lowered their shields when your beacon lit the last square.",
  },
  {
    name: "The Singularity Core",
    lore: "The machine built a chamber for every move it could predict. One visitor still sleeps outside.",
    landscape: "stars", accent: "#6fe6fb",
    achievement: "You found a move the machine had never seen. A new door opened.",
  },
  {
    name: "The Skybound Monastery",
    lore: "The monks cut the last rope bridge a century ago. Each puzzle solved brings the islands one step closer.",
    landscape: "peaks", accent: "#f5c9a8",
    achievement: "The islands drew close enough for the youngest monk to step across.",
  },
  {
    name: "The Glacier Crown",
    lore: "A queen froze the valley midgame. Beneath the lake, her hand still hovers over a knight.",
    landscape: "peaks", accent: "#90eafa",
    achievement: "The queen made her move at last, and the river began to run.",
  },
  {
    name: "The Mirror Labyrinth",
    lore: "Every mirror shows a move you almost made. Only one reflection can walk through the door.",
    landscape: "city", accent: "#dfafff",
    achievement: "You stepped through the true door. Every reflection stayed to applaud.",
  },
  {
    name: "The Chronos Palace",
    lore: "Once a year the hourglass runs backward and a defeated king gets one move back.",
    landscape: "stars", accent: "#ffbe82",
    achievement: "You gave the king his move back and still won before the sand ran out.",
  },
  {
    name: "The Lunar Dynasty",
    lore: "The royal gardens bloom for just one night, when the moons line up along the bishop’s diagonal.",
    landscape: "grove", accent: "#f7baf2",
    achievement: "Every flower along the moonlit diagonal opened as you passed.",
  },
  {
    name: "The Stellar Forge",
    lore: "The smiths built eight rings around a dying sun. One precise turn will light it again.",
    landscape: "stars", accent: "#ffb169",
    achievement: "You turned the eighth ring and gave a thousand worlds their morning.",
  },
  {
    name: "The Void Cathedral",
    lore: "The choir sent a pawn into the dark. Tonight, a queen knocked from the other side.",
    landscape: "stars", accent: "#bbafff",
    achievement: "You opened the cathedral door and welcomed the lost queen home.",
  },
  {
    name: "The Throne of Eternity",
    lore: "In the arm of the golden throne, you find the wooden pawn the shepherd carved above your first door.",
    landscape: "stars", accent: "#ffe19a",
    achievement: "You carried the smallest piece all the way to the highest seat.",
  },
] as const;

export const levels = places.map((place, index) => {
  const number = index + 1;
  const chapter = chapters.find(({ first, last }) => number >= first && number <= last)!;
  return { ...place, number, chapter };
});

export type VillageLevel = (typeof levels)[number];
export type Chapter = VillageLevel["chapter"];
export type Achievement =
  | { kind: "card"; level: VillageLevel }
  | { kind: "badge"; chapter: Chapter }
  | { kind: "mythic" };

export function levelRewards(level: VillageLevel): Achievement[] {
  const rewards: Achievement[] = [{ kind: "card", level }];
  if (level.number === level.chapter.last) rewards.push({ kind: "badge", chapter: level.chapter });
  if (level.number === levels.length) rewards.push({ kind: "mythic" });
  return rewards;
}

export const achievementsHref = "/dashboard?section=achievements";
