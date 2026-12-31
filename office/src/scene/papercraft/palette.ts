/** Matte papercraft cardstock. Original shapes only. */
export const PAPER = {
  wall: "#ede2d0",
  wallHi: "#f3ead9",
  wallInner: "#e8dcc8",
  wallEdge: "#d8cab4",
  wallTop: "#f3ead9",
  floor: "#e2c5a3",
  floorSeam: "#d4b48e",
  floorSide: "#c9a67e",

  trim: "#efe5d5",
  hillClay: "#cf9578",
  hillSage: "#9fa889",
  hillLav: "#a8a2ac",
  hillCream: "#e7d9c4",
  pot: "#b78667",
  lamp: "#e6cba8",
  glow: "#ffdf9e",
  visor: "#2d3744",
  eye: "#f3ead9",
  rug: "#a6ad8a",
  wood: "#c4a07a",
  woodDark: "#a78460",
  woodLite: "#d4b48e",
  cream: "#f3ead9",
  cushion: "#efe5d5",
  note: "#f6edd4",
  sticky: "#e8c98a",
  ink: "#3a2a22",
  shadow: "rgba(90, 62, 42, 0.18)",
  seam: "#c9b08a",
} as const;

export const BOT_COLORS = [
  "#d88c72",
  "#7da69e",
  "#b07875",
  "#7d9eb8",
  "#c9898d",
  "#9ca87b",
  "#d4a474",
  "#d6a962",
  "#9d99ab",
] as const;

const LOOK_INDEX: Record<string, number> = {
  coral: 0,
  "blob-amber": 0,
  mint: 1,
  "blob-teal": 1,
  plum: 2,
  "dusty-plum": 2,
  steel: 3,
  "steel-blue": 3,
  blue: 3,
  rose: 4,
  "dusty-rose": 4,
  sage: 5,
  "blob-sage": 5,
  apricot: 6,
  ochre: 7,
  lavender: 8,
  "lavender-grey": 8,
};

export function botColor(look: string | undefined, index: number): string {
  if (look) {
    const key = look.toLowerCase();
    const mapped = LOOK_INDEX[key];
    if (mapped !== undefined) return BOT_COLORS[mapped] ?? BOT_COLORS[0];
    for (const [name, i] of Object.entries(LOOK_INDEX)) {
      if (key.includes(name)) return BOT_COLORS[i] ?? BOT_COLORS[0];
    }
  }
  return BOT_COLORS[index % BOT_COLORS.length] ?? BOT_COLORS[0];
}

export function shade(hex: string, amount: number): string {
  const n = hex.replace("#", "");
  const r = Math.max(0, Math.min(255, parseInt(n.slice(0, 2), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(n.slice(2, 4), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(n.slice(4, 6), 16) + amount));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}
