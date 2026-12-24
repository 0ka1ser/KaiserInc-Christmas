import { BREEZE, SNOW } from "./settings";

export type Grid = { cols: number; rows: number };
export type Point = { x: number; y: number };
export type Flake = Point & { layer: number };

/** Share of grid cells that hold a flake. */
export const DENSITY = 0.03;

/**
 * Far to near. `fall` and `drift` are cells per second; `drift` applies at full breeze.
 * `push` is how much the layer gives way to the pointer, from 0 to 1.
 */
export const LAYERS = [
  { char: ".", color: "--fg-5", fall: 2, drift: 0.5, share: 0.6, push: 0.2 },
  { char: "+", color: "--fg-3", fall: 4, drift: 1.5, share: 0.3, push: 0.6 },
  { char: "*", color: "--fg-1", fall: 7, drift: 3, share: 0.1, push: 1 },
];

export function createFlakes({ cols, rows }: Grid): Flake[] {
  const total = cols * rows * DENSITY;
  return LAYERS.flatMap(({ share }, layer) =>
    Array.from({ length: Math.round(total * share) }, () => ({
      x: Math.random() * cols,
      y: Math.random() * rows,
      layer,
    })),
  );
}

/** Wind from -1 (left) to 1 (right). Two slow waves keep it from looking periodic. */
export function breeze(seconds: number): number {
  const time = seconds * BREEZE.speed;
  return 0.7 * Math.sin(time / 5) + 0.3 * Math.sin(time / 2.3);
}

/** Moves flakes in place. */
export function stepFlakes(
  flakes: Flake[],
  { cols, rows }: Grid,
  seconds: number,
  wind: number,
  random = Math.random,
): void {
  for (const flake of flakes) {
    const { fall, drift } = LAYERS[flake.layer];
    flake.y += fall * SNOW.fall * seconds;
    flake.x = (flake.x + drift * SNOW.drift * wind * seconds + cols) % cols;
    if (flake.y >= rows) {
      flake.y %= rows;
      flake.x = random() * cols;
    }
  }
}

export function toCell({ x, y }: Point) {
  return { col: Math.floor(x), row: Math.floor(y) };
}

/** Where to draw a point, in pixels, once the pointer pushes it away. */
export function repel(point: Point, pointer: Point, force: number): Point {
  const dx = point.x - pointer.x;
  const dy = point.y - pointer.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= SNOW.pointerRadius) return point;

  const shift = force * SNOW.pointerHole * (1 - distance / SNOW.pointerRadius);
  if (distance === 0) return { x: point.x, y: point.y - shift };
  return { x: point.x + (dx / distance) * shift, y: point.y + (dy / distance) * shift };
}

/** Eases the force in while the pointer is present and out once it leaves. */
export function fadeForce(force: number, present: boolean, seconds: number): number {
  const change = seconds / SNOW.pointerFade;
  return Math.min(1, Math.max(0, force + (present ? change : -change)));
}

/** Fading cells a flake leaves behind, closest first. Faster layers leave longer trails. */
export function trailOf({ x, y, layer }: Flake, wind: number): (Point & { fade: number })[] {
  const { fall, drift } = LAYERS[layer];
  const length = Math.round((SNOW.trail * fall) / LAYERS[LAYERS.length - 1].fall);
  const lean = (drift * SNOW.drift * wind) / (fall * SNOW.fall || 1);
  return Array.from({ length }, (_, i) => ({
    x: x - lean * (i + 1),
    y: y - (i + 1),
    fade: 1 - (i + 1) / (length + 1),
  }));
}
