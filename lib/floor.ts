import { drawSprite, type Spot } from "./ascii-sprite";

/** Rows from the foot of the tree up to where the floor ends. */
export const HORIZON = 6.5;
/** Rows from the foot of the tree up to the point where the planks would meet. */
const VANISHING = 15;
/** Width and length of a plank at the foot of the tree, in rows. */
const PLANK = { width: 5.4, length: 0.42 };
const GAP = 0.05;
/** Half width and half height of the rug, and how far its middle is in front of the tree. */
const RUG = { width: 26, height: 5.9, forward: 1.2 };
/** Diamonds around the rug. */
const DIAMONDS = 18;
const TINT = 0.4;
/** Rows from the far edge over which the floor goes from transparent to solid. */
const FADE_ROWS = 5.6;

/** Always the same number from 0 to 1 for the same pair. */
function noise(a: number, b: number): number {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Distance from the middle of the rug: 1 is its edge. */
function rugReach(x: number, y: number, size: number): number {
  return Math.hypot(x / RUG.width, (y - RUG.forward) / RUG.height) / size;
}

export function isOnRug(x: number, y: number, size: number): boolean {
  return size > 0 && rugReach(x, y, size) <= 1;
}

/**
 * What the floor has at a point, in rows from the foot of the tree. `ink` is one of the floor
 * colors of the theme: wood, gap, rug or trim.
 */
export function floorSpot(x: number, y: number, rugSize: number): Spot | undefined {
  if (y < -HORIZON) return undefined;
  // The light of the tree falls on the floor around it.
  const glow = 0.12 + 1.05 * Math.exp(-((x / 30) ** 2) - ((y - 1) / 14) ** 2);
  if (isOnRug(x, y, rugSize)) {
    const spot = rugSpot(x, y, rugSize);
    return { ...spot, light: spot.light * (0.35 + 0.65 * glow) };
  }

  // Looking along the floor: closer things are bigger.
  const scale = (y + VANISHING) / VANISHING;
  const across = x / scale / PLANK.width + 0.5;
  const plank = Math.floor(across);
  const side = across - plank;
  const along = 1 / scale / PLANK.length + noise(plank, 1) * 3;
  const board = Math.floor(along);
  const end = along - board;

  // The rug lifts from the floor and shades the wood under its edge.
  const isUnderRug = isOnRug(x, y - 0.55, rugSize) || isOnRug(x - 0.5, y - 0.3, rugSize);
  const shade = glow * (isUnderRug ? 0.35 : 1);

  const slope = x / (y + VANISHING);
  const line = Math.abs(slope) < 0.35 ? "|" : slope > 0 ? "\\" : "/";
  if (side < GAP || side > 1 - GAP) return { ink: "gap", light: 0.5 * shade, glyph: line };
  if (end < 0.05) return { ink: "gap", light: 0.5 * shade, glyph: "_" };

  // Every board has its own tone, with grain that runs along it.
  const tone = 0.5 + 0.28 * noise(plank, board + 7);
  const vein = noise(Math.floor(side * 9) + plank * 13, board);
  const grain = 0.86 + 0.14 * Math.sin(side * 40 + Math.sin(along * 9 + vein * 6) * 1.6);
  const isKnot = Math.hypot((side - 0.3 - 0.4 * vein) * 6, (end - 0.5) * 9) < 0.45 && vein > 0.8;
  return {
    ink: "wood",
    light: Math.min(1, tone * grain * shade * (isKnot ? 0.6 : 1)),
    glyph: isKnot ? "@" : vein > 0.66 ? line : vein > 0.33 ? ":" : "'",
  };
}

/** Round rug: fringe, two borders, a ring of diamonds, and a plain middle for the tree. */
function rugSpot(x: number, y: number, size: number): Spot {
  const reach = rugReach(x, y, size);
  const angle = Math.atan2((y - RUG.forward) / RUG.height, x / RUG.width);
  if (reach > 0.96) {
    const isThread = Math.sin(angle * 150) > -0.2;
    return { ink: "trim", light: isThread ? 0.75 : 0.25, glyph: "|" };
  }
  if (reach > 0.88) return { ink: "trim", light: 0.95, glyph: "=" };
  if (reach > 0.84) return { ink: "rug", light: 0.4, glyph: "-" };

  const turn = ((angle / (Math.PI * 2)) * DIAMONDS + DIAMONDS) % 1;
  const diamond = Math.abs(turn - 0.5) * 2 + Math.abs(reach - 0.7) / 0.14;
  if (diamond < 0.35) return { ink: "rug", light: 0.5, glyph: "." };
  if (diamond < 0.95) return { ink: "trim", light: 0.85, glyph: "*" };
  if (reach > 0.5 && reach < 0.54) return { ink: "trim", light: 0.7, glyph: "-" };

  // Woven cloth: neighboring threads catch the light in turns.
  const weave = Math.floor(x * 2) + Math.floor(y * 2);
  // The tree and the gifts shade the middle.
  const shadow = 1 - 0.35 * Math.exp(-((x / 18) ** 2) - ((y - 0.8) / 1.6) ** 2);
  return { ink: "rug", light: (weave % 2 ? 0.72 : 0.62) * shadow, glyph: weave % 2 ? "#" : "+" };
}

export type FloorColors = { wood: string; rug: string; trim: string };

/** Draws the floor. The foot of the tree is `HORIZON` rows below the top, in the middle. */
export function drawFloor(
  styles: CSSStyleDeclaration,
  tokens: FloorColors,
  size: { width: number; height: number; rug: number },
  charWidth: number,
  charHeight: number,
  rowHeight: number,
): HTMLCanvasElement {
  const read = (token: string) => styles.getPropertyValue(token);
  const inks: Record<string, string> = {
    wood: read(tokens.wood),
    gap: read("--gray-700"),
    rug: read(tokens.rug),
    trim: read(tokens.trim),
  };
  const canvas = drawSprite(
    styles,
    {
      width: size.width,
      height: size.height,
      top: HORIZON,
      charWidth,
      charHeight,
      rowHeight,
      tint: TINT,
      shadow: 0,
    },
    (x, y) => {
      const spot = floorSpot(x, y, size.rug);
      return spot && { ...spot, ink: inks[spot.ink] };
    },
  );
  // The far part, behind the tree, dissolves into the night.
  const ctx = canvas.getContext("2d")!;
  const fade = ctx.createLinearGradient(0, 0, 0, FADE_ROWS * rowHeight);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(0.5, "rgb(0 0 0 / 0.4)");
  fade.addColorStop(1, "black");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}
