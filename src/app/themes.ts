export const palettes = {
  Walnut: ["#f0d9b5", "#b58863"],
  Sage: ["#ecedd9", "#698971"],
  Violet: ["#eee6fa", "#8670ac"],
  Ocean: ["#dceaf0", "#537994"],
};

export const themes = [
  { name: "OG Purple", light: false, board: ["#E7D9C7", "#72527F"] },
  { name: "Royal Gold", light: false, board: ["#E7D9C7", "#727272"] },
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
