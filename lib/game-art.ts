import { lit, type Spot } from "./ascii-sprite";

export const GAMES = [
  "eldenRing",
  "frostWyrm",
  "theLastOfUs",
  "residentEvil",
  "lucario",
  "charizard",
  "rayquaza",
] as const;
export type Game = (typeof GAMES)[number];

/** Half width and half height of each drawing, in rows. */
export const GAME_HALF: Record<Game, { width: number; height: number }> = {
  eldenRing: { width: 2.7, height: 2.7 },
  frostWyrm: { width: 2.5, height: 3 },
  theLastOfUs: { width: 2.7, height: 2.7 },
  residentEvil: { width: 2.6, height: 2.6 },
  lucario: { width: 2.8, height: 2.8 },
  charizard: { width: 3.4, height: 3 },
  rayquaza: { width: 2.6, height: 3.1 },
};

/**
 * Colors the design system does not have, mixed from the ones it has: first token, its percentage,
 * second token.
 */
export const MIXES: Record<string, [string, number, string]> = {
  "fur-blue": ["--purple-500", 52, "--success-500"],
  "fur-blue-dark": ["--purple-900", 62, "--success-500"],
  "scale-orange": ["--warning-500", 55, "--danger-500"],
  "scale-orange-dark": ["--danger-500", 62, "--gray-700"],
  cream: ["--warning-300", 45, "--gray-50"],
  ice: ["--success-300", 30, "--gray-50"],
  "ice-dark": ["--success-300", 45, "--purple-500"],
  gold: ["--warning-300", 80, "--warning-500"],
};

/** Letters of the pixel drawings. */
const INKS: Record<string, string> = {
  b: "fur-blue",
  d: "fur-blue-dark",
  k: "--gray-700",
  K: "--gray-500",
  r: "--danger-500",
  w: "--gray-50",
  c: "cream",
  o: "scale-orange",
  O: "scale-orange-dark",
  t: "fur-blue-dark",
  g: "--success-300",
  G: "--success-500",
  y: "--warning-300",
  i: "ice",
  I: "ice-dark",
  p: "--purple-500",
};

/** Left halves. The right side is their mirror. */
const LUCARIO = mirror([
  "..b.......",
  "..bb......",
  "..bbb.....",
  "..bdbb....",
  "..bddbb...",
  "..bdddbb..",
  "..bbddbbbb",
  "...bbbbbbb",
  "...bbbbbbb",
  "..KKKbbbbK",
  ".KKKKKbbbK",
  ".KKrrKKbbb",
  "KKKrwrKKbb",
  "KKKKrrKKbb",
  "KK.KKKKbbb",
  "KK..KbbbKK",
  "KK...bbbKK",
  ".K....bbbb",
  ".K..cccccc",
  "...ccccccw",
  "...cccccww",
]);

const CHARIZARD = patch(
  mirror([
    "........o...",
    "........oo..",
    "........oooo",
    ".o......oooo",
    ".oo.....owko",
    ".oto....oooo",
    ".otto...occc",
    ".ottto...cck",
    ".otttto..ooo",
    ".ottttoooooo",
    ".ottttoooccc",
    ".otttoooOccc",
    ".otto.ooOccc",
    ".oto..ooOccc",
    ".oo..oo.Occc",
    ".o......Occc",
    "........OOcc",
    ".......OOOcc",
    ".......OOO..",
    "......OOOO..",
    "......w.w...",
  ]),
  // Tail with its flame, on one side only.
  ["19,17,O", "18,18,O", "18,19,O", "17,20,O", "16,20,r", "16,21,r", "15,20,y", "15,21,r", "14,20,r"],
);

const RAYQUAZA_HEAD = mirror([
  "g.......",
  "gg......",
  ".gg...gg",
  "..gggggg",
  "g.gggggg",
  "ggggykgg",
  ".gggyygg",
  "..gggggg",
  "...rgggg",
  "....rrrr",
  ".....ggg",
]);

const WYRM = mirror([
  "i.........",
  "ii........",
  ".ii.......",
  ".iii.....i",
  "..iii...ii",
  "..iiii.iiI",
  "...iiiiiiI",
  "..IiiiiiiI",
  ".IIIiiiiii",
  "..IkkkiiiI",
  "...ikpkiiI",
  "...IikkiiI",
  "....Iiiiii",
  ".....Iiiii",
  ".....iiiii",
  ".....ikiii",
  ".....Iiiii",
  "......wIII",
  "......w.Ii",
  "........II",
]);

const FIREFLY = mirror([
  "......y..",
  ".......y.",
  "........y",
  "....y..yy",
  "..yyy.yyy",
  ".yyyyy.yy",
  "yyyyyy.yy",
  "yyyyy.yyy",
  ".yyy..yyy",
  "..y...yyy",
  ".....yyyy",
  ".....wwww",
  "......www",
  "......www",
  ".......ww",
  "........w",
]);

function mirror(half: string[]): string[] {
  return half.map((row) => row + [...row].reverse().join(""));
}

function patch(rows: string[], changes: string[]): string[] {
  const cells = rows.map((row) => [...row]);
  for (const change of changes) {
    const [row, col, ink] = change.split(",");
    cells[Number(row)][Number(col)] = ink;
  }
  return cells.map((row) => row.join(""));
}

