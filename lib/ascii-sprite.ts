/** One point of a drawing: its color, how bright it is from 0 to 1, and the character that marks it. */
export type Spot = { ink: string; light: number; glyph: string };

/** Where the light comes from: left, up and in front, like the lamp on the tree. */
const LAMP = [-0.5, -0.6, 0.62];
/** Shadow on the leaves, away from the lamp, in rows. */
const SHADOW = { right: 0.7, down: 0.7, opacity: 0.6 };
/** Each character cell is tinted in smaller pieces, which rounds the outline. */
const PIECES = { across: 2, down: 4 };

/** Light on a round surface that faces (nx, ny), over a base that never goes dark. */
export function lit(nx: number, ny: number, base: number): number {
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const lamp = Math.max(0, nx * LAMP[0] + ny * LAMP[1] + nz * LAMP[2]);
  return Math.min(1, base + (1 - base) * lamp);
}

/** Paints a drawing with characters. `spotAt` gets rows from the center of the canvas, down from `top`. */
export function drawSprite(
  styles: CSSStyleDeclaration,
  size: {
    /** Size of the drawing and distance from its top to y = 0, in rows of the tree. */
    width: number;
    height: number;
    top: number;
    charWidth: number;
    charHeight: number;
    /** Device pixels in one row of the tree. */
    rowHeight: number;
    /** How much of the character color also tints its cell. */
    tint: number;
    /** Scale of the shadow. 0 draws none. */
    shadow: number;
  },
  spotAt: (x: number, y: number) => Spot | undefined,
): HTMLCanvasElement {
  const { charWidth, charHeight, rowHeight, top: above } = size;
  const dark = styles.getPropertyValue("--bg-base");
  // Whole percentages repeat a lot, and the browser is fast with colors it has already seen.
  const mix = (ink: string, percent: number) =>
    `color-mix(in srgb, ${ink} ${Math.round(Math.min(100, percent))}%, ${dark})`;

  const cols = Math.ceil((size.width * rowHeight) / charWidth / 2) * 2 + 1;
  const rows = Math.ceil((size.height * rowHeight) / charHeight);
  const canvas = document.createElement("canvas");
  canvas.width = cols * charWidth;
  canvas.height = rows * charHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.font = `700 ${charHeight}px ${styles.fontFamily}`;
  ctx.textBaseline = "top";

  const [width, height] = [charWidth / PIECES.across, charHeight / PIECES.down];
  const eachPiece = (visit: (x: number, y: number, left: number, top: number) => void) => {
    for (let top = 0; top < canvas.height; top += height) {
      for (let left = 0; left < canvas.width; left += width) {
        const x = (left + width / 2 - canvas.width / 2) / rowHeight;
        visit(x, (top + height / 2) / rowHeight - above, left, top);
      }
    }
  };
  const [pieceWidth, pieceHeight] = [Math.ceil(width), Math.ceil(height)];

  if (size.shadow > 0) {
    ctx.fillStyle = dark;
    eachPiece((x, y, left, top) => {
      if (!spotAt(x - SHADOW.right * size.shadow, y - SHADOW.down * size.shadow)) return;
      ctx.clearRect(left, top, pieceWidth, pieceHeight);
      ctx.globalAlpha = SHADOW.opacity;
      ctx.fillRect(left, top, pieceWidth, pieceHeight);
    });
    ctx.globalAlpha = 1;
  }
  eachPiece((x, y, left, top) => {
    const spot = spotAt(x, y);
    if (!spot) return;
    ctx.fillStyle = mix(spot.ink, 100 * spot.light * size.tint);
    ctx.fillRect(left, top, pieceWidth, pieceHeight);
  });
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = ((col + 0.5) * charWidth - canvas.width / 2) / rowHeight;
      const spot = spotAt(x, ((row + 0.5) * charHeight) / rowHeight - above);
      if (!spot) continue;
      ctx.fillStyle = mix(spot.ink, 110 * spot.light);
      ctx.fillText(spot.glyph, col * charWidth, row * charHeight);
    }
  }
  return canvas;
}
