import { describe, expect, test, vi } from "vitest";
import {
  breeze,
  createFlakes,
  DENSITY,
  fadeForce,
  LAYERS,
  repel,
  stepFlakes,
  toCell,
  trailOf,
  type Flake,
} from "./snow";

// Fixed values, so tuning motion.ts never breaks these tests.
vi.mock("./motion", () => ({
  BREEZE: { speed: 1 },
  SNOW: { fall: 1, drift: 1, trail: 6, pointerRadius: 90, pointerHole: 60, pointerFade: 0.4 },
}));

const grid = { cols: 200, rows: 60 };
const flake = (overrides: Partial<Flake> = {}): Flake => ({ x: 10, y: 10, layer: 0, ...overrides });

describe("createFlakes", () => {
  test("fills 3% of the cells", () => {
    expect(DENSITY).toBe(0.03);
    expect(createFlakes(grid)).toHaveLength(360);
  });

  test("splits flakes 60/30/10 from far to near", () => {
    const flakes = createFlakes(grid);
    const counts = LAYERS.map((_, layer) => flakes.filter((f) => f.layer === layer).length);
    expect(counts).toEqual([216, 108, 36]);
  });

  test("scatters flakes over the whole grid from the first frame", () => {
    const flakes = createFlakes(grid);
    for (const f of flakes) {
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x).toBeLessThan(grid.cols);
      expect(f.y).toBeGreaterThanOrEqual(0);
      expect(f.y).toBeLessThan(grid.rows);
    }
    const quadrants = new Set(
      flakes.map((f) => `${f.x < grid.cols / 2}-${f.y < grid.rows / 2}`),
    );
    expect(quadrants.size).toBe(4);
  });
});

describe("stepFlakes", () => {
  test.each([
    [0, 2],
    [1, 4],
    [2, 7],
  ])("layer %i falls %i cells per second", (layer, speed) => {
    const flakes = [flake({ layer })];
    stepFlakes(flakes, grid, 1, 0);
    expect(flakes[0].y).toBeCloseTo(10 + speed);
  });

  test("covers the same distance at 60 Hz and 120 Hz", () => {
    const at60 = [flake({ layer: 2 })];
    const at120 = [flake({ layer: 2 })];
    for (let i = 0; i < 60; i++) stepFlakes(at60, grid, 1 / 60, 1);
    for (let i = 0; i < 120; i++) stepFlakes(at120, grid, 1 / 120, 1);
    expect(at60[0].y).toBeCloseTo(at120[0].y);
    expect(at60[0].x).toBeCloseTo(at120[0].x);
  });

  test("wind pushes near flakes further than far ones", () => {
    const flakes = LAYERS.map((_, layer) => flake({ layer }));
    stepFlakes(flakes, grid, 1, 1);
    expect(flakes[0].x).toBeGreaterThan(10);
    expect(flakes[1].x).toBeGreaterThan(flakes[0].x);
    expect(flakes[2].x).toBeGreaterThan(flakes[1].x);
  });

  test("returns a flake to the top in a random column after it leaves the bottom", () => {
    const flakes = [flake({ y: 59.9, layer: 0 })];
    stepFlakes(flakes, grid, 0.1, 0, () => 0.5);
    expect(flakes[0].y).toBeCloseTo(0.1);
    expect(flakes[0].x).toBe(100);
  });

  test.each([
    ["right", 199.9, 1],
    ["left", 0.1, -1],
  ])("wraps a flake that leaves on the %s", (_side, x, wind) => {
    const flakes = [flake({ x, layer: 2 })];
    stepFlakes(flakes, grid, 1, wind);
    expect(flakes[0].x).toBeGreaterThanOrEqual(0);
    expect(flakes[0].x).toBeLessThan(grid.cols);
    expect(Math.abs(flakes[0].x - x)).toBeGreaterThan(grid.cols / 2);
  });
});

