import { drawSprite, type Spot } from "./ascii-sprite";
import { createFire, stepFire } from "./fire";
import { FIREPLACE } from "./settings";

/** Colors of the fireplace, as design system tokens. `flames` goes from the edge to the core. */
export type FireplaceColors = { brick: string; mantel: string; flames: string[] };

/** Sizes in rows, up from the hearth. */
const HALF_WIDTH = 11.5;
const HEIGHT = 27;
const MANTEL = 16.4;
const OPENING = { half: 6.3, side: 8.6, arch: 2.6 };
/** Part of the opening that the flames can fill. */
const FLAMES = { half: 5.2, height: 10.2 };
/** Rows between the fireplace and the edge of the screen, and the least it can shrink. */
const EDGE = 1.5;
const MIN_SCALE = 0.6;
/** Rows behind the foot of the tree. */
export const HEARTH = -2.6;

const HEAT_LEVELS = 12;
const HEAT_GLYPHS = " .':;~^*%#&@";

export type FireplacePlace = { x: number; halfWidth: number; scale: number };

/** Where the fireplace stands, in rows from the middle of the screen. Nothing without room. */
export function placeFireplace(
  side: "left" | "right" | "none",
  { halfScreen, halfTree }: { halfScreen: number; halfTree: number },
): FireplacePlace | undefined {
  const room = (halfScreen - halfTree - EDGE) / 2;
  const scale = Math.min(FIREPLACE.size, room / HALF_WIDTH);
  if (side === "none" || scale < MIN_SCALE * Math.min(1, FIREPLACE.size)) return undefined;
  const halfWidth = HALF_WIDTH * scale;
  // In the middle of the free space, but never far from the tree.
  const x = Math.min(halfTree + EDGE / 2 + room, halfTree + halfWidth + 4);
  return { x: side === "left" ? -x : x, halfWidth, scale };
}

function noise(a: number, b: number): number {
  const value = Math.sin(a * 91.7 + b * 47.3) * 24634.63;
  return value - Math.floor(value);
}

/** Height of the opening at a distance from its middle. */
function openingTop(x: number): number {
  const across = x / OPENING.half;
  return Math.abs(across) >= 1 ? 0 : OPENING.side + OPENING.arch * Math.sqrt(1 - across * across);
}

/** The masonry at a point: x from the middle, `up` from the hearth. */
function masonry(x: number, up: number): Spot | undefined {
  const across = Math.abs(x);
  // Hearth slab, which sticks out in front.
  if (up < 0.9) {
    if (up < -0.7 || across > HALF_WIDTH) return undefined;
    const isEdge = up < 0;
    return { ink: "stone", light: isEdge ? 0.35 : 0.62, glyph: isEdge ? "=" : "_" };
  }
  if (up < openingTop(x)) {
    // Sooty bricks at the back.
    const row = Math.floor(up / 1.1);
    const brick = (x + (row % 2) * 1.3 + 40) % 2.6;
    const isJoint = brick < 0.16 || up % 1.1 < 0.16;
    return { ink: "stone", light: isJoint ? 0.02 : 0.05, glyph: isJoint ? " " : "." };
  }
  // Stones around the arch, each one wedged against the next.
  const isFrame = across < OPENING.half + 1.3 && up < openingTop(x / 1.2) + 1.5;
  if (isFrame) {
    const angle = Math.atan2(up - OPENING.side, x);
    const wedge = up > OPENING.side ? ((angle * 5.5) % 1 + 1) % 1 : (up % 1.7) / 1.7;
    const light = wedge < 0.12 ? 0.18 : 0.5 + 0.2 * noise(Math.floor(angle * 5.5), 3);
    return { ink: "stone", light, glyph: wedge < 0.12 ? "|" : "#" };
  }
  if (up > MANTEL - 1.5 && up < MANTEL + 0.35) {
    const half = up > MANTEL - 0.6 ? HALF_WIDTH : HALF_WIDTH - 0.8;
    if (across > half) return undefined;
    const isTop = up > MANTEL;
    return { ink: "mantel", light: isTop ? 0.95 : up > MANTEL - 0.6 ? 0.7 : 0.42, glyph: "=" };
  }
  const half = up > MANTEL ? 7.6 : 9.7;
  if (across > half || up > HEIGHT) return undefined;
  const row = Math.floor(up / 1.1);
  const shifted = x + (row % 2) * 1.35 + 54;
  const isJoint = shifted % 2.7 < 0.2 || up % 1.1 < 0.18;
  if (isJoint) return { ink: "stone", light: 0.14, glyph: "-" };
  const tone = 0.42 + 0.24 * noise(Math.floor(shifted / 2.7), row);
  return { ink: "brick", light: tone * (1 - 0.25 * (x / half)), glyph: tone > 0.55 ? "#" : "+" };
}

