import { drawSprite, lit, type Spot } from "./ascii-sprite";
import type { Ball } from "./balls";
import { GAME_HALF, GAMES, gameSpot, MIXES, type Game } from "./game-art";
import { outline, type Zone } from "./lights";
import { CHARMS } from "./settings";
import { EMPTY, type Tree } from "./tree";

type Personal = "can" | "controller" | "die" | "logo";
export type CharmKind = Personal | Game;

/** A personal ornament. It swings like a ball. */
export type Charm = Ball & {
  kind: CharmKind;
  zone: Zone;
  scale: number;
  /** Face of the die that shows. Always 0 for the others. */
  face: number;
  /** Seconds until the die can roll again. */
  rest: number;
};

export type CharmSprite = {
  /** One drawing per face. Only the die has more than one. */
  faces: HTMLCanvasElement[];
  /** Device pixels from the hook to the middle, and the size the pointer feels. */
  length: number;
  radius: number;
};

/** Half width and half height of each drawing, in rows of a 68-row tree. */
const HALF: Record<CharmKind, { width: number; height: number }> = {
  can: { width: 1.45, height: 2.7 },
  controller: { width: 2.7, height: 1.8 },
  die: { width: 2.1, height: 2.1 },
  logo: { width: 3.1, height: 3.1 },
  ...GAME_HALF,
};
/** Wire between the bough and the ornament, in rows. */
const HOOK = 0.8;
const FULL_ROWS = 68;
/** Small trees keep ornaments large enough to recognize. */
const MIN_SCALE = 0.75;
/** Rows between two ornaments. */
const GAP = 0.3;
const DIE_FACES = ["20", "7", "13", "1", "18", "4"];
/** How much the characters also tint their cells. White and brand colors need more to stand out. */
const TINT: Record<Personal, number> = { can: 0.82, controller: 0.68, die: 0.62, logo: 0.78 };
const GAME_TINT = 0.78;

const isGame = (kind: CharmKind): kind is Game => GAMES.some((game) => game === kind);

/**
 * Good places, in order of preference: share of the tree height, and of its half width. The first
 * ones are spread evenly. The last of each kind only gets used when another ornament is left out.
 */
const PLACES: Record<CharmKind, [down: number, across: number][]> = {
  logo: [[0.25, 0], [0.831, -0.05]],
  frostWyrm: [[0.7, -0.39]],
  lucario: [[0.5, -0.81]],
  theLastOfUs: [[0.588, 0.8]],
  charizard: [[0.645, 0.01]],
  eldenRing: [[0.324, -0.77]],
  residentEvil: [[0.691, 0.84]],
  rayquaza: [[0.822, -0.05]],
  can: [[0.485, 0.84], [0.831, -0.8], [0.831, 0.42], [0.5, -0.81]],
  controller: [[0.618, -0.77], [0.701, 0.4], [0.691, 0.84]],
  die: [[0.324, 0.75], [0.831, -0.44], [0.831, 0.8], [0.632, 0.01]],
};

/** Hangs the ornaments in their places, leaving out the ones that would cover something. */
export function hangCharms(tree: Tree, cellRatio: number, wreath?: Zone): Charm[] {
  const { cols, rows } = tree;
  const middle = (cols - 1) / 2;
  const widths = outline(tree);
  const scale = Math.max(MIN_SCALE, rows / FULL_ROWS) * CHARMS.size;
  const wanted: [CharmKind, number][] = [
    ["logo", CHARMS.logos],
    ...GAMES.map((game): [CharmKind, number] => [game, CHARMS.games.includes(game) ? 1 : 0]),
    ["can", CHARMS.cans],
    ["controller", CHARMS.controllers],
    ["die", CHARMS.dice],
  ];

  const charms: Charm[] = [];
  for (const [kind, count] of wanted) {
    const { width, height } = HALF[kind];
    let hung = 0;
    for (const [down, across] of PLACES[kind]) {
      if (hung >= count || scale <= 0) break;
      const center = Math.round(down * rows);
      const hook = Math.max(0, Math.round(center - (height + HOOK) * scale)) * cols;
      let col = Math.round(middle + across * widths[center]);
      // Boughs leave gaps at the edge, so slide in until there is one to hang from and leaves behind.
      const isBare = () =>
        tree.kind[hook + col] === EMPTY || tree.kind[center * cols + col] === EMPTY;
      while (isBare() && col !== middle) col += Math.sign(middle - col);
      const zone = { x: col / cellRatio, y: center, radius: Math.max(width, height) * scale };
      const taken = [...charms.map((charm) => charm.zone), ...(wreath ? [wreath] : [])];
      const isFree = taken.every(
        (other) =>
          Math.hypot(other.x - zone.x, other.y - zone.y) > other.radius + zone.radius + GAP,
      );
      if (!isFree) continue;
      charms.push({
        kind,
        zone,
        scale,
        cell: hook + col,
        color: 0,
        facing: Math.sqrt(Math.max(0, 1 - across * across)),
        angle: 0,
        speed: 0,
        anchorSpeed: 0,
        face: kind === "die" ? hung % DIE_FACES.length : 0,
        rest: 0,
      });
      hung++;
    }
  }
  return charms;
}

