import { TREE } from "./settings";

export const EMPTY = 0;
export const LEAF = 1;
export const BARK = 2;
export const WIRE = 3;
export const RIBBON = 4;

/** Tree width as a share of its height. */
export const TREE_WIDTH = 0.92;

/** One entry per grid cell. `nx`, `ny`, `nz` say where the surface faces: right, down, viewer. */
export type Tree = {
  cols: number;
  rows: number;
  glyph: string[];
  kind: Uint8Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  /** Built-in darkness of the spot, from 0 (deep inside) to 1 (outer tip). */
  shade: Float32Array;
  /** Distance to the viewer, in tree heights. Higher is closer. */
  depth: Float32Array;
  /** How far the spot gives way when brushed, from 0 (trunk foot) to 1 (outer tip). */
  flex: Float32Array;
};

/** Point on the tree. Units are tree heights: x from the trunk, y from the top, z to the viewer. */
type Dab = {
  x: number;
  y: number;
  z: number;
  normal: [number, number, number];
  shade: number;
  glyph: string;
  kind: number;
};

/** Seeded random (mulberry32), so every visit grows the same tree. */
export function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds the tree in 3D and keeps, for each cell, the point closest to the viewer.
 * `margin` adds empty columns on each side, so boughs have room to swing.
 */
export function buildTree(rows: number, cellRatio: number, margin = 0): Tree {
  const scaleX = rows * cellRatio;
  const middle = Math.ceil((TREE_WIDTH * scaleX) / 2) + margin;
  const cols = middle * 2 + 1;
  const size = cols * rows;
  const tree: Tree = {
    cols,
    rows,
    glyph: new Array<string>(size).fill(" "),
    kind: new Uint8Array(size),
    nx: new Float32Array(size),
    ny: new Float32Array(size),
    nz: new Float32Array(size),
    shade: new Float32Array(size),
    depth: new Float32Array(size).fill(-Infinity),
    flex: Float32Array.from({ length: size }, (_, i) => {
      const x = Math.abs((i % cols) - middle) / scaleX;
      const y = Math.floor(i / cols) / rows;
      return y > 0.9 ? 0 : Math.min(1, x / (0.06 + 0.2 * y)) * 0.8 + (1 - y) * 0.2;
    }),
  };
  const { depth } = tree;

  const dab = ({ x, y, z, normal, shade, glyph, kind }: Dab) => {
    const col = middle + Math.round(x * scaleX);
    const row = Math.floor(y * rows);
    if (col < 0 || col >= cols || row < 0 || row >= rows) return;
    const i = row * cols + col;
    if (z <= depth[i]) return;
    depth[i] = z;
    tree.glyph[i] = glyph;
    tree.kind[i] = kind;
    [tree.nx[i], tree.ny[i], tree.nz[i]] = normal;
    tree.shade[i] = shade;
  };

  growTrunk(dab, rows, scaleX, seededRandom(7));
  growFoliage(dab, rows, scaleX, seededRandom(24));
  shadeLayers(tree);
  return tree;
}

function growTrunk(dab: (d: Dab) => void, rows: number, scaleX: number, random: () => number) {
  const bark = "||||!!}{:;I1";
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) / rows;
    if (y < 0.05) continue;
    const roots = Math.max(0, y - 0.96) * 0.25;
    const radius = 0.004 + 0.022 * y + roots;
    const reach = Math.round(radius * scaleX);
    for (let col = -reach; col <= reach; col++) {
      const side = reach === 0 ? 0 : (col / reach) * 0.97;
      const front = Math.sqrt(1 - side * side);
      const furrow = Math.sin(col * 2.1 + Math.sin(y * 40) * 1.3) > 0.55;
      dab({
        x: col / scaleX,
        y,
        z: radius * front,
        normal: [side, 0, front],
        shade: furrow ? 0.35 : 0.65 + random() * 0.35,
        glyph: furrow ? ":" : bark[Math.floor(random() * bark.length)],
        kind: BARK,
      });
    }
  }
}

/** Rows a tier's shadow reaches down, and how dark it gets right under the boughs. */
const SHADOW_ROWS = 4;
const SHADOW_STRENGTH = 0.8;
/** Difference in depth, in tree heights, that counts as another layer. */
const LAYER_STEP = 0.025;
const LAYER_FULL = 0.09;