/** The pixel at a point of a box centered at (0, `middle`), shaded like a soft relief. */
function pixel(
  art: string[],
  x: number,
  y: number,
  half: { width: number; height: number },
  middle = 0,
): Spot | undefined {
  const [u, v] = [x / half.width, (y - middle) / half.height];
  const col = Math.floor(((u + 1) / 2) * art[0].length);
  const row = Math.floor(((v + 1) / 2) * art.length);
  const ink = INKS[art[row]?.[col]];
  if (!ink) return undefined;
  const light = lit(u * 0.7, v * 0.7, 0.5);
  return { ink, light, glyph: light > 0.85 ? "#" : light > 0.68 ? "%" : "+" };
}

/** Dark medal behind an emblem, with a rim. */
function medal(x: number, y: number, radius: number, rim: string): Spot | undefined {
  const away = Math.hypot(x, y);
  if (away > radius) return undefined;
  const light = lit(x / radius, y / radius, 0.4);
  if (away > radius - 0.26) return { ink: rim, light, glyph: "o" };
  return { ink: "--gray-700", light: light * 0.75, glyph: "." };
}

/** What the drawing has at a point, in rows from its middle. `ink` is a token or a name in MIXES. */
export function gameSpot(game: Game, x: number, y: number): Spot | undefined {
  const half = GAME_HALF[game];
  switch (game) {
    case "lucario":
      return pixel(LUCARIO, x, y, half);
    case "charizard":
      return pixel(CHARIZARD, x, y, half);
    case "rayquaza":
      return rayquaza(x, y);
    case "frostWyrm":
      return frostWyrm(x, y);
    case "theLastOfUs":
      return pixel(FIREFLY, x, y, { width: 1.85, height: 1.9 }) ?? medal(x, y, half.width, "gold");
    case "eldenRing":
      return eldenRing(x, y) ?? medal(x, y, half.width, "gold");
    case "residentEvil":
      return umbrella(x, y);
  }
}

/** A shield with a rim of ice, and the face of a dragon on it. */
function frostWyrm(x: number, y: number): Spot | undefined {
  const { width, height } = GAME_HALF.frostWyrm;
  const [u, v] = [Math.abs(x) / width, y / height];
  if (Math.abs(v) > 1) return undefined;
  // Straight sides that close in a point at the bottom.
  const side = v < 0 ? 1 : Math.sqrt(1 - v ** 1.7);
  if (u > side) return undefined;
  const face = pixel(WYRM, x, y + 0.25, { width: 1.95, height: 2.2 });
  if (face) return face;
  const isRim = u > side - 0.13 || v < -0.9;
  if (isRim) return { ink: "--purple-500", light: lit(x / width, v, 0.7), glyph: "o" };
  return { ink: "--gray-700", light: 0.5, glyph: "." };
}

/** Long green body in coils, with yellow rings, under the head. */
function rayquaza(x: number, y: number): Spot | undefined {
  const head = pixel(RAYQUAZA_HEAD, x, y, { width: 2, height: 1.55 }, -1.5);
  if (head) return head;
  if (y < -0.5 || y > 3.1) return undefined;
  const along = (y + 0.5) / 3.6;
  const center = Math.sin(along * Math.PI * 1.75) * 1.35;
  const thick = 1.2 - 0.65 * along;
  const off = (x - center) / thick;
  if (Math.abs(off) <= 1) {
    const isRing = Math.abs(((along * 5.5) % 1) - 0.5) < 0.16;
    return { ink: isRing ? "--warning-300" : "--success-500", light: lit(off * 0.9, 0, 0.45), glyph: isRing ? "o" : "%" };
  }
  // Red-tipped fins along the body.
  const isFin = Math.abs(off) < 1.6 && Math.abs(((along * 3.2) % 1) - 0.5) < 0.13;
  return isFin ? { ink: "--danger-500", light: 0.85, glyph: "^" } : undefined;
}

/** The golden rune: crossed rings over a stem, with an arc below. */
function eldenRing(x: number, y: number): Spot | undefined {
  const line = 0.13;
  const rings: [number, number, number][] = [
    [0, -0.75, 1.05],
    [-0.62, 0.35, 1.05],
    [0.62, 0.35, 1.05],
  ];
  const isRing = rings.some(([cx, cy, r]) => Math.abs(Math.hypot(x - cx, y - cy) - r) < line);
  const isStem = Math.abs(x) < line * 0.8 && Math.abs(y) < 2.25;
  const isArc = Math.abs(Math.hypot(x, y + 0.5) - 2.35) < line && y > 0.9 && Math.abs(x) < 1.7;
  if (!isRing && !isStem && !isArc) return undefined;
  return { ink: "gold", light: 1, glyph: isStem ? "|" : "o" };
}

/** Eight wedges, red and white in turns, with a white seam between them. */
function umbrella(x: number, y: number): Spot | undefined {
  const { width } = GAME_HALF.residentEvil;
  const angle = Math.atan2(y, x) + Math.PI;
  const wedge = Math.floor(angle / (Math.PI / 4)) % 8;
  // Each side of the octagon curves in, like the cloth of an umbrella.
  const across = Math.abs((angle % (Math.PI / 4)) / (Math.PI / 4) - 0.5) * 2;
  const reach = Math.hypot(x, y) / width;
  if (reach > 0.86 + 0.14 * across ** 2) return undefined;
  const light = lit(x / width, y / width, 0.5);
  const isSeam = across > 1 - 0.09 / Math.max(0.15, reach);
  if (isSeam) return { ink: "--gray-50", light, glyph: "+" };
  return wedge % 2
    ? { ink: "--gray-50", light: light * 0.95, glyph: "#" }
    : { ink: "--danger-500", light, glyph: "%" };
}
