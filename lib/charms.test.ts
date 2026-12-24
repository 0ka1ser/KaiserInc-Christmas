import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, test, vi } from "vitest";
import { hangBalls } from "./balls";
import { charmSpot, hangCharms, rollDie } from "./charms";
import { GAME_HALF, GAMES, gameSpot, MIXES } from "./game-art";
import { giftSpot, hopGift, placeGifts, stepGift } from "./gifts";
import { hangLights } from "./lights";
import { buildTree, EMPTY } from "./tree";
import { planWreath } from "./wreath";

// Fixed values, so tuning motion.ts never breaks these tests.
vi.mock("./motion", () => ({
  TREE: {},
  LIGHTS: { turns: 7, spacing: 11 },
  BALLS: { count: 24, gravity: 900 },
  WREATH: { size: 1 },
  CHARMS: {
    games: ["eldenRing", "frostWyrm", "theLastOfUs", "residentEvil", "lucario", "charizard", "rayquaza"],
    cans: 3,
    controllers: 2,
    dice: 3,
    logos: 1,
    size: 1,
  },
  GIFTS: { count: 6, size: 1, hop: 170 },
}));

const CELL_RATIO = 1.875;
const tree = buildTree(68, CELL_RATIO);
const wreath = planWreath(tree, CELL_RATIO)!;
const charms = hangCharms(tree, CELL_RATIO, wreath.zone);
const zones = charms.map(({ zone }) => zone);
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe("hangCharms", () => {
  test("hangs as many of each kind as configured", () => {
    const count = (kind: string) => charms.filter((charm) => charm.kind === kind).length;
    expect(count("can")).toBe(3);
    expect(count("controller")).toBe(2);
    expect(count("die")).toBe(3);
    expect(count("logo")).toBe(1);
    for (const game of GAMES) expect(count(game)).toBe(1);
  });

  test("hangs them over the tree", () => {
    for (const { kind, cell, zone } of charms) {
      expect(tree.kind[cell], `hook of ${kind}`).not.toBe(EMPTY);
      const middle = Math.round(zone.y) * tree.cols + Math.round(zone.x * CELL_RATIO);
      expect(tree.kind[middle], `middle of ${kind} at ${zone.x}, ${zone.y}`).not.toBe(EMPTY);
    }
  });

  test("keeps them off each other and off the wreath", () => {
    zones.forEach((zone, i) => {
      expect(apart(zone, wreath.zone)).toBeGreaterThan(zone.radius + wreath.zone.radius);
      for (const other of zones.slice(i + 1)) {
        expect(apart(zone, other)).toBeGreaterThan(zone.radius + other.radius);
      }
    });
  });

  test("lights and balls make room for them", () => {
    const all = [wreath.zone, ...zones];
    const lit = buildTree(68, CELL_RATIO);
    const bulbs = hangLights(lit, CELL_RATIO, all);
    const balls = hangBalls(lit, bulbs, CELL_RATIO, all);
    expect(bulbs.length).toBeGreaterThan(8);
    const at = (cell: number, drop: number) => ({
      x: (cell % lit.cols) / CELL_RATIO,
      y: Math.floor(cell / lit.cols) + drop,
    });
    for (const zone of all) {
      for (const { cell } of bulbs) expect(apart(at(cell, 1), zone)).toBeGreaterThan(zone.radius);
      for (const { cell } of balls) {
        expect(apart(at(cell, 3), zone)).toBeGreaterThan(zone.radius + 1);
      }
    }
  });
});

describe("charmSpot", () => {
  const inks = (kind: "can" | "controller" | "die" | "logo") => {
    const found = new Set<string>();
    for (let y = -3; y <= 3; y += 0.1) {
      for (let x = -3; x <= 3; x += 0.1) {
        const spot = charmSpot(kind, x, y);
        if (spot) found.add(spot.ink);
      }
    }
    return found;
  };

  test("the can is white with gray claw marks", () => {
    expect(inks("can")).toContain("--gray-50");
    expect(inks("can")).toContain("--gray-500");
  });

  test("the controller has buttons in four colors", () => {
    expect(inks("controller").size).toBeGreaterThanOrEqual(6);
  });

  test("the logo has the white K and the purple crown and dot", () => {
    expect(charmSpot("logo", -0.55, 0.3)?.ink).toBe("--gray-100");
    expect(charmSpot("logo", 1.35, 1.3)?.ink).toBe("--purple-600");
    expect(charmSpot("logo", -0.45, -1.1)?.ink).toBe("--purple-500");
  });
});

