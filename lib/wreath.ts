import { drawSprite, lit, type Spot } from "./ascii-sprite";
import { WREATH } from "./settings";
import type { Zone } from "./lights";
import { seededRandom, type Tree } from "./tree";

/** Sizes in rows of a 68-row tree. The rest of the drawing follows from the ring. */
const RING = 4.8;
const TUBE = 1.55;
/** Size of the bow next to the ring. */
const BOW = 1.5;
const FULL_ROWS = 68;
/** Row the wreath hangs from, as a share of the tree height. */
const HOOK = 0.34;

const CLOTH = "-~=+*#%@";
const NEEDLES = "/\\|%&Y";
/** How much of the character color also tints its cell. */
const TINT = 0.45;
export type WreathPlan = {
  /** Tree cell it hangs from. */
  cell: number;
  /** Radius of the ring and thickness of its foliage, in rows. */
  ring: number;
  tube: number;
  /** Space the lights and balls leave free. */
  zone: Zone;
  /** The ring itself, where only leaves should show through. */
  hole: Zone;
};

/** Places the wreath in the middle of the tree. Nothing when its size is 0. */
export function planWreath(
  { cols, rows }: Pick<Tree, "cols" | "rows">,
  cellRatio: number,
): WreathPlan | undefined {
  const scale = (rows / FULL_ROWS) * WREATH.size;
  if (scale <= 0) return undefined;
  const [ring, tube] = [RING * scale, TUBE * scale];
  const middle = (cols - 1) / 2;
  const hook = Math.round(HOOK * rows);
  return {
    cell: hook * cols + middle,
    ring,
    tube,
    hole: { x: middle / cellRatio, y: hook + ring + tube, radius: ring },
    // A little lower than the ring, to include the bow.
    zone: {
      hidesWire: true,
      x: middle / cellRatio,
      y: hook + ring + tube + 2 * scale,
      radius: ring + tube + 2 * scale,
    },
  };
}

/** Wreath with a big bow at the bottom. Returns the sprite; its hook is at the top center. */
export function drawWreath(
  styles: CSSStyleDeclaration,
  { ring, tube }: WreathPlan,
  tokens: { bow: string; berries: string[] },
  charWidth: number,
  charHeight: number,
  /** Device pixels in one row of the tree. */
  rowHeight: number,
) {
  const read = (name: string) => styles.getPropertyValue(name);
  const bow = read(tokens.bow);
  const shiny = `color-mix(in srgb, ${read("--fg-1")} 22%, ${bow})`;
  const leaves = read("--success-500");
  const berries = tokens.berries.map(read);

  const unit = ring / RING;
  const outer = ring + tube;
  const spotAt = (x: number, y: number): Spot | undefined => {
    const cloth = bowLight(x / (unit * BOW), (y - ring) / (unit * BOW));
    if (cloth !== undefined) {
      const glyph = CLOTH[Math.min(CLOTH.length - 1, Math.floor(cloth * CLOTH.length))];
      return { ink: cloth > 0.85 ? shiny : bow, light: cloth, glyph };
    }
    return ringSpot(x, y);
  };

  const ringSpot = (x: number, y: number): Spot | undefined => {
    const angle = Math.atan2(y, x);
    const reach = Math.hypot(x, y) - ring;
    // Uneven edge, like cut branches.
    const thickness = tube * (0.9 + 0.12 * Math.sin(angle * 17) + 0.06 * Math.sin(angle * 41));
    if (Math.abs(reach) > thickness) return undefined;

    for (let i = 0; i < 10; i++) {
      const at = (i / 10) * Math.PI * 2 + 0.2;
      const away = ring + tube * (i % 2 ? 0.35 : -0.3);
      const distance = Math.hypot(x - Math.cos(at) * away, y - Math.sin(at) * away);
      const size = 0.62 * unit;
      if (distance > size) continue;
      const light = lit((x - Math.cos(at) * away) / size, (y - Math.sin(at) * away) / size, 0.45);
      return { ink: berries[i % berries.length], light, glyph: "o" };
    }

    const across = reach / thickness;
    const seed = Math.floor(angle * 40) * 131 + Math.floor(across * 5) * 17;
    const random = seededRandom(seed);
    const light = lit(Math.cos(angle) * across, Math.sin(angle) * across, 0.22) * (0.65 + 0.35 * random());
    return { ink: leaves, light, glyph: NEEDLES[Math.floor(random() * NEEDLES.length)] };
  };

  const canvas = drawSprite(
    styles,
    {
      width: 2 * (Math.max(outer, 6 * BOW * unit) + 1.5 * unit),
      height: outer + ring + (5.4 * BOW + 1) * unit,
      top: outer,
      charWidth,
      charHeight,
      rowHeight,
      tint: TINT,
      shadow: unit,
    },
    spotAt,
  );
  return { canvas, length: outer * rowHeight };
}

/** Light of the bow at a point, or undefined outside it. In rows from its knot. */
function bowLight(x: number, y: number): number | undefined {
  // Knot.
  if (Math.hypot(x / 1.05, y / 1.2) <= 1) return lit(x / 1.05, y / 1.2, 0.45);

  // Two loops: thin at the knot, full at the ends, slightly raised.
  const side = Math.sign(x) || 1;
  const along = (Math.abs(x) - 0.6) / 5;
  if (along > 0 && along < 1) {
    const half = 2.5 * Math.sqrt(along) * Math.sqrt(1 - along ** 5);
    const across = (y + 1.1 * along) / half;
    if (Math.abs(across) <= 1) {
      // Opening of the loop, where the inside of the ribbon shows.
      const opening = Math.hypot((along - 0.68) / 0.2, across / 0.42);
      if (opening <= 1) return 0.24 + 0.14 * opening;
      // Folds spread out from the knot.
      const fold = 0.85 + 0.15 * Math.cos(across * 9) * (1 - along);
      return lit(side * (along - 0.55) * 1.1, across * 0.85, 0.42) * fold;
    }
  }

  // Two tails, opening downward and cut in a V.
  const down = y / 5.4;
  if (down > 0) {
    const center = 0.5 + 2.5 * down + 0.25 * Math.sin(down * 5);
    const across = (Math.abs(x) - center) / (0.6 + 0.6 * down);
    if (Math.abs(across) <= 1 && down < 1 - 0.18 * (1 - Math.abs(across))) {
      return (side < 0 ? 0.76 : 0.62) + 0.18 * Math.sin(down * 8 + across);
    }
  }
  return undefined;
}