/** The bonfire: a coiled sword in a heap of ash and bones. */
function bonfire(x: number, up: number): Spot | undefined {
  // The sword leans a little, like it was thrust in by hand.
  const lean = x - 0.35 + (up - 1) * 0.06;
  if (up > 1 && up < 9.4) {
    const away = Math.abs(lean);
    if (up > 9 && away < 0.42) return { ink: "steel", light: 0.8, glyph: "o" };
    if (up > 7.6 && up <= 9 && away < 0.2) return { ink: "stone", light: 0.6, glyph: "|" };
    if (up > 7.05 && up <= 7.6 && away < 1.35 - Math.abs(up - 7.35)) {
      return { ink: "steel", light: 0.85, glyph: "=" };
    }
    if (up <= 7.05) {
      // The blade is wound like a rope: its width and its light turn around it.
      const turn = Math.sin(up * 4.2 + lean * 3);
      if (away < 0.42 + 0.16 * Math.sin(up * 4.2)) {
        const isHot = up < 3.4;
        return { ink: isHot ? "ember" : "steel", light: 0.55 + 0.4 * turn, glyph: turn > 0 ? "/" : "\\" };
      }
    }
  }
  const heap = 0.9 + 1.7 * Math.exp(-((x / 2.6) ** 2)) + 0.15 * Math.sin(x * 5);
  if (up < 0.9 || up > heap || Math.abs(x) > 5) return undefined;
  // Bones and a skull stick out of the ash.
  const bones: [number, number, number, number][] = [
    [-2.5, 1.35, 1.0, 0.35],
    [2.7, 1.25, 1.1, -0.3],
    [-0.9, 1.9, 0.8, -0.6],
    [1.5, 1.95, 0.7, 0.5],
  ];
  for (const [bx, by, long, tilt] of bones) {
    const along = (x - bx) * Math.cos(tilt) + (up - by) * Math.sin(tilt);
    const off = -(x - bx) * Math.sin(tilt) + (up - by) * Math.cos(tilt);
    if (Math.abs(along) < long && Math.abs(off) < (Math.abs(along) > long - 0.25 ? 0.24 : 0.13)) {
      return { ink: "bone", light: 0.75, glyph: "=" };
    }
  }
  const speck = noise(Math.floor(x * 5), Math.floor(up * 5));
  if (speck > 0.86) return { ink: "ember", light: 0.75, glyph: "*" };
  return { ink: "ash", light: 0.3 + 0.35 * speck, glyph: speck > 0.5 ? ":" : "." };
}

