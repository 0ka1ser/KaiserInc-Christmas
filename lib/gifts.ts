import { drawSprite, type Spot } from "./ascii-sprite";
import { BALLS, GIFTS } from "./settings";

/** A wrapped box on the ground. Sizes in rows of a 68-row tree. */
export type Gift = {
  /** Middle of the box, from the trunk. */
  x: number;
  width: number;
  height: number;
  /** How far in front of the tree it stands, which puts it lower on the screen. */
  forward: number;
  /** Index of its paper and ribbon in the theme. */
  color: number;
  /** Pixels above the ground, and speed upward. */
  lift: number;
  speed: number;
  /** 0 is closed, 1 is wide open. */
  open: number;
};

/** Depth of the box as it shows: up on the lid and right on the side. */
const DEPTH = 1.1;
/** Room above the box for its bow, and for the lid when it stands open. */
const BOW = 1.7;
const LID = 2.9;
/** How far the lid turns, and how long that takes in seconds. */
const LID_TURN = (108 * Math.PI) / 180;
const LID_SECONDS = 0.35;
/** Moments of the lid that have a drawing. */
export const LID_FRAMES = 5;
/** Rows of the canvas above the front of the box. */
export const GIFT_TOP = DEPTH + LID;
/** Part of those rows that is empty while the box is closed. */
export const GIFT_SPARE = LID - BOW;
const TINT = 0.55;

const BOXES: Pick<Gift, "x" | "width" | "height" | "forward" | "color">[] = [
  { x: -10.5, width: 5.6, height: 5.4, forward: 0.4, color: 1 },
  { x: 9.6, width: 6.2, height: 4.6, forward: 0.4, color: 0 },
  { x: -5, width: 4.8, height: 3.6, forward: 1.5, color: 0 },
  { x: 4, width: 4.2, height: 4, forward: 1.5, color: 2 },
  { x: -16.6, width: 5, height: 3.8, forward: 1.1, color: 2 },
  { x: 16, width: 4.6, height: 5, forward: 1.1, color: 1 },
];

/** The boxes, from the back to the front. */
export function placeGifts(): Gift[] {
  return BOXES.slice(0, GIFTS.count)
    .sort((a, b) => a.forward - b.forward)
    .map((box) => ({ ...box, lift: 0, speed: 0, open: 0 }));
}

/** Makes a gift jump. One that is already in the air keeps its course. */
export function hopGift(gift: Gift): void {
  if (gift.lift === 0 && gift.speed === 0) gift.speed = GIFTS.hop;
}

export function stepGift(gift: Gift, seconds: number, isOpen: boolean): void {
  const turn = (isOpen ? seconds : -seconds) / LID_SECONDS;
  gift.open = Math.max(0, Math.min(1, gift.open + turn));
  if (gift.lift === 0 && gift.speed === 0) return;
  gift.speed -= BALLS.gravity * seconds;
  gift.lift += gift.speed * seconds;
  if (gift.lift <= 0) {
    gift.lift = 0;
    gift.speed = 0;
  }
}

export function drawGift(
  styles: CSSStyleDeclaration,
  { width, height }: Gift,
  open: number,
  tokens: { paper: string; ribbon: string },
  scale: number,
  charWidth: number,
  charHeight: number,
  rowHeight: number,
): HTMLCanvasElement {
  const paper = styles.getPropertyValue(tokens.paper);
  const ribbon = styles.getPropertyValue(tokens.ribbon);
  return drawSprite(
    styles,
    {
      width: (width + 2 * DEPTH + 1) * scale,
      height: (GIFT_TOP + height + 1) * scale,
      top: GIFT_TOP * scale,
      charWidth,
      charHeight,
      rowHeight,
      tint: TINT,
      shadow: scale,
    },
    (x, y) => {
      const spot = giftSpot(x / scale, y / scale, width, height, open);
      // The light inside has the color of the ribbon.
      return spot && { ...spot, ink: spot.ink === "paper" ? paper : ribbon };
    },
  );
}

