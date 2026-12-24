import { drawSprite, lit, type Spot } from "./ascii-sprite";

/** Rows from the middle of the star to a point, on a 68-row tree. */
export const STAR_ROWS = 3.9;
/** Distance to the inner corners, as a share of the points. */
const INNER = 0.42;
/** How far the rays go, as a share of the points. */
const RAYS = 2.3;
const HALF_TURN = Math.PI / 5;
const TINT = 0.75;

/** What the star has at a point. The tips are at distance 1 and the first one points up. */
export function starSpot(x: number, y: number): Omit<Spot, "ink"> | undefined {
  const { tip, side } = fold(x, y);
  const [cornerX, cornerY] = [INNER * Math.cos(HALF_TURN), INNER * Math.sin(HALF_TURN)];
  const bend = Math.abs(side);
  const edge = cornerY / (Math.sin(bend) * (1 - cornerX) + Math.cos(bend) * cornerY);
  const reach = Math.hypot(x, y) / edge;
  if (reach > 1) return undefined;

  // Every point is a ridge with two flat faces.
  const face = tip + Math.sign(side || 1) * 1.15;
  // The points that aim straight at the lamp, or away from it, still need two tones.
  const cut = side < 0 ? 0.08 : -0.08;
  const light = Math.min(1, lit(Math.sin(face) * 0.72, -Math.cos(face) * 0.72, 0.3) + cut);
  const isRidge = bend < 0.05 && reach > 0.12;
  return {
    light: isRidge ? 1 : light,
    glyph: isRidge ? "|" : light > 0.8 ? "#" : light > 0.55 ? "*" : "+",
  };
}

/** Direction of the closest tip, and the angle from it, from the top and clockwise. */
function fold(x: number, y: number) {
  const angle = Math.atan2(x, -y);
  const tip = Math.round(angle / (2 * HALF_TURN)) * 2 * HALF_TURN;
  return { tip, side: angle - tip };
}

/** Thin rays between the characters of the night, long at the tips and short between them. */
function raySpot(x: number, y: number): Omit<Spot, "ink"> | undefined {
  const away = Math.hypot(x, y);
  const { side } = fold(x, y);
  const fromCorner = Math.abs(Math.abs(side) - HALF_TURN);
  const isLong = Math.abs(side) * away < 0.06;
  const isShort = fromCorner * away < 0.05;
  const end = isLong ? RAYS : isShort ? 0.6 * RAYS : 0;
  if (away > end) return undefined;
  const fade = 1 - away / end;
  // Broken lines twinkle, solid ones look like spikes.
  if (Math.sin(away * 26) < -0.2) return undefined;
  return { light: fade ** 0.6, glyph: fade > 0.45 ? "+" : fade > 0.2 ? ":" : "." };
}

/** Light of the star from 0 to 1. `near` is 1 with the pointer on it and 0 out of reach. */
export function starLight(seconds: number, near: number): number {
  const idle = 0.55 + 0.17 * Math.sin(seconds * 1.7) + 0.08 * Math.sin(seconds * 4.3);
  return idle + (1 - idle) * near;
}

/** The star with its light off, the light to fade in on top, and the rays. All centered. */
export function drawStar(
  styles: CSSStyleDeclaration,
  token: string,
  size: number,
  charWidth: number,
  charHeight: number,
  rowHeight: number,
) {
  const color = styles.getPropertyValue(token);
  const white = styles.getPropertyValue("--fg-1");
  const reach = STAR_ROWS * size;
  const paint = (
    extent: number,
    tint: number,
    shadow: number,
    spotAt: (x: number, y: number) => Spot | undefined,
  ) =>
    drawSprite(
      styles,
      {
        width: 2 * extent * reach,
        height: 2 * extent * reach,
        top: extent * reach,
        charWidth,
        charHeight,
        rowHeight,
        tint,
        shadow,
      },
      (x, y) => spotAt(x / reach, y / reach),
    );

  const star = paint(1.3, TINT, 0.6 * size, (x, y) => {
    const spot = starSpot(x, y);
    return spot && { ...spot, ink: color, light: spot.light * 0.72 };
  });
  const shine = paint(1.3, 0.9, 0, (x, y) => {
    const spot = starSpot(x, y);
    // The heart of the star burns white, and the points keep the color.
    const heat = Math.round(70 * Math.max(0, 1 - Math.hypot(x, y) * 1.5));
    return spot && { ...spot, ink: `color-mix(in srgb, ${white} ${heat}%, ${color})` };
  });
  const rays = paint(RAYS, 0.35, 0, (x, y) => {
    const spot = raySpot(x, y);
    return spot && { ...spot, ink: color };
  });
  return { star, shine, rays };
}
