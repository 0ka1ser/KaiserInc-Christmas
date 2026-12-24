import { LIGHTS } from "./settings";
import type { Point } from "./snow";
import { LEAF, RIBBON, WIRE, type Tree } from "./tree";

/** Round space that ornaments leave free, in rows. */
export type Zone = Point & {
  radius: number;
  /** The wire also stops here, because the inside of the ornament shows the leaves. */
  hidesWire?: boolean;
};

export type Bulb = {
  /** Index of the tree cell the bulb hangs on. */
  cell: number;
  /** Where the bulb is in its cycle, from 0 to 1, so they do not all brighten together. */
  phase: number;
  /** 1 on the front of the tree, 0 on its sides. */
  facing: number;
};

/** First and last row of the string, as a share of the tree height. */
const TOP = 0.09;
const BOTTOM = 0.78;
/** How far the wire hangs at the front, as a share of the tree height. */
const SAG = 0.07;
/** Rows the wire drops between two bulbs. */
const SWOOP = 1.6;
/** Room each bulb needs, in cells. */
const BULB_COLS = 5;
const BULB_ROWS = 5;
/** Rows between a bulb and the space reserved for something else. */
const BULB_MARGIN = 0.5;

/** Winds the wire around the tree, marking its cells, and returns the bulbs on the front side. */
export function hangLights(tree: Tree, cellRatio: number, reserved: Zone[] = []): Bulb[] {
  const { cols, rows, kind, glyph } = tree;
  const middle = (cols - 1) / 2;
  const widths = outline(tree);
  const widest = Math.max(...widths);

  const bulbs = new Map<number, Bulb>();
  const wire: { cell: number; slope: number; facing: number }[] = [];
  /** The wire runs over the leaves and behind the ribbon. */
  const isSurface = (cell: number) => kind[cell] === LEAF || kind[cell] === RIBBON;
  const isReserved = (cell: number, zones: Zone[]) =>
    zones.some(
      ({ x, y, radius }) =>
        Math.hypot((cell % cols) / cellRatio - x, Math.floor(cell / cols) + 1 - y) <=
        radius + BULB_MARGIN,
    );
  const wireless = reserved.filter(({ hidesWire }) => hidesWire);
  const hasRoom = (cell: number) =>
    !isReserved(cell, reserved) &&
    [...bulbs.keys()].every(
      (other) =>
        Math.abs((cell % cols) - (other % cols)) >= BULB_COLS ||
        Math.abs(Math.floor(cell / cols) - Math.floor(other / cols)) >= BULB_ROWS,
    );
  const samples = rows * 200;
  let previous: { x: number; y: number; z: number } | undefined;
  let sinceBulb = 0;

  for (let i = 0; i <= samples; i++) {
    const along = i / samples;
    const angle = along * LIGHTS.turns * Math.PI * 2;
    const level = (TOP + (BOTTOM - TOP) * along) * rows;
    const half = widths[Math.floor(level)] * 0.94;
    const x = Math.sin(angle) * half;
    const z = -Math.cos(angle) * half;
    const swoop = SWOOP * Math.sin(Math.min(1, sinceBulb / LIGHTS.spacing) * Math.PI);
    const y = level + (z / widest) * SAG * rows + swoop;

    if (previous) {
      const dy = (y - previous.y) * cellRatio;
      sinceBulb += Math.hypot(x - previous.x, dy, z - previous.z);
      if (z > 0) {
        // Boughs leave gaps at the edge, so slide in until there is foliage to hang on.
        const row = Math.floor(y);
        let col = Math.round(middle + x);
        while (!isSurface(row * cols + col) && col !== middle) col += Math.sign(middle - col);
        const cell = row * cols + col;
        if (kind[cell] === LEAF && !isReserved(cell, wireless)) {
          const facing = z / half;
          wire.push({ cell, slope: dy / (x - previous.x), facing });
          if (sinceBulb >= LIGHTS.spacing && hasRoom(cell)) {
            bulbs.set(cell, { cell, phase: (bulbs.size * 0.618) % 1, facing });
            sinceBulb = 0;
          }
        }
      }
    }
    previous = { x, y, z };
  }

  // Marked at the end, so the wire does not get in its own way while it looks for foliage.
  for (const { cell, slope, facing } of wire) {
    kind[cell] = WIRE;
    tree.shade[cell] = 0.45 + 0.55 * facing;
    glyph[cell] = Math.abs(slope) < 0.5 ? "-" : slope > 0 ? "\\" : "/";
  }
  return [...bulbs.values()];
}

/** Half width of the foliage at each row, smoothed over the steps between boughs. */
export function outline({ cols, rows, kind }: Tree): number[] {
  const middle = (cols - 1) / 2;
  const half = Array.from({ length: rows }, (_, row) => {
    let reach = 0;
    for (let col = 0; col < cols; col++) {
      const at = kind[row * cols + col];
      if (at === LEAF || at === RIBBON) reach = Math.max(reach, Math.abs(col - middle));
    }
    return reach;
  });
  return half.map((_, row) => {
    const near = half.slice(Math.max(0, row - 3), row + 4);
    return near.reduce((sum, reach) => sum + reach, 0) / near.length;
  });
}

/** Light of a bulb from 0 to 1. `near` is 1 with the pointer on it and 0 out of reach. */
export function bulbIntensity(seconds: number, phase: number, near: number): number {
  const wave = 0.5 + 0.5 * Math.sin((seconds / LIGHTS.period + phase) * Math.PI * 2);
  const idle = LIGHTS.min + (LIGHTS.max - LIGHTS.min) * wave;
  return idle + (LIGHTS.hover - idle) * near;
}

/** How close the pointer is, from 1 on the bulb to 0 at the edge of its reach. */
export function nearness(distance: number): number {
  const close = Math.max(0, 1 - distance / LIGHTS.pointerReach);
  return close * close * (3 - 2 * close);
}
