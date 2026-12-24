import { describe, expect, test, vi } from "vitest";
import {
  BARK,
  brightness,
  brushSway,
  buildTree,
  createSway,
  EMPTY,
  LEAF,
  pointerGlow,
  rustle,
  stepSway,
  type Tree,
} from "./tree";

// Fixed values, so tuning motion.ts never breaks these tests.
vi.mock("./motion", () => ({
  TREE: { brushStrength: 5, brushReach: 65, swayLimit: 36, stiffness: 110, damping: 4.5 },
}));

const CELL_RATIO = 1.875;
const tree = buildTree(80, CELL_RATIO);
const center = (tree.cols - 1) / 2;

function rowCells({ cols, kind }: Tree, row: number, wanted?: number) {
  return Array.from({ length: cols }, (_, col) => col).filter((col) => {
    const cell = kind[row * cols + col];
    return wanted === undefined ? cell !== EMPTY : cell === wanted;
  });
}

describe("trunk", () => {
  test("stands centered at the bottom of the tree", () => {
    const cells = rowCells(tree, tree.rows - 1, BARK);
    expect(cells.length).toBeGreaterThan(5);
    expect((cells[0] + cells[cells.length - 1]) / 2).toBeCloseTo(center, 0);
  });

  test("is round: its sides face away from each other", () => {
    const row = tree.rows - 2;
    const cells = rowCells(tree, row, BARK);
    const normalAt = (col: number) => tree.nx[row * tree.cols + col];
    expect(normalAt(cells[0])).toBeLessThan(-0.5);
    expect(normalAt(cells[cells.length - 1])).toBeGreaterThan(0.5);
  });

  test("has bark texture instead of one repeated character", () => {
    const glyphs = new Set(tree.glyph.filter((_, i) => tree.kind[i] === BARK));
    expect(glyphs.size).toBeGreaterThan(3);
  });
});

describe("foliage", () => {
  const width = (row: number) => {
    const cells = rowCells(tree, row, LEAF);
    return cells.length ? cells[cells.length - 1] - cells[0] + 1 : 0;
  };
  const widest = (from: number, to: number) =>
    Math.max(...Array.from({ length: to - from }, (_, i) => width(from + i)));

  test("opens from a narrow top to a wide skirt", () => {
    expect(width(1)).toBeLessThan(6);
    expect(widest(0, 20)).toBeLessThan(widest(20, 40));
    expect(widest(20, 40)).toBeLessThan(widest(40, 60));
    expect(widest(40, 60)).toBeLessThan(widest(60, 80));
  });

  test("leaves the foot of the trunk bare", () => {
    expect(rowCells(tree, tree.rows - 1, LEAF)).toEqual([]);
    expect(width(Math.floor(tree.rows * 0.8))).toBeGreaterThan(tree.cols * 0.5);
  });

  test("is balanced around the trunk", () => {
    const leaves = Array.from(tree.kind.keys()).filter((i) => tree.kind[i] === LEAF);
    const mean = leaves.reduce((sum, i) => sum + (i % tree.cols), 0) / leaves.length;
    expect(Math.abs(mean - center)).toBeLessThan(2);
  });

  test("has layered boughs: the outline steps in and out instead of growing evenly", () => {
    let stepsIn = 0;
    for (let row = 10; row < 65; row++) if (width(row + 1) < width(row) - 2) stepsIn++;
    expect(stepsIn).toBeGreaterThan(5);
  });

  test("has relief: deep spots and lit tips side by side", () => {
    const shades = Array.from(tree.shade).filter((_, i) => tree.kind[i] === LEAF);
    expect(shades.filter((shade) => shade < 0.35).length / shades.length).toBeGreaterThan(0.1);
    expect(shades.filter((shade) => shade > 0.75).length / shades.length).toBeGreaterThan(0.1);
  });

  test("has needle texture leaning both ways", () => {
    const glyphs = tree.glyph.filter((_, i) => tree.kind[i] === LEAF);
    expect(glyphs.filter((g) => g === "/").length).toBeGreaterThan(50);
    expect(glyphs.filter((g) => g === "\\").length).toBeGreaterThan(50);
    expect(new Set(glyphs).size).toBeGreaterThan(5);
  });
});

describe("buildTree", () => {
  test("draws only printable ASCII", () => {
    tree.glyph.forEach((glyph, i) => {
      if (tree.kind[i] !== EMPTY) expect(glyph).toMatch(/^[!-~]$/);
    });
  });

  test("grows the same tree every time", () => {
    expect(buildTree(80, CELL_RATIO).glyph).toEqual(tree.glyph);
  });
});

describe("brightness", () => {
  test("lights the side that faces up and left", () => {
    expect(brightness(-0.7, -0.5, 0.5, 1)).toBeGreaterThan(brightness(0.7, 0.5, 0.5, 1) + 0.3);
  });

  test("keeps deep spots darker than tips", () => {
    expect(brightness(0, 0, 1, 0.2)).toBeLessThan(brightness(0, 0, 1, 1));
  });
});