/** Separates the layers: boughs shade what is behind and below them, and their hems catch light. */
function shadeLayers({ cols, rows, kind, depth, shade }: Tree) {
  // Average depth along the row, so single needles do not count as layers.
  const smooth = depth.map((_, i) => {
    let sum = 0;
    let count = 0;
    for (let side = -3; side <= 3; side++) {
      const near = i + side;
      if (Math.floor(near / cols) !== Math.floor(i / cols) || !kind[near]) continue;
      sum += depth[near];
      count++;
    }
    return count ? sum / count : -Infinity;
  });
  const stepBetween = (closer: number, farther: number) =>
    Math.max(0, Math.min(1, (smooth[closer] - smooth[farther] - LAYER_STEP) / LAYER_FULL));

  for (let i = 0; i < kind.length; i++) {
    if (kind[i] === EMPTY) continue;
    let shadow = 0;
    for (let up = 1; up <= SHADOW_ROWS; up++) {
      const above = i - up * cols;
      if (above < 0 || kind[above] === EMPTY) break;
      shadow = Math.max(shadow, stepBetween(above, i) * (1 - (up - 1) / SHADOW_ROWS));
    }
    const below = i + cols;
    const isHem = Math.floor(i / cols) < rows - 1 && kind[i] === LEAF;
    const hem = isHem ? (kind[below] === EMPTY ? 0.6 : stepBetween(i, below)) : 0;
    shade[i] = Math.min(1, shade[i] * (1 - SHADOW_STRENGTH * shadow) * (1 + 0.6 * hem));
  }
}

const TIERS = 11;

/**
 * Rings of boughs, short at the top and long at the bottom. Each bough leaves the trunk, droops,
 * lifts its tip, and carries twigs on both sides.
 */
function growFoliage(dab: (d: Dab) => void, rows: number, scaleX: number, random: () => number) {
  const vary = (amount: number) => (random() - 0.5) * 2 * amount;

  for (let tier = 0; tier < TIERS; tier++) {
    const down = tier / (TIERS - 1);
    const top = 0.028 + 0.684 * down ** 1.25;
    const reach = 0.022 + 0.353 * down ** 0.95;
    // Short boughs at the top hang steeper, which closes the tip into a point.
    const droop = 1.25 - 0.75 * down ** 0.6;
    const boughs = 7 + Math.round(down * 14);
    const turn = random() * Math.PI * 2;

    for (let bough = 0; bough < boughs; bough++) {
      const angle = turn + ((bough + vary(0.3)) / boughs) * Math.PI * 2;
      const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
      const length = reach * (1 + vary(0.1));
      const lift = vary(0.012) * down;
      const steps = Math.ceil(length * scaleX * 1.1) + 4;

      for (let step = 0; step <= steps; step++) {
        const along = step / steps;
        const out = length * along;
        const y = top + lift + length * droop * (0.6 * along + 0.84 * along ** 2 - 0.44 * along ** 4);
        const twig = 0.012 + length * 0.36 * (1 - along) ** 0.8 * Math.min(1, along * 4);

        for (const side of [-1, 1]) {
          // Twigs lean forward along the bough and sideways from it.
          const twigX = outX * 0.55 - outZ * side * 0.83;
          const twigZ = outZ * 0.55 + outX * side * 0.83;
          const needles = Math.ceil(twig * scaleX * 1.3) + 1;

          for (let n = 0; n <= needles; n++) {
            const spread = n / needles;
            const hang = twig * spread * 0.42;
            const depthOut = Math.min(1, (out + twig * spread * 0.55) / length);
            dab({
              x: outX * out + twigX * twig * spread,
              y: y + hang + vary(0.6 / rows),
              z: outZ * out + twigZ * twig * spread,
              normal: unit(
                outX * 0.75 + twigX * 0.3 + vary(0.28),
                -0.55 + spread * 0.75 + vary(0.28),
                outZ * 0.75 + twigZ * 0.3 + vary(0.28),
              ),
              // The inside of a tier sits in the shadow of the tier above.
              shade: (0.08 + 0.92 * depthOut ** 3) * (0.75 + random() * 0.25),
              glyph: needleGlyph(twigX + outX * 0.4, 0.42, random()),
              kind: LEAF,
            });
          }
        }
      }
    }
  }

  // Leading shoot at the very top.
  for (let row = 0; row < rows * 0.05; row++) {
    dab({ x: 0, y: (row + 0.5) / rows, z: 1, normal: [-0.3, -0.5, 0.8], shade: 0.9, glyph: "|", kind: LEAF });
  }
}

