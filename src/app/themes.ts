export const palettes = {
  Walnut: ["#f0d9b5", "#b58863"],
  Sage: ["#ecedd9", "#698971"],
  Violet: ["#eee6fa", "#8670ac"],
  Ocean: ["#dceaf0", "#537994"],
};

export const themes = [
  { name: "OG Purple", light: false, board: palettes.Walnut },
  { name: "Royal Gold", light: false, board: palettes.Walnut },
  { name: "Royal Red", light: false, board: ["#f6e3e4", "#a34b55"] },
  { name: "Evergreen", light: false, board: ["#e2eee2", "#639489"] },
  { name: "Midnight", light: false, board: palettes.Ocean },
  { name: "Ember", light: false, board: ["#ffe3ca", "#b87560"] },
  { name: "Matcha", light: true, board: palettes.Sage },
  { name: "Lavender", light: true, board: palettes.Violet },
  { name: "Kintsugi Gold", light: false, board: ["#efe5d5", "#8c6239"] },
  { name: "Staunton Ebony", light: false, board: palettes.Walnut },
  { name: "Lapis & Sunstone", light: false, board: ["#e6edf7", "#486b99"] },
  { name: "Copper & Verdigris", light: false, board: ["#e3ece9", "#488f83"] },
  { name: "Terracotta", light: false, board: ["#f4e0cc", "#a65442"] },
  { name: "Chiaroscuro Silver", light: false, board: ["#e6eaef", "#64748b"] },
] as const;

export const themeKey = "chessbuddy.theme";
