import { describe, expect, test } from "vitest";
import { CHAR_SHARE, flightPoint, glyphFor, highlighted, layoutMessage, type Piece } from "./message";
import { MESSAGE } from "./settings";

const TEXT = "Pedro Melo & KaiserInc desejam um Feliz Natal!";

/** A tree like the real one: a star on top, then a cone. */
const scene = (width: number, height: number, top: number, foot: number) => ({
  width,
  height,
  /** Half width of whatever stands in the middle between two heights. */
  halfTree: (from: number, to: number) => {
    if (to < top - 60 || from > foot + 60) return 0;
    return Math.max(50, (Math.min(to, foot) - top) * 0.4 + 20);
  },
  below: foot + 70,
});
const desktop = scene(1280, 800, 97, 720);
const phone = scene(375, 812, 205, 610);

describe.each([
  ["desktop", desktop],
  ["full HD", scene(1920, 1080, 120, 970)],
  ["phone", phone],
  ["short window", scene(700, 420, 50, 380)],
])("layoutMessage on a %s", (_name, screen) => {
  const { size, letters } = layoutMessage(TEXT, screen);

  test("writes every letter, in order", () => {
    expect(letters.map(({ char }) => char).join("")).toBe(TEXT.replaceAll(" ", ""));
  });

  test("stays on the screen and out of the tree", () => {
    for (const { x, y } of letters) {
      const right = x + size * CHAR_SHARE;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(screen.width);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y + size).toBeLessThanOrEqual(screen.height);
      const half = screen.halfTree(y, y + size);
      const middle = screen.width / 2;
      if (half > 0) expect(right <= middle - half || x >= middle + half).toBe(true);
    }
  });

  test("never breaks a word across lines or sides", () => {
    let at = 0;
    for (const word of TEXT.split(" ")) {
      const spots = letters.slice(at, at + word.length);
      at += word.length;
      spots.forEach(({ x, y }, i) => {
        expect(y).toBe(spots[0].y);
        expect(x).toBeCloseTo(spots[0].x + i * size * CHAR_SHARE);
      });
    }
  });
});

describe("layoutMessage", () => {
  test("fits at the top of a wide screen, on both sides of the tree", () => {
    const { letters } = layoutMessage(TEXT, desktop);
    expect(Math.max(...letters.map(({ y }) => y))).toBeLessThan(400);
    expect(letters.some(({ x }) => x < 640)).toBe(true);
    expect(letters.some(({ x }) => x > 640)).toBe(true);
  });

  test("prefers two large lines on a wide screen", () => {
    const { size, letters } = layoutMessage(TEXT, desktop);
    expect(new Set(letters.map(({ y }) => y)).size).toBe(2);
    expect(size).toBeGreaterThanOrEqual(70);
  });

  test("ends below the tree when the top is full", () => {
    const { letters } = layoutMessage(TEXT, scene(375, 812, 100, 620));
    expect(letters[0].y).toBeLessThan(200);
    expect(letters[letters.length - 1].y).toBeGreaterThan(620);
  });
});

describe("glyphFor", () => {
  test("goes from dense characters inside the letter to light ones on its edge", () => {
    expect(glyphFor("@%#*+=:", "K", 1, 0.5)).toBe("@");
    expect(glyphFor("@%#*+=:", "K", 0, 0.5)).toBe(":");
  });

  test("stays inside the list, whatever the dice say", () => {
    for (const share of [0, 0.3, 1]) {
      for (const dice of [0, 0.999]) expect("10").toContain(glyphFor("10", "K", share, dice));
    }
  });

  test("uses the letter itself when there is no list", () => {
    expect(glyphFor("", "K", 1, 0.5)).toBe("K");
  });
});

describe("highlighted", () => {
  test("splits the brand: Kaiser in color, Inc in white", () => {
    const marks = highlighted("KaiserInc", MESSAGE.names);
    expect(marks).toEqual([...Array(6).fill(true), ...Array(3).fill(false)]);
  });

  test("marks the names inside the phrase", () => {
    const marks = highlighted(TEXT, ["KaiserInc", "Natal"]);
    const marked = [...TEXT.replaceAll(" ", "")].filter((_, i) => marks[i]).join("");
    expect(marked).toBe("KaiserIncNatal");
  });
});

describe("flightPoint", () => {
  const piece: Piece = {
    from: { x: 500, y: 700 },
    over: { x: 520, y: 480 },
    behind: { x: 900, y: 300 },
    to: { x: 200, y: 90 },
    delay: 0.5,
    length: 2,
    char: "P",
    isMarked: false,
  };

  test("waits in the gift, then ends exactly in its place", () => {
    expect(flightPoint(piece, 0)).toEqual({ x: 500, y: 700, progress: 0 });
    expect(flightPoint(piece, 0.5).progress).toBe(0);
    const end = flightPoint(piece, 2.5);
    expect(end.x).toBeCloseTo(200);
    expect(end.y).toBeCloseTo(90);
    expect(flightPoint(piece, 99)).toEqual(end);
  });

  test("flies without jumps", () => {
    let last = flightPoint(piece, 0);
    for (let time = 0; time <= 3; time += 1 / 60) {
      const next = flightPoint(piece, time);
      expect(Math.hypot(next.x - last.x, next.y - last.y)).toBeLessThan(30);
      last = next;
    }
  });
});