/** Another face, never the one that shows now. */
export function rollDie(face: number, faces: number, random = Math.random): number {
  return (face + 1 + Math.floor(random() * (faces - 1))) % faces;
}

export function drawCharm(
  styles: CSSStyleDeclaration,
  { kind, scale, facing }: Charm,
  dieToken: string,
  charWidth: number,
  charHeight: number,
  rowHeight: number,
): CharmSprite {
  const token = (name: string) => styles.getPropertyValue(name);
  const read = (ink: string) => {
    if (!(ink in MIXES)) return token(ink);
    const [first, percent, second] = MIXES[ink];
    return `color-mix(in srgb, ${token(first)} ${percent}%, ${token(second)})`;
  };
  const half = HALF[kind];
  const length = (half.height + HOOK) * scale;
  const brightness = 0.7 + 0.3 * facing;
  const draw = () =>
    drawSprite(
      styles,
      {
        width: 2 * (half.width + 1) * scale,
        height: (2 * half.height + HOOK + 1) * scale,
        top: length,
        charWidth,
        charHeight,
        rowHeight,
        tint: isGame(kind) ? GAME_TINT : TINT[kind],
        shadow: scale,
      },
      (x, y) => {
        const spot = charmSpot(kind, x / scale, y / scale);
        if (!spot) return undefined;
        const ink = read(spot.ink === DIE ? dieToken : spot.ink);
        return { ...spot, ink, light: spot.light * brightness };
      },
    );

  const faces = (kind === "die" ? DIE_FACES : [""]).map((label) => {
    const canvas = draw();
    if (label) {
      const ctx = canvas.getContext("2d")!;
      ctx.font = `700 ${1.45 * scale * rowHeight}px ${styles.fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = read("--fg-1");
      ctx.fillText(label, canvas.width / 2, (length + 0.2 * scale) * rowHeight);
    }
    return canvas;
  });
  return {
    faces,
    length: length * rowHeight,
    radius: Math.min(half.width, half.height) * scale * rowHeight,
  };
}

/** Stands for the color of the die, which depends on the theme. */
const DIE = "die";

/** What the drawing has at a point, in rows from its middle. `ink` is a design system token. */
export function charmSpot(kind: CharmKind, x: number, y: number): Spot | undefined {
  const { height } = HALF[kind];
  if (Math.abs(x) < 0.13 && y < -height + 0.1 && y > -height - HOOK) {
    return { ink: "--fg-3", light: 0.9, glyph: "|" };
  }
  return isGame(kind) ? gameSpot(kind, x, y) : DRAWINGS[kind](x, y);
}

const DRAWINGS: Record<Personal, (x: number, y: number) => Spot | undefined> = {
  can: canSpot,
  controller: controllerSpot,
  die: dieSpot,
  logo: logoSpot,
};

/** White energy drink can with three gray claw marks. */
function canSpot(x: number, y: number): Spot | undefined {
  const { width, height } = HALF.can;
  const edge = Math.abs(y) / height;
  if (edge > 1) return undefined;
  // Both ends taper toward a metal rim.
  const half = width * (edge > 0.82 ? 1 - (edge - 0.82) * 1.5 : 1);
  if (Math.abs(x) > half) return undefined;
  const light = lit((x / half) * 0.95, 0, 0.55);
  if (edge > 0.9) return { ink: "--gray-300", light, glyph: "=" };

  // The M: three claw strokes, the middle one shorter.
  const strokes: [number, number, number][] = [
    [-0.72, -1.4, 1.35],
    [0, -1.05, 0.95],
    [0.72, -1.4, 1.6],
  ];
  for (const [at, from, to] of strokes) {
    if (y < from || y > to) continue;
    const along = (y - from) / (to - from);
    // Wide at the top and thin at the end, like a claw mark.
    const torn = 0.08 * Math.sin(y * 7 + at * 5);
    const thick = 0.27 * (1 - along * 0.7);
    if (Math.abs(x - at - torn) < thick) return { ink: "--gray-500", light: 0.7, glyph: "/" };
  }
  if (y > 1.75 && y < 2) return { ink: "--gray-300", light: light * 0.8, glyph: "-" };
  return { ink: "--gray-50", light, glyph: light > 0.8 ? "#" : light > 0.55 ? "+" : ":" };
}

/** Game controller: two grips, a D-pad, two sticks and four colored buttons. */
function controllerSpot(x: number, y: number): Spot | undefined {
  const buttons: [string, number, number][] = [
    ["--warning-500", 1.5, -0.85],
    ["--danger-500", 1.95, -0.4],
    ["--success-300", 1.5, 0.05],
    ["--purple-400", 1.05, -0.4],
  ];
  for (const [ink, bx, by] of buttons) {
    if (Math.hypot(x - bx, y - by) < 0.27) return { ink, light: 1, glyph: "o" };
  }
  const [padX, padY] = [Math.abs(x + 1.5), Math.abs(y + 0.4)];
  if ((padX < 0.19 && padY < 0.58) || (padY < 0.19 && padX < 0.58)) {
    return { ink: "--gray-700", light: 1, glyph: "+" };
  }
  for (const side of [-1, 1]) {
    const [sx, sy] = [(x - side * 0.62) / 0.42, (y - 0.42) / 0.42];
    if (Math.hypot(sx, sy) < 1) {
      return { ink: "--gray-500", light: lit(sx, sy, 0.35), glyph: "@" };
    }
  }

  const side = Math.sign(x) || 1;
  const across = Math.abs(x);
  const isBody = across < 1.9 && Math.abs(y + 0.35) < 0.95;
  // Grips lean outward.
  const [gx, gy] = [across - 1.75 - (y - 0.4) * 0.22, y - 0.25];
  const isGrip = Math.hypot(gx / 0.85, gy / 1.5) < 1;
  const isShoulder = Math.abs(across - 1.45) < 0.6 && y > -1.6 && y < -1.2;
  if (isShoulder) return { ink: "--gray-400", light: 0.7, glyph: "=" };
  if (!isBody && !isGrip) return undefined;
  const light = lit((side * across) / 2.9, (y + 0.1) / 1.9, 0.35);
  return { ink: "--gray-200", light, glyph: light > 0.8 ? "#" : light > 0.6 ? "+" : ":" };
}

/** Twenty-sided die: a triangle in front with the facets around it. */
function dieSpot(x: number, y: number): Spot | undefined {
  const radius = HALF.die.height;
  const flat = radius * Math.cos(Math.PI / 6);
  let outside = -Infinity;
  for (let i = 0; i < 6; i++) {
    const normal = (i * Math.PI) / 3;
    outside = Math.max(outside, x * Math.cos(normal) + y * Math.sin(normal) - flat);
  }
  if (outside > 0) return undefined;

  let front = -Infinity;
  for (const normal of [-30, 90, 210]) {
    const at = (normal * Math.PI) / 180;
    front = Math.max(front, x * Math.cos(at) + y * Math.sin(at) - radius * 0.36);
  }
  const edge: Spot = { ink: "--gray-50", light: 0.75, glyph: "+" };
  if (Math.abs(front) < 0.08 || outside > -0.13) return edge;
  if (front < 0) return { ink: DIE, light: 0.62, glyph: "." };

  // Facets between the triangle and the outline, each in one flat tone.
  const turn = (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
  const facet = Math.floor(turn / (Math.PI / 3));
  const middle = facet * (Math.PI / 3) + Math.PI / 6 - Math.PI / 2;
  const light = lit(Math.cos(middle) * 0.75, Math.sin(middle) * 0.75, 0.2);
  return { ink: DIE, light, glyph: light > 0.7 ? "%" : light > 0.4 ? "x" : ":" };
}

/** KaiserInc logo on a medal: the K, its dot, and the crown on top. */
function logoSpot(x: number, y: number): Spot | undefined {
  const radius = HALF.logo.width;
  const away = Math.hypot(x, y);
  if (away > radius) return undefined;
  if (away > radius - 0.32) {
    return { ink: "--purple-500", light: lit(x / radius, y / radius, 0.45), glyph: "O" };
  }

  if (Math.hypot(x - 1.35, y - 1.3) < 0.4) return { ink: "--purple-600", light: 1, glyph: "@" };

  // Crown: a band with three points, tilted like in the logo.
  const [cx, cy] = [x + 0.35, y + 1.2 + (x + 0.35) * 0.28];
  if (Math.abs(cx) < 1.15) {
    if (cy > -0.02 && cy < 0.26) return { ink: "--purple-500", light: 1, glyph: "=" };
    const point = 1 - Math.abs((((cx / 1.15 + 1) * 1.5) % 1) - 0.5) * 2;
    if (cy <= 0 && cy > -1.2 * point) return { ink: "--purple-500", light: 1, glyph: "^" };
  }

  // K: a stem and two arms that meet at its middle.
  if (y > -0.7 && y < 1.7) {
    const isStem = x > -0.95 && x < -0.32;
    const arm = Math.abs(y - 0.5) * 0.72 - 0.3;
    const isArm = x >= -0.32 && x > arm - 0.05 && x < arm + 0.68;
    if (isStem || isArm) return { ink: "--gray-100", light: 1, glyph: "K" };
  }
  return { ink: "--gray-700", light: lit(x / radius, y / radius, 0.3) * 0.8, glyph: "." };
}
