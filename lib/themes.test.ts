import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, test } from "vitest";
import { themeColors } from "./themes";

const css = readFileSync(createRequire(import.meta.url).resolve("@kaiserinc/tokens/css"), "utf8");

describe("themeColors", () => {
  test.each(["christmas", "kaiserinc"] as const)("%s uses only design system colors", (theme) => {
    const { balls, berries, die, fireplace, floor, gifts, lights, ribbon, star } = themeColors(theme, "multicolor");
    expect(balls).toHaveLength(3);
    expect(lights.length).toBeGreaterThan(0);
    const wraps = gifts.flatMap(({ paper, ribbon: tie }) => [paper, tie]);
    for (const token of [...balls, ...berries, ...lights, ...wraps, ...Object.values(fireplace).flat(), ...Object.values(floor), die, ribbon, star]) {
      expect(css).toContain(`${token}:`);
    }
  });

  test.each(["christmas", "kaiserinc"] as const)("%s lights follow the chosen palette", (theme) => {
    expect(themeColors(theme, "warm").lights).toEqual(["--warning-300"]);
    expect(themeColors(theme, "multicolor").lights.length).toBeGreaterThan(2);
  });

  test("each theme has lights of its own", () => {
    const { lights } = themeColors("kaiserinc", "theme");
    expect(lights.every((token) => token.startsWith("--purple-"))).toBe(true);
    expect(themeColors("christmas", "theme").lights).toEqual(themeColors("christmas", "multicolor").lights);
  });

  test("every palette uses only design system colors", () => {
    for (const palette of ["multicolor", "white", "warm", "purple", "red", "green"] as const) {
      for (const token of themeColors("kaiserinc", palette).lights) expect(css).toContain(`${token}:`);
    }
  });
});