/** Builds the fireplace for one screen. `fire.isOn` can change at any time. */
export function createFireplace(
  styles: CSSStyleDeclaration,
  colors: FireplaceColors,
  { scale }: FireplacePlace,
  isOn: boolean,
  charWidth: number,
  charHeight: number,
  rowHeight: number,
) {
  const read = (token: string) => styles.getPropertyValue(token);
  const dark = read("--bg-base");
  const mix = (ink: string, percent: number, base: string) =>
    `color-mix(in srgb, ${ink} ${percent}%, ${base})`;
  const flames = colors.flames.map(read);
  const inks: Record<string, string> = {
    brick: read(colors.brick),
    mantel: read(colors.mantel),
    stone: read("--gray-300"),
    steel: read("--gray-200"),
    ash: read("--gray-400"),
    bone: read("--gray-100"),
    ember: flames[Math.floor(flames.length / 2)],
  };
  const paint = (spotAt: (x: number, up: number) => Spot | undefined, tint: number) =>
    drawSprite(
      styles,
      {
        width: 2 * HALF_WIDTH * scale + 1,
        height: (HEIGHT + 1) * scale,
        top: HEIGHT * scale,
        charWidth,
        charHeight,
        rowHeight,
        tint,
        shadow: 0,
      },
      (x, y) => {
        const spot = spotAt(x / scale, -y / scale);
        return spot && { ...spot, ink: inks[spot.ink] };
      },
    );

  const wall = paint(masonry, 0.45);
  const heap = paint(bonfire, 0.7);
  const { width, height } = wall;
  const middle = width / 2;
  const ground = HEIGHT * scale * rowHeight;

  // The chimney disappears into the dark.
  const wallCtx = wall.getContext("2d")!;
  const fade = wallCtx.createLinearGradient(0, 0, 0, (HEIGHT - MANTEL) * scale * rowHeight);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(0.85, "black");
  wallCtx.globalCompositeOperation = "destination-in";
  wallCtx.fillStyle = fade;
  wallCtx.fillRect(0, 0, width, height);

  // The same characters in the color of the fire, stronger near it. Faded in with the flames.
  const glow = document.createElement("canvas");
  glow.width = width;
  glow.height = height;
  const glowCtx = glow.getContext("2d")!;
  glowCtx.drawImage(wall, 0, 0);
  // Multiplied, so what is dark stays dark and only the lit characters warm up.
  glowCtx.globalCompositeOperation = "multiply";
  glowCtx.fillStyle = inks.ember;
  glowCtx.fillRect(0, 0, width, height);
  glowCtx.globalCompositeOperation = "destination-in";
  glowCtx.drawImage(wall, 0, 0);
  const heart = ground - 4 * scale * rowHeight;
  const halo = glowCtx.createRadialGradient(middle, heart, 0, middle, heart, 13 * scale * rowHeight);
  halo.addColorStop(0, "black");
  halo.addColorStop(0.45, "rgb(0 0 0 / 0.55)");
  halo.addColorStop(1, "transparent");
  glowCtx.fillStyle = halo;
  glowCtx.fillRect(0, 0, width, height);

  // One character per heat level, from the dark edge of a flame to its core.
  const stamps = document.createElement("canvas");
  stamps.width = HEAT_LEVELS * charWidth;
  stamps.height = charHeight;
  const stampCtx = stamps.getContext("2d")!;
  stampCtx.font = `700 ${charHeight}px ${styles.fontFamily}`;
  stampCtx.textBaseline = "top";
  for (let level = 1; level < HEAT_LEVELS; level++) {
    const at = (level / (HEAT_LEVELS - 1)) * (flames.length - 1);
    const from = Math.min(flames.length - 2, Math.floor(at));
    const ink = mix(flames[from + 1], Math.round((at - from) * 100), flames[from]);
    stampCtx.globalAlpha = Math.min(0.75, 0.12 + level * 0.07);
    stampCtx.fillStyle = mix(ink, 70, dark);
    stampCtx.fillRect(level * charWidth, 0, charWidth, charHeight);
    stampCtx.globalAlpha = 1;
    stampCtx.fillStyle = ink;
    stampCtx.fillText(HEAT_GLYPHS[level], level * charWidth, 0);
  }

  const fire = createFire(
    Math.max(8, Math.round((2 * FLAMES.half * scale * rowHeight) / charWidth)),
    Math.max(8, Math.round((FLAMES.height * scale * rowHeight) / charHeight)),
    isOn,
  );
  const left = Math.round(middle - (fire.cols * charWidth) / 2);
  const top = Math.round(ground - 1.2 * scale * rowHeight - fire.rows * charHeight);

  // Everything is put together here, in device pixels, and stamped on the screen once.
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const drawFlames = (alpha: number) => {
    ctx.globalAlpha = alpha;
    for (let i = 0; i < fire.heat.length; i++) {
      const level = Math.round(fire.heat[i] * (HEAT_LEVELS - 1));
      if (level === 0) continue;
      const x = left + (i % fire.cols) * charWidth;
      const y = top + Math.floor(i / fire.cols) * charHeight;
      ctx.drawImage(stamps, level * charWidth, 0, charWidth, charHeight, x, y, charWidth, charHeight);
    }
    ctx.globalAlpha = 1;
  };

  return {
    canvas,
    fire,
    /** Device pixels from the top of the canvas to the hearth. */
    ground,
    step(seconds: number, burning: boolean) {
      stepFire(fire, seconds, burning);
    },
    draw() {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(wall, 0, 0);
      drawFlames(1);
      ctx.drawImage(heap, 0, 0);
      // Thin flames in front of the sword put it inside the fire.
      drawFlames(0.4);
      if (fire.flicker > 0) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = fire.flicker;
        ctx.drawImage(glow, 0, 0);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
      ctx.font = `700 ${charHeight}px ${styles.fontFamily}`;
      ctx.textBaseline = "top";
      for (const { x, y, life, total } of fire.sparks) {
        const age = life / total;
        ctx.globalAlpha = Math.min(1, age * 1.6);
        ctx.fillStyle = flames[Math.min(flames.length - 1, Math.floor(age * flames.length))];
        ctx.fillText(age > 0.5 ? "*" : ".", left + x * charWidth, top + y * charHeight);
      }
      ctx.globalAlpha = 1;
    },
  };
}

