import { describe, expect, test, vi } from "vitest";
import { createFire, stepFire, type Fire } from "./fire";
import { placeFireplace } from "./fireplace";

// Fixed values, so tuning motion.ts never breaks these tests.
vi.mock("./motion", () => ({ FIREPLACE: { size: 1 } }));

/** Seeded, so a flicker never fails a test by chance. */
const seeded = () => {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};
const burn = (fire: Fire, seconds: number, isOn: boolean, random = seeded()) => {
  let sparks = 0;
  for (let i = 0; i < seconds * 60; i++) {
    stepFire(fire, 1 / 60, isOn, random);
    sparks = Math.max(sparks, fire.sparks.length);
  }
  return sparks;
};
const heatOf = (fire: Fire, row: number) => {
  let sum = 0;
  for (let col = 0; col < fire.cols; col++) sum += fire.heat[row * fire.cols + col];
  return sum;
};

describe("fire", () => {
  test("is already in flames when it starts lit", () => {
    const fire = createFire(36, 18, true, seeded());
    expect(heatOf(fire, 8)).toBeGreaterThan(1);
  });

  test("burns just as high on a slow screen", () => {
    const [fast, slow] = [createFire(36, 18, false), createFire(36, 18, false)];
    const random = seeded();
    for (let i = 0; i < 180; i++) stepFire(fast, 1 / 60, true, random);
    for (let i = 0; i < 30; i++) stepFire(slow, 0.1, true, random);
    expect(heatOf(slow, 12)).toBeGreaterThan(heatOf(fast, 12) * 0.6);
  });

  test("starts cold when it is off and stays that way", () => {
    const fire = createFire(36, 18, false);
    expect(burn(fire, 2, false)).toBe(0);
    expect(fire.heat.every((heat) => heat === 0)).toBe(true);
  });

  test("burns from the bottom up, hottest in the middle", () => {
    const fire = createFire(36, 18, true);
    burn(fire, 3, true);
    expect(heatOf(fire, 16)).toBeGreaterThan(heatOf(fire, 8));
    expect(heatOf(fire, 8)).toBeGreaterThan(heatOf(fire, 1));
    const row = 14 * fire.cols;
    expect(fire.heat[row + 18]).toBeGreaterThan(fire.heat[row + 1]);
    for (const heat of fire.heat) {
      expect(heat).toBeGreaterThanOrEqual(0);
      expect(heat).toBeLessThanOrEqual(1);
    }
  });

  test("keeps moving", () => {
    const fire = createFire(36, 18, true);
    const random = seeded();
    burn(fire, 2, true, random);
    const before = Array.from(fire.heat);
    burn(fire, 0.2, true, random);
    const changed = before.filter((heat, i) => Math.abs(heat - fire.heat[i]) > 0.02).length;
    expect(changed).toBeGreaterThan(40);
  });

  test("crackles: throws sparks that rise and go out", () => {
    const fire = createFire(36, 18, true);
    expect(burn(fire, 6, true)).toBeGreaterThan(2);
    for (const spark of fire.sparks) expect(spark.life).toBeGreaterThan(0);
    expect(fire.sparks.length).toBeLessThan(80);
  });

  test("dies down when it is turned off", () => {
    const fire = createFire(36, 18, true);
    burn(fire, 3, true);
    burn(fire, 4, false);
    expect(fire.power).toBe(0);
    expect(Math.max(...fire.heat)).toBeLessThan(0.01);
    expect(fire.sparks).toEqual([]);
  });
});

describe("placeFireplace", () => {
  /** Rows on a wide screen: half of it, and the half taken by the tree. */
  const wide = { halfScreen: 66, halfTree: 27 };

  test("stands on the chosen side, clear of the tree", () => {
    const left = placeFireplace("left", wide)!;
    const right = placeFireplace("right", wide)!;
    expect(left.x).toBe(-right.x);
    expect(right.x - right.halfWidth).toBeGreaterThan(wide.halfTree);
    expect(right.x + right.halfWidth).toBeLessThan(wide.halfScreen);
  });

  test("shrinks to fit a narrower screen", () => {
    const tight = placeFireplace("right", { halfScreen: 47, halfTree: 27 })!;
    expect(tight.scale).toBeLessThan(1);
    expect(tight.x + tight.halfWidth).toBeLessThanOrEqual(47);
  });

  test("stays out when there is no room, or when it is turned off", () => {
    expect(placeFireplace("right", { halfScreen: 21, halfTree: 18 })).toBeUndefined();
    expect(placeFireplace("none", wide)).toBeUndefined();
  });
});
