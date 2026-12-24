/** Characters of the ball, from its dark side to its highlight. */
const RAMP = ".:;=+xoO%@";
/** The ball in characters. */
const ROWS = 4;
const COLS = 7;
/** Row above the ball, for the cap. */
const CAP = "#";
/** Where the light comes from: left, up and in front, like the lamp on the tree. */
const LAMP = [-0.5, -0.6, 0.62];
/** How much of the character color also tints its cell. The characters do the rest. */
const TINT = 0.42;

/** Character grid of a ball. The width follows from the height, so the ball is always a circle. */
export function ballGrid(charHeight: number) {
  return { cols: COLS, rows: ROWS, charWidth: (ROWS * charHeight) / COLS };
}

export type BallSprite = {
  canvas: HTMLCanvasElement;
  /** Device pixels from the hook to the middle of the ball, and the ball's radius. */
  length: number;
  radius: number;
};

/** One sprite per color token. The hook is at the top center, which is the point the ball swings from. */
export function drawBalls(
  styles: CSSStyleDeclaration,
  tokens: string[],
  charHeight: number,
  brightness: number,
): BallSprite[] {
  return tokens.map((token) => drawBall(styles, token, charHeight, brightness));
}

function drawBall(
  styles: CSSStyleDeclaration,
  token: string,
  charHeight: number,
  brightness: number,
): BallSprite {
  const read = (name: string) => styles.getPropertyValue(name);
  const dark = read("--bg-base");
  const mix = (ink: string, percent: number, base: string) =>
    `color-mix(in srgb, ${ink} ${percent}%, ${base})`;

  const { charWidth } = ballGrid(charHeight);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(COLS * charWidth);
  canvas.height = (1 + ROWS) * charHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.font = `700 ${charHeight}px ${styles.fontFamily}`;
  ctx.textBaseline = "top";
  const length = (1 + ROWS / 2) * charHeight;
  const body = new Path2D();
  body.ellipse(canvas.width / 2, length, canvas.width / 2, canvas.height - length, 0, 0, Math.PI * 2);
  const tint = (col: number, row: number, ink: string, light: number) => {
    ctx.fillStyle = mix(ink, 100 * light * brightness * TINT, dark);
    ctx.fillRect(col * charWidth, row * charHeight, charWidth + 0.5, charHeight);
  };
  const put = (col: number, row: number, char: string, ink: string, light: number) => {
    const shown = 100 * light * brightness;
    ctx.fillStyle = mix(ink, shown, dark);
    ctx.fillText(char, col * charWidth, row * charHeight);
  };

  tint((COLS - 1) / 2, 0, read("--fg-2"), 0.6);
  put((COLS - 1) / 2, 0, CAP, read("--fg-2"), 0.9);

  const color = read(token);
  for (let row = 0; row < ROWS; row++) {
    const ny = (row + 0.5 - ROWS / 2) / (ROWS / 2);
    // The characters at the corners stick out of the circle, but their tint does not.
    const isInside = (col: number) => Math.hypot((col + 0.5 - COLS / 2) / (COLS / 2), ny) <= 1;
    for (let col = 0; col < COLS; col++) {
      const nx = (col + 0.5 - COLS / 2) / (COLS / 2);
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lamp = Math.max(0, nx * LAMP[0] + ny * LAMP[1] + nz * LAMP[2]);
      const light = Math.min(1, 0.4 + 0.65 * lamp);
      const ink = lamp > 0.9 ? mix(read("--fg-1"), 75, color) : color;
      ctx.save();
      ctx.clip(body);
      tint(col, row + 1, color, light);
      ctx.restore();
      if (!isInside(col)) continue;
      put(col, row + 1, rim(row, col, isInside) ?? RAMP[Math.round(lamp * 9)], ink, light);
    }
  }
  return { canvas, length, radius: (ROWS / 2) * charHeight };
}

/** Character that draws the outline of the ball, or undefined inside it. */
function rim(row: number, col: number, isInside: (col: number) => boolean): string | undefined {
  const left = !isInside(col - 1);
  const right = !isInside(col + 1);
  if (!left && !right) return undefined;
  if (row === 0) return left ? "/" : "\\";
  if (row === ROWS - 1) return left ? "\\" : "/";
  return left ? "(" : ")";
}
