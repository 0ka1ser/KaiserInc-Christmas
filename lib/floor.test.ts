import { describe, expect, test, vi } from "vitest";
import { floorSpot, HORIZON, isOnRug } from "./floor";
import { placeGifts } from "./gifts";

// Fixed values, so tuning motion.ts never breaks these tests.
vi.mock("./motion", () => ({
  BALLS: { gravity: 900 },
  GIFTS: { count: 6, size: 1, hop: 170 },
}));

const RUG = 1;
/** Positions of the gaps between planks along one row of the floor. */
const gaps = (y: number) => {
  const found: number[] = [];
  for (let x = -60; x <= 60; x += 0.02) {
    const isGap = floorSpot(x, y, 0)?.ink === "gap";
    if (isGap && (found.length === 0 || x - found[found.length - 1] > 0.5)) found.push(x);
  }
  return found;
};

describe("planks", () => {
  test("cover the floor and stop at the horizon", () => {
    for (let x = -60; x <= 60; x += 7) {
      expect(floorSpot(x, 5, 0)).toBeDefined();
      expect(floorSpot(x, -HORIZON - 0.1, 0)).toBeUndefined();
    }
  });

  test("fan out toward the viewer", () => {
    // The first gap to the right of the tree moves away from it as the floor comes closer.
    const first = (y: number) => gaps(y).find((x) => x > 0.5)!;
    expect(first(7)).toBeGreaterThan(first(-5) * 1.4);
  });

  test("fade away from the tree, which stays in focus", () => {
    const mean = (from: number, to: number) => {
      let sum = 0;
      let count = 0;
      for (let x = from; x < to; x += 0.3) {
        for (let y = 5; y < 8; y += 0.3) {
          sum += floorSpot(x, y, 0)!.light;
          count++;
        }
      }
      return sum / count;
    };
    expect(mean(45, 60)).toBeLessThan(mean(-8, 8) * 0.6);
  });
});

describe("rug", () => {
  test("is centered under the tree", () => {
    for (const x of [5, 12, 20, 24, 30]) {
      expect(isOnRug(x, 1, RUG)).toBe(isOnRug(-x, 1, RUG));
    }
    expect(isOnRug(0, 0, RUG)).toBe(true);
    expect(isOnRug(40, 0, RUG)).toBe(false);
  });

  test("holds every gift", () => {
    for (const { x, width, forward } of placeGifts()) {
      expect(isOnRug(x - width / 2, forward, RUG)).toBe(true);
      expect(isOnRug(x + width / 2 + 1.1, forward, RUG)).toBe(true);
    }
  });

  test("has a border in another color and a pattern inside", () => {
    const inks = new Set<string>();
    for (let x = -30; x <= 30; x += 0.1) inks.add(floorSpot(x, 1, RUG)!.ink);
    expect(inks).toContain("rug");
    expect(inks).toContain("trim");
  });

  test("comes off at size 0", () => {
    expect(isOnRug(0, 0, 0)).toBe(false);
    expect(["wood", "gap"]).toContain(floorSpot(0, 1, 0)!.ink);
  });
});
