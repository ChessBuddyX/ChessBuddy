export const palettes = {
  Walnut: ["#f0d9b5", "#b58863"],
  Sage: ["#ecedd9", "#698971"],
  Violet: ["#eee6fa", "#8670ac"],
  Ocean: ["#dceaf0", "#537994"],
};

export const defaultTheme = { name: "Royal Gold", light: false, board: ["#E7D9C7", "#727272"] } as const;

export const themes = [
  { name: "OG Purple", light: false, board: ["#E7D9C7", "#72527F"] },
  defaultTheme,
  { name: "Royal Red", light: false, board: ["#E7D9C7", "#727272"] },
  { name: "Evergreen", light: false, board: ["#D0DCD8", "#65947A"] },
  { name: "Midnight", light: false, board: ["#CFD7E3", "#6478AB"] },
  { name: "Ember", light: false, board: ["#E1D5CD", "#9E6D6B"] },
  { name: "Matcha", light: true, board: ["#3D5044", "#96A983"] },
  { name: "Lavender", light: true, board: ["#443C55", "#BD95BC"] },
  { name: "Kintsugi Gold", light: false, board: ["#D6CFC4", "#7E6241"] },
  { name: "Staunton Ebony", light: false, board: ["#D8D1C5", "#876336"] },
  { name: "Lapis & Sunstone", light: false, board: ["#CFD7E7", "#5678B0"] },
  { name: "Copper & Verdigris", light: false, board: ["#CEDBD8", "#857E4B"] },
  { name: "Terracotta", light: false, board: ["#E0D3CB", "#97503A"] },
  { name: "Chiaroscuro Silver", light: false, board: ["#D5D9DD", "#5F6A7B"] },
] as const;

export const themeKey = "chessbuddy.theme";
export const boardKey = "chessbuddy.board.v1";

// The board, its material and both armies travel together as one chapter reward.
export const chapterThemes = [
  {
    chapter: "I", name: "Hearthwood", light: false,
    board: ["#eadfbb", "#53816b"], trim: "#e7af56", jewel: "#3da56c",
    ivory: ["#fff9df", "#d8ad77"], ebony: ["#30564b", "#102427"],
    texture: "repeating-linear-gradient(108deg, #4c32100b 0 1px, transparent 1px 9px, #fff5cb10 9px 12px, transparent 12px 23px)",
  },
  {
    chapter: "II", name: "Dragonstone", light: false,
    board: ["#e3cfeb", "#705487"], trim: "#f49359", jewel: "#f45441",
    ivory: ["#fff1e7", "#e4b4ba"], ebony: ["#482b5b", "#1c112d"],
    texture: "linear-gradient(135deg, #ef90ff19 25%, transparent 25% 75%, #35063316 75%), linear-gradient(45deg, #470d6115 25%, transparent 25% 75%, #ffb87917 75%)",
  },
  {
    chapter: "III", name: "Clockwork Foundry", light: false,
    board: ["#f2cea1", "#526576"], trim: "#e6864b", jewel: "#37dbe0",
    ivory: ["#fff6d8", "#e8b676"], ebony: ["#374658", "#131c2c"],
    texture: "radial-gradient(circle at 10% 10%, #23181542 1.5%, transparent 2.8%), radial-gradient(circle at 90% 90%, #23181542 1.5%, transparent 2.8%), linear-gradient(112deg, #ffffff20, transparent 50%, #26171715)",
  },
  {
    chapter: "IV", name: "Astral Glass", light: false,
    board: ["#d7e8fb", "#50649a"], trim: "#91dfff", jewel: "#9364ea",
    ivory: ["#fcffff", "#b1cffc"], ebony: ["#344779", "#0e1535"],
    texture: "radial-gradient(circle at 18% 26%, #ffffff75 1%, transparent 2.3%), radial-gradient(circle at 78% 65%, #ffffff66 1%, transparent 2%), linear-gradient(45deg, #8870c01a, transparent 55%, #b1ffff29)",
  },
  {
    chapter: "V", name: "Eternal Crown", light: false,
    board: ["#ffe6ab", "#725373"], trim: "#ffd25d", jewel: "#bd53ac",
    ivory: ["#fffef2", "#ebbb64"], ebony: ["#4b2547", "#190f27"],
    texture: "linear-gradient(45deg, #ffe59928 12%, transparent 12% 88%, #ffe59928 88%), linear-gradient(135deg, #ffe59928 12%, transparent 12% 88%, #ffe59928 88%)",
  },
] as const;

export type ChapterTheme = (typeof chapterThemes)[number];

function imageBoard(collection: "staunton" | "lichess", name: string, file: string, light: string, dark: string) {
  const staunton = collection === "staunton";
  const texture = `url("/images/board-demo/${collection}/boards/${file}")`;
  return {
    name, board: [light, dark] as const, collection,
    texture: undefined,
    // Staunton's playable area runs from y=7 to y=935 in a 958px render.
    surface: { backgroundImage: texture, backgroundRepeat: "no-repeat",
      backgroundSize: staunton ? `100% ${958 / 928 * 100}%` : "100% 100%",
      backgroundPosition: staunton ? `center ${7 / (958 - 928) * 100}%` : "center" },
  };
}

export const imageBoards = [
  imageBoard("staunton", "Wood Glass", "Wood-Glass.png", "#dad1cc", "#e1c3a3"),
  imageBoard("staunton", "Light Wood", "Light-Wood.png", "#d2b18a", "#b78356"),
  imageBoard("staunton", "Brushed Aluminium", "Brushed-Aluminium.png", "#5a5d60", "#4d5155"),
  imageBoard("staunton", "Black White Aluminium", "Black-White-Aluminium.png", "#b8bab7", "#707270"),
  imageBoard("lichess", "Maple", "maple.jpg", "#d3a879", "#c48b5a"),
  imageBoard("lichess", "Metal", "metal.jpg", "#bcbcbc", "#9a9a9a"),
  imageBoard("lichess", "Wood 3", "wood3.jpg", "#b4a697", "#967b5b"),
  imageBoard("lichess", "Wood 4", "wood4.jpg", "#b59363", "#8e6640"),
  imageBoard("lichess", "Blue", "blue.png", "#cdd5da", "#9db0b9"),
  imageBoard("lichess", "Blue 3", "blue3.jpg", "#afc1d2", "#6c95b9"),
  imageBoard("lichess", "Green", "green.png", "#e5ecc4", "#a0b97f"),
  imageBoard("lichess", "Gray", "grey.jpg", "#a2a2a2", "#8e8e8e"),
  imageBoard("lichess", "Canvas", "canvas2.jpg", "#b9bfd2", "#8491aa"),
  imageBoard("lichess", "Olive", "olive.jpg", "#a49c8a", "#8c8472"),
];
export type BoardTheme = ChapterTheme | (typeof imageBoards)[number];
