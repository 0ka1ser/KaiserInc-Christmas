import { describe, expect, test } from "vitest";
import { starLight, starSpot } from "./star";

/** Whether the star reaches a point given by its angle from the top, clockwise, and its distance. */
const at = (degrees: number, distance: number) => {
  const angle = (degrees * Math.PI) / 180;
  return starSpot(Math.sin(angle) * distance, -Math.cos(angle) * distance);
};

describe("starSpot", () => {
  test("has five points, one straight up", () => {
    for (let point = 0; point < 5; point++) {
      expect(at(point * 72, 0.9)).toBeDefined();
      expect(at(point * 72 + 36, 0.9)).toBeUndefined();
    }
    expect(at(0, 1.05)).toBeUndefined();
  });

  test("is cut in facets: the two halves of a point catch different light", () => {
    for (let point = 0; point < 5; point++) {
      const [left, right] = [at(point * 72 - 8, 0.6)!, at(point * 72 + 8, 0.6)!];
      expect(Math.abs(left.light - right.light)).toBeGreaterThan(0.08);
    }
  });
});

describe("starLight", () => {
  const samples = (near: number) => Array.from({ length: 600 }, (_, i) => starLight(i / 60, near));

  test("pulses softly and never goes out", () => {
    const idle = samples(0);
    expect(Math.min(...idle)).toBeGreaterThan(0.25);
    expect(Math.max(...idle)).toBeLessThan(0.85);
    expect(Math.max(...idle) - Math.min(...idle)).toBeGreaterThan(0.2);
  });

  test("shines fully with the pointer on it", () => {
    for (const light of samples(1)) expect(light).toBeCloseTo(1);
  });
});
