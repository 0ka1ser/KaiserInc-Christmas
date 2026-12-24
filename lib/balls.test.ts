import { describe, expect, test, vi } from "vitest";
import { ballCenter, hangBalls, stepBall, touchBall, type Ball } from "./balls";
import { hangLights } from "./lights";
import { buildTree, EMPTY, LEAF } from "./tree";

// Fixed values, so tuning motion.ts never breaks these tests.
vi.mock("./motion", () => ({
  TREE: {},
  LIGHTS: { turns: 7, spacing: 11 },
  BALLS: { count: 24, gravity: 900, damping: 1.2, wind: 60, kick: 0.35, touch: 14 },
}));

const CELL_RATIO = 1.875;
const LENGTH = 24;
const RADIUS = 12;
const tree = buildTree(68, CELL_RATIO);
const bulbs = hangLights(tree, CELL_RATIO);
const balls = hangBalls(tree, bulbs, CELL_RATIO);
const spot = (cell: number, drop: number) => ({
  x: (cell % tree.cols) / CELL_RATIO,
  y: Math.floor(cell / tree.cols) + drop,
});
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

const still = (overrides: Partial<Ball> = {}): Ball => ({
  cell: 0,
  facing: 1,
  color: 0,
  angle: 0,
  speed: 0,
  anchor: { x: 100, y: 100 },
  anchorSpeed: 0,
  ...overrides,
});
const hold = { anchor: { x: 100, y: 100 }, wind: 0 };
const run = (ball: Ball, frames: number, wind = 0) => {
  const angles: number[] = [];
  for (let i = 0; i < frames; i++) {
    stepBall(ball, LENGTH, 1 / 60, { ...hold, wind });
    angles.push(ball.angle);
  }
  return angles;
};

describe("hangBalls", () => {
  test("hangs the balls on foliage, with leaves behind them", () => {
    expect(balls.length).toBeGreaterThan(15);
    for (const { cell } of balls) {
      expect(tree.kind[cell]).toBe(LEAF);
      expect(tree.kind[cell + 3 * tree.cols]).not.toBe(EMPTY);
    }
  });

  test("keeps balls clear of each other and of the lights", () => {
    balls.forEach((ball, i) => {
      for (const other of balls.slice(i + 1)) {
        expect(distance(spot(ball.cell, 3), spot(other.cell, 3))).toBeGreaterThanOrEqual(5);
      }
      for (const bulb of bulbs) {
        expect(distance(spot(ball.cell, 3), spot(bulb.cell, 1.5))).toBeGreaterThanOrEqual(2.2);
      }
    });
  });

  test("knows which balls face the viewer", () => {
    const middle = (tree.cols - 1) / 2;
    for (const { cell, facing } of balls) {
      expect(facing).toBeGreaterThanOrEqual(0);
      expect(facing).toBeLessThanOrEqual(1);
      if (Math.abs((cell % tree.cols) - middle) < 4) expect(facing).toBeGreaterThan(0.8);
    }
  });

  test("uses the three colors evenly", () => {
    const counts = [0, 1, 2].map((color) => balls.filter((b) => b.color === color).length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  test("hangs them in the same places every time", () => {
    const again = hangBalls(tree, bulbs, CELL_RATIO).map(({ cell }) => cell);
    expect(again).toEqual(balls.map(({ cell }) => cell));
  });
});

describe("stepBall", () => {
  test("rests straight down when nothing pushes it", () => {
    expect(run(still(), 60).every((angle) => Math.abs(angle) < 1e-9)).toBe(true);
  });

  test("swings past the middle and settles", () => {
    const angles = run(still({ angle: 0.8 }), 600);
    expect(Math.min(...angles)).toBeLessThan(-0.4);
    expect(Math.abs(angles[599])).toBeLessThan(0.02);
  });

  test("leans with the wind", () => {
    expect(run(still(), 300, 1).at(-1)).toBeGreaterThan(0.03);
    expect(run(still(), 300, -1).at(-1)).toBeLessThan(-0.03);
  });

  test("lags behind when its bough moves", () => {
    const ball = still();
    for (let i = 1; i <= 6; i++) {
      stepBall(ball, LENGTH, 1 / 60, { anchor: { x: 100 + i * i * 0.4, y: 100 }, wind: 0 });
    }
    expect(ball.angle).toBeLessThan(-0.02);
  });

  test("a heavy ornament barely follows a shaken bough", () => {
    const shake = (give: number) => {
      const ball = still();
      let furthest = 0;
      for (let i = 1; i <= 60; i++) {
        const anchor = { x: 100 + 30 * Math.sin(i / 4), y: 100 };
        stepBall(ball, LENGTH, 1 / 60, { anchor, wind: 0, give });
        furthest = Math.max(furthest, Math.abs(ball.angle));
      }
      return furthest;
    };
    expect(shake(0.1)).toBeLessThan(shake(1) * 0.4);
  });

  test("never flips over, however hard it is hit", () => {
    const angles = run(still({ speed: 500 }), 300);
    expect(Math.max(...angles.map(Math.abs))).toBeLessThanOrEqual(1.4);
  });
});

describe("touchBall", () => {
  const center = ballCenter(still(), LENGTH);

  test("a pointer sweeping across knocks the ball the same way", () => {
    const right = still();
    touchBall(right, LENGTH, RADIUS, center, { x: 20, y: 0 }, 1 / 60);
    expect(right.speed).toBeGreaterThan(1);
    const left = still();
    touchBall(left, LENGTH, RADIUS, center, { x: -20, y: 0 }, 1 / 60);
    expect(left.speed).toBeLessThan(-1);
  });

  test("a long touch does not pile up speed", () => {
    const once = still();
    const often = still();
    const stroke = { x: 6, y: 0 };
    touchBall(once, LENGTH, RADIUS, center, stroke, 1 / 60);
    for (let i = 0; i < 18; i++) touchBall(often, LENGTH, RADIUS, center, stroke, 1 / 60);
    expect(once.speed).toBeGreaterThan(1);
    expect(often.speed).toBeCloseTo(once.speed);
  });

  test("a fast pointer cannot jump over the ball", () => {
    const ball = still();
    touchBall(ball, LENGTH, RADIUS, { x: center.x + 150, y: center.y }, { x: 300, y: 0 }, 1 / 60);
    expect(ball.speed).toBeGreaterThan(1);
  });

  test("a pointer resting against the ball holds it aside", () => {
    const ball = still();
    const pointer = { x: center.x - 10, y: center.y };
    for (let i = 0; i < 120; i++) {
      stepBall(ball, LENGTH, 1 / 60, hold);
      touchBall(ball, LENGTH, RADIUS, pointer, { x: 0, y: 0 }, 1 / 60);
    }
    expect(ball.angle).toBeGreaterThan(0.2);
  });

  test("a distant pointer does nothing", () => {
    const ball = still();
    touchBall(ball, LENGTH, RADIUS, { x: center.x + 80, y: center.y }, { x: 20, y: 0 }, 1 / 60);
    expect(ball).toEqual(still());
  });
});