/** Character that leans the way the needle does on screen, with odd ones mixed in for texture. */
function needleGlyph(dx: number, dy: number, pick: number): string {
  const slope = dx / dy;
  const set =
    Math.abs(slope) < 0.6 ? "||!iY" : slope > 0 ? "\\\\\\\\%&" : "////%&";
  return set[Math.floor(pick * set.length)];
}

function unit(x: number, y: number, z: number): [number, number, number] {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

/** Ambient light, a fixed lamp up and to the left, and the pointer's glow. From 0 to 1. */
export function brightness(nx: number, ny: number, nz: number, shade: number, glow = 0): number {
  const lamp = Math.max(0, nx * -0.55 + ny * -0.55 + nz * 0.63);
  // The glow also reaches a little into the deep spots.
  return Math.min(1, shade * (0.28 + 0.8 * lamp) + (0.2 + 0.8 * shade) * glow);
}

/** Pixels between the tree and the pointer's lamp, and how far its light carries. */
const GLOW_HEIGHT = 55;
const GLOW_REACH = 95;

/** Light from a lamp held at the pointer. `dx` and `dy` go from the spot to the pointer, in pixels. */
export function pointerGlow(dx: number, dy: number, nx: number, ny: number, nz: number): number {
  const distance = Math.hypot(dx, dy, GLOW_HEIGHT);
  const facing = (nx * dx + ny * dy + nz * GLOW_HEIGHT) / distance;
  return Math.max(0, facing) * Math.exp(-(dx * dx + dy * dy) / (2 * GLOW_REACH ** 2));
}

/**
 * How the wind moves a bough by itself, from -1 to 1. Slow waves roll across the tree, so nearby
 * needles move together and each bough has its own timing. `x` and `y` are in tree heights.
 */
export function rustle(seconds: number, x: number, y: number): number {
  return (
    0.55 * Math.sin(seconds * 1.3 + y * 9 + x * 7) +
    0.3 * Math.sin(seconds * 2.1 - y * 23 + x * 11) +
    0.15 * Math.sin(seconds * 3.7 + y * 31 - x * 13)
  );
}

/** Every cell hangs on its own spring. Offsets are in pixels, speeds in pixels per second. */
export type Sway = Record<"x" | "y" | "speedX" | "speedY", Float32Array>;

/** Longest step the springs take at once. Longer ones make stiff springs blow up. */
const MAX_SPRING_STEP = 1 / 60;

export function createSway({ kind: { length } }: Tree): Sway {
  return {
    x: new Float32Array(length),
    y: new Float32Array(length),
    speedX: new Float32Array(length),
    speedY: new Float32Array(length),
  };
}

/** Kicks the springs near the pointer along its stroke. `at` is relative to the tree corner. */
export function brushSway(
  sway: Sway,
  { cols, flex }: Tree,
  cell: { width: number; height: number },
  at: { x: number; y: number },
  move: { x: number; y: number },
): void {
  for (let i = 0; i < flex.length; i++) {
    const dx = (i % cols) * cell.width - at.x;
    const dy = Math.floor(i / cols) * cell.height - at.y;
    const kick = TREE.brushStrength * flex[i] * Math.exp(-(dx * dx + dy * dy) / (2 * TREE.brushReach ** 2));
    sway.speedX[i] += move.x * kick;
    sway.speedY[i] += move.y * kick;
  }
}

export function stepSway({ x, y, speedX, speedY }: Sway, seconds: number): void {
  const steps = Math.ceil(seconds / MAX_SPRING_STEP - 1e-6);
  const slice = seconds / steps;
  const step = (offset: Float32Array, speed: Float32Array, i: number) => {
    speed[i] -= (TREE.stiffness * offset[i] + TREE.damping * speed[i]) * slice;
    offset[i] += speed[i] * slice;
    if (Math.abs(offset[i]) > TREE.swayLimit) {
      offset[i] = Math.sign(offset[i]) * TREE.swayLimit;
      speed[i] = 0;
    }
  };
  for (let n = 0; n < steps; n++) {
    for (let i = 0; i < x.length; i++) {
      step(x, speedX, i);
      step(y, speedY, i);
    }
  }
}
