import type { Point } from "./snow";

/** Width of a Roboto Mono character next to its size. */
export const CHAR_SHARE = 0.6;
const LINE_HEIGHT = 1.2;
/** Text size: a share of the screen width, never below what a phone needs. */
const SIZE_SHARE = 0.075;
const LARGEST_ON_PHONES = 42;
const SMALLEST = 16;
/** The top part of the screen the phrase may use before it moves below the tree. */
const TOP_MARGIN = 0.03;
const TOP_SHARE = 0.52;
/** Fewer lines read better, so they win over letters that are a little larger than this share. */
const FEWER_LINES = 0.7;
/** The phrase splits when staying at the top would shrink the letters below this share. */
const SPLIT_BELOW = 0.7;
/** Pixels to the edges of the screen, and between the text and the tree. */
const EDGE = 14;
const GAP = 10;

export type MessageScreen = {
  width: number;
  height: number;
  /** Half width of whatever stands in the middle between two heights. 0 when it is free. */
  halfTree: (from: number, to: number) => number;
  /** Where the free space under the tree starts. */
  below: number;
};

export type Letter = { char: string; x: number; y: number };
type Layout = { size: number; letters: Letter[] };

/**
 * Places the phrase line by line, from the top. Each line runs behind the tree: it goes on at the
 * other side, so that no word gets hidden. What does not fit at the top ends below the tree.
 */
export function layoutMessage(text: string, screen: MessageScreen): Layout {
  const words = text.split(" ").filter(Boolean);
  const largest = Math.round(Math.max(LARGEST_ON_PHONES, screen.width * SIZE_SHARE));
  /** The largest layout for each number of lines. */
  const byLines = new Map<number, Layout>();
  let split: Layout | undefined;
  for (let size = largest; size >= SMALLEST; size--) {
    const top = fill(words, size, screen, screen.height * TOP_MARGIN, screen.height * TOP_SHARE);
    if (top.left.length === 0) {
      const lines = new Set(top.letters.map(({ y }) => y)).size;
      if (!byLines.has(lines)) byLines.set(lines, { size, letters: top.letters });
    } else if (!split) {
      const bottom = fill(top.left, size, screen, screen.below, screen.height - EDGE);
      if (bottom.left.length === 0) {
        split = { size, letters: [...top.letters, ...bottom.letters] };
      }
    }
  }
  const layouts = [...byLines].sort(([a], [b]) => a - b).map(([, layout]) => layout);
  const biggest = Math.max(...layouts.map(({ size }) => size));
  const above = layouts.find(({ size }) => size >= FEWER_LINES * biggest);
  // All at the top reads best, unless that makes the letters much smaller.
  const isCramped = above && split && above.size < SPLIT_BELOW * split.size;
  return (isCramped ? split : (above ?? split)) ?? { size: SMALLEST, letters: [] };
}

/** Writes as many words as it can between two heights. */
function fill(words: string[], size: number, screen: MessageScreen, from: number, to: number) {
  const left = [...words];
  const letters: Letter[] = [];
  const advance = size * CHAR_SHARE;
  const middle = screen.width / 2;
  for (let y = from; left.length > 0 && y + size <= to; y += size * LINE_HEIGHT) {
    const half = screen.halfTree(y, y + size);
    const spaces =
      half > 0
        ? [
            [EDGE, middle - half - GAP],
            [middle + half + GAP, screen.width - EDGE],
          ]
        : [[EDGE, screen.width - EDGE]];
    for (const [start, end] of spaces) {
      let line = "";
      while (left.length > 0) {
        const next = line ? `${line} ${left[0]}` : left[0];
        if (next.length * advance > end - start) break;
        line = next;
        left.shift();
      }
      const x = start + (end - start - line.length * advance) / 2;
      [...line].forEach((char, i) => {
        if (char !== " ") letters.push({ char, x: x + i * advance, y });
      });
    }
  }
  return { left, letters };
}

/** For each letter that is not a space, whether it belongs to one of the names. */
export function highlighted(text: string, names: string[]): boolean[] {
  const marks = [...text].map(() => false);
  for (const name of names) {
    const at = text.indexOf(name);
    if (at >= 0 && name) marks.fill(true, at, at + name.length);
  }
  return marks.filter((_, i) => text[i] !== " ");
}

/** A character on its way from a gift to its place in the phrase. */
export type Piece = {
  from: Point;
  /** The two points that bend the path: up out of the gift, and across behind the tree. */
  over: Point;
  behind: Point;
  to: Point;
  /** Seconds before it leaves, and in the air. */
  delay: number;
  length: number;
  char: string;
  isMarked: boolean;
};

