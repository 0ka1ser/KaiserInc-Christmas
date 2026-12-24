import { describe, expect, test, vi } from "vitest";
import { bulbIntensity, hangLights, nearness } from "./lights";
import { buildTree, LEAF, WIRE } from "./tree";

// Fixed values, so tuning motion.ts never breaks these tests.
vi.mock("./motion", () => ({
  TREE: {},
  LIGHTS: {
    min: 0.3,
    max: 0.7,
    hover: 1,
    period: 4,
    pointerReach: 150,
    turns: 8,
    spacing: 7,
  },
}));

const CELL_RATIO = 1.875;
const bare = buildTree(68, CELL_RATIO);
const tree = buildTree(68, CELL_RATIO);
const bulbs = hangLights(tree, CELL_RATIO);
const spots = bulbs.map(({ cell }) => ({
  col: cell % tree.cols,
  row: Math.floor(cell / tree.cols),
}));

describe("hangLights", () => {
  test("hangs every bulb on the foliage", () => {
    expect(bulbs.length).toBeGreaterThan(40);
    for (const { cell } of bulbs) expect(bare.kind[cell]).toBe(LEAF);
  });

  test("knows which bulbs face the viewer", () => {
    const middle = (tree.cols - 1) / 2;
    const [side] = [...bulbs].sort(
      (a, b) => Math.abs((b.cell % tree.cols) - middle) - Math.abs((a.cell % tree.cols) - middle),
    );
    const [front] = [...bulbs].sort(
      (a, b) => Math.abs((a.cell % tree.cols) - middle) - Math.abs((b.cell % tree.cols) - middle),
    );
    expect(front.facing).toBeGreaterThan(0.8);
    expect(side.facing).toBeLessThan(0.6);
  });

  test("never puts two bulbs in the same spot", () => {
    expect(new Set(bulbs.map(({ cell }) => cell)).size).toBe(bulbs.length);
  });

  test("keeps bulbs apart, so their shapes never overlap", () => {
    spots.forEach((a, i) => {
      for (const b of spots.slice(i + 1)) {
        const apart = Math.abs(a.col - b.col) >= 5 || Math.abs(a.row - b.row) >= 5;
        expect(apart, `${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBe(true);
      }
    });
  });

  test("covers the tree from top to bottom and on both sides", () => {
    const rows = spots.map(({ row }) => row);
    expect(Math.min(...rows)).toBeLessThan(tree.rows * 0.2);
    expect(Math.max(...rows)).toBeGreaterThan(tree.rows * 0.75);
    const left = spots.filter(({ col }) => col < tree.cols / 2).length;
    expect(left / bulbs.length).toBeGreaterThan(0.35);
    expect(left / bulbs.length).toBeLessThan(0.65);
  });

  test("winds the wire around the tree: it crosses the front once per turn", () => {
    const middle = (tree.cols - 1) / 2;
    let crossings = 0;
    for (let row = 1; row < tree.rows; row++) {
      const isWire = (r: number) => tree.kind[r * tree.cols + middle] === WIRE;
      if (isWire(row) && !isWire(row - 1)) crossings++;
    }
    expect(crossings).toBeGreaterThanOrEqual(7);
    expect(crossings).toBeLessThanOrEqual(8);
  });

  test("leaves the trunk and the empty sky alone", () => {
    bare.kind.forEach((kind, i) => {
      if (kind !== LEAF) expect(tree.kind[i]).toBe(kind);
    });
  });
});

describe("bulbIntensity", () => {
  const samples = (near: number) =>
    Array.from({ length: 400 }, (_, i) => bulbIntensity(i / 100, 0.2, near));

  test("drifts between 0.3 and 0.7 when the pointer is away", () => {
    expect(Math.min(...samples(0))).toBeCloseTo(0.3, 2);
    expect(Math.max(...samples(0))).toBeCloseTo(0.7, 2);
  });

  test("glides instead of blinking", () => {
    const steps = samples(0).slice(1).map((value, i) => Math.abs(value - samples(0)[i]));
    expect(Math.max(...steps)).toBeLessThan(0.01);
  });

  test("reaches 1 with the pointer on the bulb", () => {
    for (const value of samples(1)) expect(value).toBeCloseTo(1);
  });

  test("grows as the pointer gets closer", () => {
    expect(bulbIntensity(1, 0.2, 0.5)).toBeGreaterThan(bulbIntensity(1, 0.2, 0));
    expect(bulbIntensity(1, 0.2, 0.5)).toBeLessThan(bulbIntensity(1, 0.2, 1));
  });
});

describe("nearness", () => {
  test("goes from 1 on the bulb to 0 at the edge of the reach", () => {
    expect(nearness(0)).toBe(1);
    expect(nearness(75)).toBeCloseTo(0.5);
    expect(nearness(150)).toBe(0);
    expect(nearness(900)).toBe(0);
  });
});