describe("breeze", () => {
  const samples = Array.from({ length: 600 }, (_, i) => breeze(i / 10));

  test("blows to both sides over a minute", () => {
    expect(Math.max(...samples)).toBeGreaterThan(0.5);
    expect(Math.min(...samples)).toBeLessThan(-0.5);
  });

  test("changes gently, without gusts", () => {
    const jumps = samples.slice(1).map((wind, i) => Math.abs(wind - samples[i]));
    expect(Math.max(...jumps)).toBeLessThan(0.1);
  });
});

describe("toCell", () => {
  test("snaps a position to a whole cell", () => {
    expect(toCell(flake({ x: 10.9, y: 3.2 }))).toEqual({ col: 10, row: 3 });
  });
});

describe("repel", () => {
  const cursor = { x: 500, y: 300 };
  const distance = (p: { x: number; y: number }) => Math.hypot(p.x - cursor.x, p.y - cursor.y);

  test("pushes a flake straight away from the cursor", () => {
    const pushed = repel({ x: 530, y: 300 }, cursor, 1);
    expect(pushed.x).toBeCloseTo(570);
    expect(pushed.y).toBeCloseTo(300);
  });

  test("keeps the 60 px around the cursor empty at full force", () => {
    for (let d = 1; d < 90; d++) {
      expect(distance(repel({ x: 500, y: 300 + d }, cursor, 1))).toBeGreaterThanOrEqual(60);
    }
  });

  test("pushes a flake that sits exactly on the cursor", () => {
    expect(distance(repel(cursor, cursor, 1))).toBeCloseTo(60);
  });

  test("has no jump at the 90 px edge", () => {
    expect(distance(repel({ x: 589.9, y: 300 }, cursor, 1))).toBeCloseTo(89.9, 0);
  });

  test("leaves flakes outside the radius alone", () => {
    expect(repel({ x: 591, y: 300 }, cursor, 1)).toEqual({ x: 591, y: 300 });
  });

  test("scales with the force", () => {
    expect(distance(repel({ x: 530, y: 300 }, cursor, 0.2))).toBeCloseTo(38);
    expect(repel({ x: 530, y: 300 }, cursor, 0)).toEqual({ x: 530, y: 300 });
  });

  test("does not change the original position", () => {
    const point = { x: 530, y: 300 };
    repel(point, cursor, 1);
    expect(point).toEqual({ x: 530, y: 300 });
  });

  test("near layers give way more than far ones", () => {
    expect(LAYERS.map((layer) => layer.push)).toEqual([0.2, 0.6, 1]);
  });
});

describe("fadeForce", () => {
  test("closes the gap in 0.4 s", () => {
    expect(fadeForce(1, false, 0.2)).toBeCloseTo(0.5);
    expect(fadeForce(1, false, 0.4)).toBeCloseTo(0);
  });

  test("opens the gap while the pointer is present", () => {
    expect(fadeForce(0, true, 0.2)).toBeCloseTo(0.5);
  });

  test("stays between 0 and 1", () => {
    expect(fadeForce(1, true, 5)).toBe(1);
    expect(fadeForce(0, false, 5)).toBe(0);
  });
});

describe("trailOf", () => {
  test("follows the flake upward, one cell at a time", () => {
    const trail = trailOf(flake({ layer: 2 }), 0);
    expect(trail).toHaveLength(6);
    trail.forEach(({ x, y }, i) => {
      expect(x).toBeCloseTo(10);
      expect(y).toBe(10 - (i + 1));
    });
  });

  test("fades out toward the end", () => {
    const fades = trailOf(flake({ layer: 2 }), 0).map(({ fade }) => fade);
    expect(fades).toEqual([...fades].sort((a, b) => b - a));
    expect(fades[0]).toBeLessThan(1);
    expect(fades[fades.length - 1]).toBeGreaterThan(0);
  });

  test("leans against the wind", () => {
    expect(trailOf(flake({ layer: 2 }), 1)[3].x).toBeLessThan(10);
    expect(trailOf(flake({ layer: 2 }), -1)[3].x).toBeGreaterThan(10);
  });

  test("is longer for near, faster flakes", () => {
    const lengths = LAYERS.map((_, layer) => trailOf(flake({ layer }), 0).length);
    expect(lengths[0]).toBeLessThan(lengths[1]);
    expect(lengths[1]).toBeLessThan(lengths[2]);
  });
});