/** Where a piece is at a moment of the animation. */
export function flightPoint({ from, over, behind, to, delay, length }: Piece, time: number) {
  const share = Math.min(1, Math.max(0, (time - delay) / length));
  // Leaves fast, like a spray, and lands softly.
  const progress = 1 - (1 - share) ** 2.4;
  const rest = 1 - progress;
  const mix = (a: number, b: number, c: number, d: number) =>
    rest ** 3 * a + 3 * rest ** 2 * progress * b + 3 * rest * progress ** 2 * c + progress ** 3 * d;
  return {
    x: mix(from.x, over.x, behind.x, to.x),
    y: mix(from.y, over.y, behind.y, to.y),
    progress,
  };
}

/** Seconds between the first and the last letter to leave, and how long a flight takes. */
const SPREAD = 1.5;
/** Seconds for the lids to open before anything flies out. */
const LIDS = 0.25;
const FLIGHT = { shortest: 1.9, extra: 0.9 };
/** Rows of small characters in the height of a letter. */
const PIECE_ROWS = 11;
/** Share of a small cell that a letter has to cover to get a character there. */
const COVERAGE = 0.3;

/**
 * The character for a small cell. `chars` goes from dense to light, `share` is how much of the cell
 * the letter covers, from 0 to 1, and `dice` mixes neighbors so that large areas do not look flat.
 */
export function glyphFor(chars: string, letter: string, share: number, dice: number): string {
  if (!chars) return letter;
  const last = chars.length - 1;
  const at = Math.round((1 - share) * last + (dice - 0.5) * 1.8);
  return chars[Math.max(0, Math.min(last, at))];
}

/** Turns the phrase into characters that start in the gifts. */
export function createMessage(
  styles: CSSStyleDeclaration,
  text: string,
  names: string[],
  chars: string,
  colors: { text: string; marked: string },
  screen: MessageScreen,
  gifts: Point[],
) {
  const { size, letters } = layoutMessage(text, screen);
  const marks = highlighted(text, names);
  const cell = { width: (size / PIECE_ROWS) * 0.62, height: size / PIECE_ROWS };

  // Draw each letter large, off the screen, to see which small cells it covers.
  const scale = 4;
  const sheet = document.createElement("canvas");
  const cols = Math.ceil((size * CHAR_SHARE) / cell.width);
  const rows = Math.ceil((size * 1.15) / cell.height);
  const [cellWidth, cellHeight] = [Math.ceil(cell.width * scale), Math.ceil(cell.height * scale)];
  sheet.width = cols * cellWidth;
  sheet.height = rows * cellHeight;
  const ctx = sheet.getContext("2d", { willReadFrequently: true })!;
  const covered = new Map<string, [col: number, row: number, share: number][]>();
  const cellsOf = (char: string) => {
    const known = covered.get(char);
    if (known) return known;
    ctx.setTransform(cellWidth / cell.width, 0, 0, cellHeight / cell.height, 0, 0);
    ctx.clearRect(0, 0, size * 2, size * 2);
    ctx.font = `700 ${size}px ${styles.fontFamily}`;
    ctx.textBaseline = "top";
    ctx.fillText(char, 0, 0);
    const cells: [number, number, number][] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const { data } = ctx.getImageData(col * cellWidth, row * cellHeight, cellWidth, cellHeight);
        let ink = 0;
        for (let i = 3; i < data.length; i += 4) ink += data[i];
        const share = ink / (data.length / 4) / 255;
        if (share > COVERAGE) cells.push([col, row, (share - COVERAGE) / (1 - COVERAGE)]);
      }
    }
    covered.set(char, cells);
    return cells;
  };

  const middle = screen.width / 2;
  const pieces: Piece[] = [];
  letters.forEach(({ char, x, y }, index) => {
    for (const [col, row, share] of cellsOf(char)) {
      const gift = gifts[Math.floor(Math.random() * gifts.length)];
      const to = { x: x + col * cell.width, y: y + row * cell.height };
      const from = { x: gift.x + (Math.random() - 0.5) * 30, y: gift.y };
      pieces.push({
        from,
        over: {
          x: from.x + (Math.random() - 0.5) * 340,
          y: from.y - screen.height * (0.3 + Math.random() * 0.3),
        },
        // On the other side of the tree, so the way to the phrase goes behind it.
        behind: {
          x: middle - (to.x - middle) * (0.5 + Math.random() * 0.5),
          y: to.y + screen.height * (0.05 + Math.random() * 0.25),
        },
        to,
        delay: LIDS + (index / Math.max(1, letters.length)) * SPREAD + Math.random() * 0.35,
        length: FLIGHT.shortest + Math.random() * FLIGHT.extra,
        char: glyphFor(chars, char, share, Math.random()),
        isMarked: marks[index],
      });
    }
  });

  return {
    pieces,
    /** Seconds until every character is in its place. */
    total: LIDS + SPREAD + 0.35 + FLIGHT.shortest + FLIGHT.extra,
    font: `700 ${cell.height * 1.25}px ${styles.fontFamily}`,
    ink: {
      text: styles.getPropertyValue(colors.text),
      marked: styles.getPropertyValue(colors.marked),
    },
  };
}