/** What the box has at a point: x from the middle of its front, y down from the edge of the lid. */
export function giftSpot(
  x: number,
  y: number,
  width: number,
  height: number,
  open: number,
): Spot | undefined {
  const half = width / 2;
  const band = Math.min(0.5, width * 0.1);

  if (open > 0) {
    const lid = openLid(x, y, half, band, open);
    if (lid) return lid;
    if (y < 0 && y > -DEPTH && Math.abs(x + y) <= half) {
      const isRim = Math.abs(x + y) > half - 0.22 || y > -0.16 || y < -DEPTH + 0.14;
      if (isRim) return { ink: "paper", light: 0.95, glyph: "=" };
      // Something shines at the bottom of the box.
      return { ink: "inside", light: 0.55 + 0.45 * (1 - Math.abs(x + y) / half), glyph: "*" };
    }
    if (y <= -DEPTH || (y < 0 && Math.abs(x + y) > half && x <= half)) return undefined;
  }

  // Bow: two loops and a knot, in the middle of the lid. An open lid hides it.
  const [bx, by] = [x - DEPTH / 2, open > 0 ? Infinity : y + DEPTH / 2 + 0.5];
  if (Math.hypot(bx / 0.4, by / 0.42) < 1) return { ink: "ribbon", light: 1, glyph: "@" };
  const loop = Math.hypot((Math.abs(bx) - 0.95) / 0.85, (by + 0.25) / 0.62);
  if (loop < 1) {
    const isOpening = loop < 0.45;
    return { ink: "ribbon", light: isOpening ? 0.45 : 0.9, glyph: isOpening ? "." : "o" };
  }

  // Lid, seen from above, slanting to the right.
  if (y < 0 && y > -DEPTH) {
    const lid = x + y;
    if (Math.abs(lid) > half) return undefined;
    const isRibbon = Math.abs(lid) < band || Math.abs(y + DEPTH / 2) < 0.2;
    return isRibbon
      ? { ink: "ribbon", light: 1, glyph: "=" }
      : { ink: "paper", light: 0.95, glyph: "#" };
  }

  // Side, in the shade.
  const deep = x - half;
  if (deep > 0) {
    if (deep > DEPTH || y < -deep || y > height - deep) return undefined;
    return { ink: "paper", light: 0.32, glyph: ":" };
  }

  if (x < -half || y < 0 || y > height) return undefined;
  if (Math.abs(x) < band) return { ink: "ribbon", light: 0.85, glyph: "|" };
  if (Math.abs(y - height * 0.55) < 0.34) return { ink: "ribbon", light: 0.8, glyph: "=" };
  // The lid overhangs the box and shades the paper right under it.
  if (y > 0.9 && y < 1.15) return { ink: "paper", light: 0.35, glyph: "_" };
  const light = 0.78 - 0.2 * ((x + half) / width) - 0.12 * (y / height);
  const isDot = Math.hypot((((x + 9) % 1.4) - 0.7) / 0.3, (((y + 9) % 1.4) - 0.7) / 0.3) < 1;
  return { ink: "paper", light: isDot ? light + 0.2 : light, glyph: isDot ? "*" : "+" };
}

/** The lid while it turns around the back edge of the box. Past upright, it shows its inside. */
function openLid(x: number, y: number, half: number, band: number, open: number): Spot | undefined {
  const turn = open * LID_TURN;
  // From the hinge to the free edge: toward the viewer when flat, up when it stands.
  const side = -Math.cos(turn) * DEPTH;
  const down = Math.cos(turn) * DEPTH - Math.sin(turn) * (LID - 0.2);
  if (Math.abs(down) < 0.12) return undefined;
  const along = (y + DEPTH) / down;
  const across = x - DEPTH - along * side;
  if (along < 0 || along > 1 || Math.abs(across) > half + 0.12) return undefined;
  const isEdge = along > 0.92 || Math.abs(across) > half - 0.12;
  if (isEdge) return { ink: "paper", light: 0.95, glyph: "=" };
  if (Math.abs(across) < band) return { ink: "ribbon", light: 0.75, glyph: "|" };
  return { ink: "paper", light: turn > Math.PI / 2 ? 0.55 : 0.8, glyph: "+" };
}
