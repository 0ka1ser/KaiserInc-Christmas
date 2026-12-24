import { describe, expect, test, vi } from "vitest";
import { ballGrid } from "./ball-sprites";
import { hangBalls } from "./balls";
import { hangLights } from "./lights";
import { hangRibbon } from "./ribbon";
import { buildTree, LEAF, RIBBON, WIRE } from "./tree";
import { planWreath } from "./wreath";

// Fixed values, so tuning motion.ts never breaks these tests.
vi.mock("./motion", () => ({
  TREE: {},
  LIGHTS: { turns: 7, spacing: 11 },
  BALLS: { count: 24 },
  RIBBON_WRAP: { turns: 4, width: 2.4 },
  WREATH: { size: 1 },
}));

const CELL_RATIO = 1.875;
const bare = buildTree(68, CELL_RATIO);
const tree = buildTree(68, CELL_RATIO);
hangRibbon(tree, CELL_RATIO);
const middle = (tree.cols - 1) / 2;
/** Rows of the ribbon in one column, grouped by turn. */
const bands = (col: number, of = tree, kind = RIBBON) => {
  const found: number[][] = [];
  for (let row = 0; row < of.rows; row++) {
    if (of.kind[row * of.cols + col] !== kind) continue;
    const last = found.at(-1);
    if (last && row - last[last.length - 1] <= 1) last.push(row);
    else found.push([row]);
  }
  return found;
};

describe("ballGrid", () => {
  test.each([5, 7, 8, 9, 13])("is as wide as it is tall with %i px characters", (charHeight) => {
    const { charWidth, cols, rows } = ballGrid(charHeight);
    expect(cols * charWidth).toBeCloseTo(rows * charHeight);
  });
});

describe("hangRibbon", () => {
  test("crosses the front once per turn", () => {
    expect(bands(middle).length).toBeGreaterThanOrEqual(3);
    expect(bands(middle).length).toBeLessThanOrEqual(4);
  });

  test("is a wide band, not a thread", () => {
    for (const band of bands(middle)) expect(band.length).toBeGreaterThanOrEqual(2);
  });

  test("goes around the other way from the lights", () => {
    const lit = buildTree(68, CELL_RATIO);
    hangLights(lit, CELL_RATIO);
    // Rows each turn drops from left to right near the front, added up.
    const drop = (of: typeof tree, kind: number) => {
      const right = bands(middle + 9, of, kind).map(([row]) => row);
      return bands(middle - 9, of, kind).reduce((sum, [row]) => {
        const same = right.reduce((a, b) => (Math.abs(b - row) < Math.abs(a - row) ? b : a));
        return sum + same - row;
      }, 0);
    };
    expect(Math.sign(drop(tree, RIBBON))).toBe(-Math.sign(drop(lit, WIRE)));
  });

  test("hides the wire behind it", () => {
    const lit = buildTree(68, CELL_RATIO);
    hangRibbon(lit, CELL_RATIO);
    hangLights(lit, CELL_RATIO);
    tree.kind.forEach((kind, i) => {
      if (kind === RIBBON) expect(lit.kind[i]).toBe(RIBBON);
    });
  });

  test("leaves the inside of the wreath free", () => {
    const wreath = planWreath(bare, CELL_RATIO)!;
    const wrapped = buildTree(68, CELL_RATIO);
    hangRibbon(wrapped, CELL_RATIO, wreath.hole);
    wrapped.kind.forEach((kind, i) => {
      if (kind !== RIBBON) return;
      const x = (i % wrapped.cols) / CELL_RATIO - wreath.hole.x;
      const y = Math.floor(i / wrapped.cols) - wreath.hole.y;
      expect(Math.hypot(x, y)).toBeGreaterThan(wreath.hole.radius);
    });
  });

  test("covers only foliage", () => {
    bare.kind.forEach((kind, i) => {
      if (kind !== LEAF) expect(tree.kind[i]).toBe(kind);
    });
  });
});

describe("planWreath", () => {
  const wreath = planWreath(tree, CELL_RATIO)!;
  const distance = (cell: number, drop: number) =>
    Math.hypot(
      (cell % tree.cols) / CELL_RATIO - wreath.zone.x,
      Math.floor(cell / tree.cols) + drop - wreath.zone.y,
    );

  test("hangs in the middle of the tree", () => {
    expect(wreath.zone.x).toBeCloseTo(middle / CELL_RATIO, 0);
    expect(wreath.zone.y / tree.rows).toBeGreaterThan(0.38);
    expect(wreath.zone.y / tree.rows).toBeLessThan(0.62);
  });

  test("keeps lights and balls out of its way", () => {
    const bulbs = hangLights(tree, CELL_RATIO, [wreath.zone]);
    const balls = hangBalls(tree, bulbs, CELL_RATIO, [wreath.zone]);
    expect(bulbs.length).toBeGreaterThan(25);
    expect(balls.length).toBeGreaterThan(8);
    for (const { cell } of bulbs) expect(distance(cell, 1)).toBeGreaterThan(wreath.zone.radius);
    for (const { cell } of balls) expect(distance(cell, 3)).toBeGreaterThan(wreath.zone.radius + 1);
  });
});
