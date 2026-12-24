import { describe, expect, test, vi } from "vitest";
import { hangCharms } from "./charms";
import * as settings from "./settings";
import { buildTree } from "./tree";

// An old motion.ts, saved over a newer one: whole blocks and single lines are missing.
vi.mock("./motion", () => ({
  THEME: "kaiserinc",
  CHARMS: { cans: 1 },
  SNOW: { fall: 1.65 },
}));

describe("settings", () => {
  test("keeps what the file says", () => {
    expect(settings.THEME).toBe("kaiserinc");
    expect(settings.CHARMS.cans).toBe(1);
    expect(settings.SNOW.fall).toBe(1.65);
  });

  test("fills in the lines that are missing from a block", () => {
    expect(settings.CHARMS.games).toContain("lucario");
    expect(settings.SNOW.trail).toBeGreaterThan(0);
  });

  test("fills in the blocks that are missing from the file", () => {
    expect(settings.FIREPLACE.side).toBe("right");
    expect(settings.STAR.size).toBe(1);
    expect(settings.TREE.brushStrength).toBeGreaterThan(0);
  });

  test("the tree still gets its ornaments", () => {
    const kinds = hangCharms(buildTree(68, 1.875), 1.875).map(({ kind }) => kind);
    expect(kinds.filter((kind) => kind === "can")).toHaveLength(1);
    expect(kinds).toContain("charizard");
  });
});