describe("pointerGlow", () => {
  test("lights surfaces that face the pointer more than those that face away", () => {
    // The pointer is 60 px to the right of the spot.
    expect(pointerGlow(60, 0, 0.8, 0, 0.6)).toBeGreaterThan(pointerGlow(60, 0, -0.8, 0, 0.6) + 0.3);
  });

  test("fades with distance", () => {
    expect(pointerGlow(20, 0, 0, 0, 1)).toBeGreaterThan(pointerGlow(120, 0, 0, 0, 1));
    expect(pointerGlow(900, 0, 0, 0, 1)).toBeLessThan(0.02);
  });
});

describe("sway", () => {
  const cell = { width: 5, height: 10 };
  // A spot on the outer right boughs, in pixels from the corner of the tree.
  const row = Math.floor(tree.rows * 0.7);
  const col = rowCells(tree, row, LEAF).at(-6)!;
  const spot = { x: col * cell.width, y: row * cell.height };
  const at = row * tree.cols + col;
  const brushed = (move = { x: 40, y: 0 }) => {
    const sway = createSway(tree);
    brushSway(sway, tree, cell, spot, move);
    return sway;
  };

  test("boughs follow the stroke of the pointer", () => {
    const right = brushed();
    stepSway(right, 0.05);
    expect(right.x[at]).toBeGreaterThan(1);
    const left = brushed({ x: -40, y: 0 });
    stepSway(left, 0.05);
    expect(left.x[at]).toBeLessThan(-1);
  });

  test("only boughs near the pointer move", () => {
    const sway = brushed();
    stepSway(sway, 0.05);
    expect(Math.abs(sway.x[5 * tree.cols + Math.round(center)])).toBeLessThan(0.05);
  });

  test("the foot of the trunk never moves", () => {
    const sway = createSway(tree);
    const foot = { x: center * cell.width, y: (tree.rows - 1) * cell.height };
    brushSway(sway, tree, cell, foot, { x: 200, y: 0 });
    stepSway(sway, 0.05);
    expect(sway.x[(tree.rows - 1) * tree.cols + Math.round(center)]).toBe(0);
  });

  test("boughs swing past the middle and settle", () => {
    const sway = brushed();
    let lowest = 0;
    for (let i = 0; i < 60; i++) {
      stepSway(sway, 1 / 60);
      lowest = Math.min(lowest, sway.x[at]);
    }
    expect(lowest).toBeLessThan(-0.5);
    for (let i = 0; i < 240; i++) stepSway(sway, 1 / 60);
    expect(Math.abs(sway.x[at])).toBeLessThan(0.1);
  });

  test("a frantic pointer cannot tear the tree apart", () => {
    const sway = createSway(tree);
    let furthest = 0;
    for (let i = 0; i < 100; i++) {
      brushSway(sway, tree, cell, spot, { x: 900, y: 900 });
      stepSway(sway, 0.1);
      furthest = Math.max(furthest, Math.abs(sway.x[at]), Math.abs(sway.y[at]));
    }
    expect(furthest).toBeLessThanOrEqual(36);
  });
});

describe("rustle", () => {
  const over = (x: number, y: number) =>
    Array.from({ length: 600 }, (_, i) => rustle(i / 30, x, y));

  test("swings to both sides without going past 1", () => {
    const swing = over(0.2, 0.5);
    expect(Math.max(...swing)).toBeGreaterThan(0.6);
    expect(Math.min(...swing)).toBeLessThan(-0.6);
    expect(Math.max(...swing.map(Math.abs))).toBeLessThanOrEqual(1);
  });

  test("flows smoothly from frame to frame", () => {
    const swing = over(0.2, 0.5);
    const jumps = swing.slice(1).map((value, i) => Math.abs(value - swing[i]));
    expect(Math.max(...jumps)).toBeLessThan(0.15);
  });

  test("moves neighbors together and distant boughs on their own", () => {
    const gap = (a: number[], b: number[]) =>
      a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;
    const bough = over(0.2, 0.5);
    expect(gap(bough, over(0.21, 0.505))).toBeLessThan(0.12);
    expect(gap(bough, over(-0.2, 0.7))).toBeGreaterThan(0.4);
  });
});

describe("depth", () => {
  const leaves = Array.from(tree.kind.keys()).filter((i) => tree.kind[i] === LEAF);
  const mean = (cells: number[]) =>
    cells.reduce((sum, i) => sum + tree.shade[i], 0) / cells.length;

  test("the front of the tree is closer than its sides", () => {
    const row = Math.floor(tree.rows * 0.7);
    const cells = rowCells(tree, row, LEAF);
    const front = tree.depth[row * tree.cols + Math.round(center)];
    expect(front).toBeGreaterThan(tree.depth[row * tree.cols + cells[1]] + 0.1);
  });

  test("each tier drops a shadow on the one below", () => {
    const covered = leaves.filter((i) => {
      const above = i - tree.cols;
      return above >= 0 && tree.kind[above] === LEAF && tree.depth[above] - tree.depth[i] > 0.08;
    });
    expect(covered.length).toBeGreaterThan(50);
    expect(mean(covered)).toBeLessThan(mean(leaves) * 0.7);
  });
});