describe("gameSpot", () => {
  const css = readFileSync(createRequire(import.meta.url).resolve("@kaiserinc/tokens/css"), "utf8");
  const inksOf = (game: (typeof GAMES)[number]) => {
    const found = new Set<string>();
    for (let y = -3.2; y <= 3.2; y += 0.08) {
      for (let x = -3.5; x <= 3.5; x += 0.08) {
        const spot = gameSpot(game, x, y);
        if (spot) found.add(spot.ink);
      }
    }
    return found;
  };

  test.each(GAMES)("%s only uses colors that come from the design system", (game) => {
    const inks = inksOf(game);
    expect(inks.size).toBeGreaterThan(1);
    for (const ink of inks) {
      const tokens = ink in MIXES ? [MIXES[ink][0], MIXES[ink][2]] : [ink];
      for (const token of tokens) expect(css).toContain(`${token}:`);
    }
  });

  test("each Pokémon has its own colors", () => {
    expect(inksOf("lucario")).toContain("fur-blue");
    expect(inksOf("charizard")).toContain("scale-orange");
    expect(inksOf("rayquaza")).toContain("--success-500");
  });

  test("the frost wyrm is a face on a shield that ends in a point", () => {
    const { width, height } = GAME_HALF.frostWyrm;
    expect(gameSpot("frostWyrm", 0, 0)?.ink).toMatch(/^ice/);
    expect(gameSpot("frostWyrm", 0.96 * width, -0.5 * height)?.ink).toBe("--purple-500");
    expect(gameSpot("frostWyrm", 0.8 * width, 0.9 * height)).toBeUndefined();
  });

  test("the umbrella has eight wedges, red and white in turns", () => {
    const wedges = Array.from({ length: 8 }, (_, i) => {
      const angle = ((i + 0.5) * Math.PI) / 4;
      return gameSpot("residentEvil", Math.cos(angle) * 1.5, Math.sin(angle) * 1.5)?.ink;
    });
    expect(new Set(wedges)).toEqual(new Set(["--danger-500", "--gray-50"]));
    wedges.forEach((ink, i) => expect(ink).not.toBe(wedges[(i + 1) % 8]));
  });
});

describe("rollDie", () => {
  test("always lands on another face", () => {
    for (let face = 0; face < 6; face++) {
      for (const random of [0, 0.3, 0.6, 0.999]) {
        const next = rollDie(face, 6, () => random);
        expect(next).not.toBe(face);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(6);
      }
    }
  });
});

describe("gifts", () => {
  test("sit on both sides of the trunk", () => {
    const gifts = placeGifts();
    expect(gifts).toHaveLength(6);
    expect(gifts.some(({ x }) => x < -3)).toBe(true);
    expect(gifts.some(({ x }) => x > 3)).toBe(true);
  });

  test("hop when hit and land back on the ground", () => {
    const [gift] = placeGifts();
    hopGift(gift);
    let highest = 0;
    for (let i = 0; i < 120; i++) {
      stepGift(gift, 1 / 60, false);
      highest = Math.max(highest, gift.lift);
      expect(gift.lift).toBeGreaterThanOrEqual(0);
    }
    expect(highest).toBeGreaterThan(8);
    expect(gift.lift).toBe(0);
  });

  test("open their lids and keep them open until told to close", () => {
    const [gift] = placeGifts();
    for (let i = 0; i < 60; i++) stepGift(gift, 1 / 60, true);
    expect(gift.open).toBe(1);
    for (let i = 0; i < 600; i++) stepGift(gift, 1 / 60, true);
    expect(gift.open).toBe(1);
    for (let i = 0; i < 60; i++) stepGift(gift, 1 / 60, false);
    expect(gift.open).toBe(0);
  });

  test("an open box shows its inside, with the lid standing behind it", () => {
    const at = (x: number, y: number, open: number) => giftSpot(x, y, 5, 4, open);
    expect(at(0.5, -0.5, 0)?.ink).not.toBe("inside");
    expect(at(0.5, -0.5, 1)?.ink).toBe("inside");
    expect(at(2.6, -3, 0)).toBeUndefined();
    expect(at(2.6, -3, 1)?.ink).toBe("paper");
  });

  test("do not climb the air when hit over and over", () => {
    const [gift] = placeGifts();
    let highest = 0;
    for (let i = 0; i < 120; i++) {
      hopGift(gift);
      stepGift(gift, 1 / 60, false);
      highest = Math.max(highest, gift.lift);
    }
    expect(highest).toBeLessThan(25);
  });
});
