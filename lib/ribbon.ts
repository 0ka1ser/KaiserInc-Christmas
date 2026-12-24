import { outline, type Zone } from "./lights";
import { RIBBON_WRAP } from "./settings";
import { LEAF, RIBBON, type Tree } from "./tree";

/** First and last row of the ribbon, as a share of the tree height. */
const TOP = 0.1;
const BOTTOM = 0.84;
/** How far it hangs at the front, as a share of the tree height. */
const SAG = 0.05;
/** Characters of the cloth, from its shadows to its highlights. */
const CLOTH = "-~=+*#%";
/** Rows below the ribbon that fall in its shadow. */
const SHADOW_ROWS = 2;

/** Winds a satin ribbon around the tree, against the turn of the lights. */
export function hangRibbon(tree: Tree, cellRatio: number, reserved?: Zone): void {
  const { cols, rows, kind, glyph, shade, nx, ny, nz } = tree;
  const middle = (cols - 1) / 2;
  const widths = outline(tree);
  const widest = Math.max(...widths);
  const cloth = new Map<number, { across: number; angle: number }>();

  const samples = RIBBON_WRAP.turns * widest * 12;
  const threads = Math.ceil(RIBBON_WRAP.width * 3);
  for (let i = 0; i <= samples; i++) {
    const along = i / samples;
    const angle = -along * RIBBON_WRAP.turns * Math.PI * 2;
    const facing = -Math.cos(angle);
    if (facing <= 0) continue;
    const level = (TOP + (BOTTOM - TOP) * along) * rows;
    const half = widths[Math.floor(level)];
    const col = Math.round(middle + Math.sin(angle) * half * 0.98);
    const center = level + ((facing * half) / widest) * SAG * rows;
    for (let thread = 0; thread <= threads; thread++) {
      const across = (thread / threads) * 2 - 1;
      // The band looks narrower where it turns toward the back.
      const row = Math.round(center + (across * RIBBON_WRAP.width * (0.5 + 0.5 * facing)) / 2);
      const cell = row * cols + col;
      const isReserved =
        reserved && Math.hypot(col / cellRatio - reserved.x, row - reserved.y) <= reserved.radius;
      if (kind[cell] === LEAF && !isReserved) cloth.set(cell, { across, angle });
    }
  }

  for (const [cell] of cloth) {
    for (let down = 1; down <= SHADOW_ROWS; down++) {
      const below = cell + down * cols;
      if (kind[below] === LEAF && !cloth.has(below)) shade[below] *= 0.3 + 0.25 * down;
    }
  }
  for (const [cell, { across, angle }] of cloth) {
    const facing = -Math.cos(angle);
    // Satin: bright along the middle, with soft folds along its length.
    const sheen = 0.8 + 0.2 * Math.cos((across * Math.PI) / 2);
    const fold = 0.9 + 0.1 * Math.sin(angle * 16 * cellRatio);
    shade[cell] = Math.min(1, (0.5 + 0.65 * facing) * sheen * fold);
    kind[cell] = RIBBON;
    glyph[cell] = CLOTH[Math.min(CLOTH.length - 1, Math.floor(shade[cell] * CLOTH.length))];
    [nx[cell], ny[cell], nz[cell]] = [Math.sin(angle) * 0.7, -0.35, 0.3 + 0.6 * facing];
  }
}
