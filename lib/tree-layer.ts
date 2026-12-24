import { drawBalls } from "./ball-sprites";
import { drawStar, STAR_ROWS, starLight } from "./star";
import { createMessage, flightPoint } from "./message";
import { hangRibbon } from "./ribbon";
import { drawWreath, planWreath } from "./wreath";
import { ballCenter, hangBalls, stepBall, touchBall, type Ball } from "./balls";
import { createFireplace, HEARTH, placeFireplace } from "./fireplace";
import { drawFloor, HORIZON } from "./floor";
import { drawCharm, hangCharms, rollDie } from "./charms";
import { drawGift, GIFT_SPARE, GIFT_TOP, hopGift, LID_FRAMES, placeGifts, stepGift } from "./gifts";
import { bulbIntensity, hangLights, nearness, outline } from "./lights";
import { BALLS, FIREPLACE, FLOOR, GIFTS, LIGHTS, MESSAGE, STAR, THEME, TREE, WREATH } from "./settings";
import type { Point } from "./snow";
import { themeColors } from "./themes";
import {
  brightness,
  brushSway,
  buildTree,
  createSway,
  EMPTY,
  pointerGlow,
  rustle,
  stepSway,
  TREE_WIDTH,
  WIRE,
} from "./tree";

/** Rows of characters in the tree. Characters grow with the screen, up to this many. */
const MAX_ROWS = 68;
const MIN_CELL_HEIGHT = 9;
const CELL_RATIO = 1.875;
const FONT_SHARE = 0.89;
/** Most of the screen height the tree may take. */
const MAX_SCREEN_SHARE = 0.82;
/** Lowest place for the foot of the tree, as a share of the screen height. The floor needs the rest. */
const MAX_FOOT = 0.9;

const LIGHT_LEVELS = 16;
/** How much of the character color also tints its cell, which gives the tree body. */
const CELL_TINT = 0.22;
/** Token mixed into the background, from darkest to brightest percentage. Same order as the kinds. The
 *  ribbon comes after these, because its color depends on the theme. */
const PAINT = [
  { color: "--success-500", dark: 9, light: 72 }, // leaves
  { color: "--warning-500", dark: 9, light: 58 }, // bark
  { color: "--fg-3", dark: 45, light: 90 }, // wire
];

/** A bulb, from the socket on the wire down to the tip. */
const BULB = [
  " # ", // socket
  "/o\\",
  "(@)",
  "\\v/",
];
/** How solid the glass is in each cell. 0 is not glass. Lower at the sides, which gives volume. */
const GLASS = [
  [0, 0, 0],
  [0.7, 0.9, 0.55],
  [0.85, 1, 0.65],
  [0.7, 0.9, 0.55],
];
/** Color left in the glass when the bulb is dim, so it never disappears among the leaves. */
const UNLIT = 0.3;
/** Row of the bulb its light comes from. */
const FILAMENT_ROW = 2;
/** How far a bulb colors the characters around it, in rows, and how strongly. */
const HALO_REACH = 3.4;
const HALO_STRENGTH = 0.5;
/** How much stronger the color gets around a bulb with the pointer on it. */
const HALO_BOOST = 1.6;
/** Ornaments from the sides of the tree to its front: closer ones are bigger and brighter. */
const NEARNESS = [
  { scale: 0.8, brightness: 0.5 },
  { scale: 0.92, brightness: 0.75 },
  { scale: 1.06, brightness: 1 },
];
const nearnessOf = (facing: number) =>
  Math.min(NEARNESS.length - 1, Math.floor(facing * NEARNESS.length));
/** Shadow that ornaments drop on the leaves, away from the lamp. In cells and opacity. */
const SHADOW = { right: 1.4, down: 0.7, opacity: 0.6 };
/** Size of a ball character next to a tree character. */
const BALL_SCALE = 0.85;
/** Size of a character of the personal ornaments and gifts next to a tree character. */
const CHARM_SCALE = 0.6;
/** Small trees keep gifts large enough to see. */
const MIN_GIFT_SCALE = 0.7;
/** Seconds a die shows a face before it can roll again. */
/** Half width of the boughs, as a share of the tree height, with room for them to swing. */
const HALF_TREE = 0.4;
const DIE_REST = 0.4;
/** Size of a wreath character next to a tree character. */
const WREATH_SCALE = 0.85;
/** Swings smaller than this, in radians, are drawn straight. */
const REST_ANGLE = 0.06;
/** How much brighter a ball gets with the pointer on it. */
const BALL_SHEEN = 0.45;
/** Dim light looks darker on a screen than it is. Below 1, this makes up for it. */
const LIGHT_CURVE = 0.85;
const WIRE_STAMPS = (WIRE - 1) * LIGHT_LEVELS;

/** Draws the tree on its own canvas, touching only the cells that changed since the last frame. */
export function createTreeLayer(
  styles: CSSStyleDeclaration,
  screen: { width: number; height: number },
  ratio: number,
  { isBurning, isOpen }: { isBurning: boolean; isOpen: boolean },
) {
  const treeHeight = Math.min(screen.height * MAX_SCREEN_SHARE, screen.width / TREE_WIDTH);
  const rows = Math.max(1, Math.min(MAX_ROWS, Math.floor(treeHeight / MIN_CELL_HEIGHT)));
  // Cells are whole device pixels, so neighbors never overlap and characters stay sharp.
  const cellHeight = Math.max(1, Math.floor((treeHeight / rows) * ratio));
  const cellWidth = Math.max(1, Math.round(cellHeight / CELL_RATIO));
  const cell = { width: cellWidth / ratio, height: cellHeight / ratio };

  const margin = Math.ceil((TREE.swayLimit + TREE.breezeSway + TREE.rustle) / cell.width);
  const tree = buildTree(rows, cellHeight / cellWidth, margin);
  const cellRatio = cellHeight / cellWidth;
  const theme = themeColors(THEME, LIGHTS.palette);
  const plan = planWreath(tree, cellRatio);
  hangRibbon(tree, cellRatio, plan?.hole);
  const charms = hangCharms(tree, cellRatio, plan?.zone);
  const reserved = [...(plan ? [plan.zone] : []), ...charms.map(({ zone }) => zone)];
  const bulbs = hangLights(tree, cellRatio, reserved);
  const widths = outline(tree);
  const sway = createSway(tree);
  const origin = {
    x: Math.round((screen.width * ratio - tree.cols * cellWidth) / 2) / ratio,
    y:
      Math.round(
        Math.min(
          (screen.height * ratio - rows * cellHeight) / 2,
          screen.height * ratio * MAX_FOOT - rows * cellHeight,
        ),
      ) / ratio,
  };

  const glyphs = [...new Set(tree.glyph)];
  const column = tree.glyph.map((glyph) => glyphs.indexOf(glyph));
  const stamps = drawStamps(styles, [...PAINT, { color: theme.ribbon, dark: 8, light: 62 }], glyphs, cellWidth, cellHeight);
  const colors = theme.lights.map((token) => styles.getPropertyValue(token));
  const lightStamps = drawLightStamps(styles, colors, glyphs, cellWidth, cellHeight);
  const charSize = (scale: number) => ({
    width: Math.max(2, Math.round(cellWidth * scale)),
    height: Math.max(3, Math.round(cellHeight * scale)),
  });
  /** By nearness, then by color. */
  const sprites = NEARNESS.map(({ scale, brightness }) => {
    const { width, height } = charSize(LIGHTS.size * scale);
    return colors.map((color) => ({
      ...drawBulb(styles, color, width, height, brightness),
      charHeight: height,
    }));
  });
  const balls = hangBalls(tree, bulbs, cellRatio, reserved);
  const ballSprites = NEARNESS.map(({ scale, brightness }) => {
    const { height } = charSize(BALL_SCALE * BALLS.size * scale);
    return drawBalls(styles, theme.balls, height, brightness);
  });
  const charmChar = charSize(CHARM_SCALE);
  const charmSprites = charms.map((charm) =>
    drawCharm(styles, charm, theme.die, charmChar.width, charmChar.height, cellHeight),
  );
  const gifts = placeGifts();
  /** Rows of a full tree to pixels on the screen. */
  const giftScale = Math.max(MIN_GIFT_SCALE, rows / MAX_ROWS) * GIFTS.size;
  const foot = origin.y + rows * cell.height;
  const floor =
    FLOOR.planks &&
    drawFloor(
      styles,
      theme.floor,
      {
        width: screen.width / cell.height,
        height: HORIZON + (screen.height - foot) / cell.height,
        rug: FLOOR.rug * giftScale,
      },
      cellWidth,
      cellHeight,
      cellHeight,
    );
  const starSize = Math.max(MIN_GIFT_SCALE, rows / MAX_ROWS) * STAR.size;
  const star =
    starSize > 0
      ? drawStar(styles, theme.star, starSize, charmChar.width, charmChar.height, cellHeight)
      : undefined;
  const place = placeFireplace(FIREPLACE.side, {
    halfScreen: screen.width / cell.height / 2,
    halfTree: HALF_TREE * rows,
  });
  const fireplace =
    place &&
    createFireplace(
      styles,
      theme.fireplace,
      place,
      isBurning,
      charmChar.width,
      charmChar.height,
      cellHeight,
    );
  /** Where the fireplace is on the screen. */
  const fireBox = place &&
    fireplace && {
      left: Math.round(screen.width * ratio * 0.5 + place.x * cellHeight - fireplace.canvas.width / 2) / ratio,
      top: Math.round((foot + HEARTH * cell.height) * ratio - fireplace.ground) / ratio,
      width: fireplace.canvas.width / ratio,
      height: fireplace.canvas.height / ratio,
    };
  /** The floor in the color of the fire, only around the hearth. */
  const firelight =
    floor && place ? drawFirelight(floor, place, styles.getPropertyValue(theme.fireplace.flames[1]), cellHeight) : undefined;
  /** By gift, then by how open it is. */
  const giftFrames = gifts.map((gift) =>
    Array.from({ length: LID_FRAMES }, (_, frame) =>
      drawGift(
        styles,
        gift,
        frame / (LID_FRAMES - 1),
        theme.gifts[gift.color],
        giftScale,
        charmChar.width,
        charmChar.height,
        cellHeight,
      ),
    ),
  );
  if (isOpen) for (const gift of gifts) gift.open = 1;
  const wreathChar = charSize(WREATH_SCALE);
  const wreathSprite =
    plan &&
    drawWreath(
      styles,
      plan,
      { bow: theme.ribbon, berries: theme.berries },
      wreathChar.width,
      wreathChar.height,
      cellHeight,
    );
  /** The wreath swings like a heavy ball. */
  const wreath: Ball | undefined = plan && {
    cell: plan.cell,
    color: 0,
    facing: 1,
    angle: 0,
    speed: 0,
    anchorSpeed: 0,
  };
  const background = styles.getPropertyValue("--bg-base");
  const halo = haloCells(cellHeight / cellWidth);

  const canvas = document.createElement("canvas");
  canvas.width = tree.cols * cellWidth;
  canvas.height = rows * cellHeight;
  const ctx = canvas.getContext("2d")!;
  /** Which stamp each cell shows now. -1 is an empty cell. */
  const shown = new Int32Array(tree.kind.length).fill(-1);

  const stampFor = (from: number, x: number, y: number, pointer: Point, force: number) => {
    const kind = tree.kind[from];
    if (kind === EMPTY) return -1;
    const nx = tree.nx[from];
    const ny = tree.ny[from];
    const nz = tree.nz[from];
    const glow = force && force * pointerGlow(pointer.x - x, pointer.y - y, nx, ny, nz);
    const light = brightness(nx, ny, nz, tree.shade[from], glow);
    const line = (kind - 1) * LIGHT_LEVELS + Math.round(light * (LIGHT_LEVELS - 1));
    return line * glyphs.length + column[from];
  };

  const dropShadow = (
    target: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => {
    target.globalAlpha = SHADOW.opacity;
    target.fillStyle = background;
    target.beginPath();
    target.ellipse(
      x + SHADOW.right * cell.width,
      y + SHADOW.down * cell.height,
      width / 2,
      height / 2,
      0,
      0,
      Math.PI * 2,
    );
    target.fill();
    target.globalAlpha = 1;
  };

  const drawLights = (
    target: CanvasRenderingContext2D,
    seconds: number,
    wind: number,
    pointer: Point,
    force: number,
  ) => {
    const stamp = (character: number, color: number, col: number, row: number) =>
      target.drawImage(
        lightStamps,
        character * cellWidth,
        color * cellHeight,
        cellWidth,
        cellHeight,
        origin.x + col * cell.width,
        origin.y + row * cell.height,
        cell.width,
        cell.height,
      );

    bulbs.forEach(({ cell: home, phase, facing }, index) => {
      const color = index % colors.length;
      const nearLevel = nearnessOf(facing);
      const { unlit, lit, charHeight } = sprites[nearLevel][color];
      const haloDrop = Math.round((FILAMENT_ROW * charHeight) / cellHeight);
      // Bulbs ride on the bough they hang from.
      const homeRow = Math.floor(home / tree.cols);
      const homeCol = home % tree.cols;
      shiftAt(home, homeRow, homeCol, seconds, wind);
      const col = homeCol + shift.cols;
      const row = homeRow + shift.rows;
      const x = origin.x + (col + 0.5) * cell.width;
      // The socket starts on the wire, which runs through the middle of the cell.
      const wireY = origin.y + (row + 0.5) * cell.height;
      const y = wireY + ((FILAMENT_ROW + 0.5) * charHeight) / ratio;
      const near = force * nearness(Math.hypot(pointer.x - x, pointer.y - y));
      const light = bulbIntensity(seconds, phase, near) ** LIGHT_CURVE;

      for (const { dx, dy, strength } of halo) {
        const [c, r] = [col + dx, row + haloDrop + dy];
        if (c < 0 || c >= tree.cols || r < 0 || r >= rows) continue;
        const under = shown[r * tree.cols + c];
        if (under < 0 || under >= WIRE_STAMPS * glyphs.length) continue;
        target.globalAlpha = Math.min(1, strength * light * NEARNESS[nearLevel].brightness * (1 + HALO_BOOST * near));
        stamp(under % glyphs.length, color, c, r);
      }
      // The sprite has one spare cell on every side for the outline.
      const width = unlit.width / ratio;
      const height = unlit.height / ratio;
      const left = Math.round((x - width / 2) * ratio) / ratio;
      const top = Math.round(wireY * ratio - charHeight) / ratio;
      dropShadow(target, x, y, width * 0.7, height * 0.6);
      target.drawImage(unlit, left, top, width, height);
      target.globalAlpha = light;
      target.drawImage(lit, left, top, width, height);
      target.globalAlpha = 1;
    });
  };

  /** How far the wind and the pointer have carried a cell, in pixels and in whole cells. */
  const shiftAt = (i: number, row: number, col: number, seconds: number, wind: number) => {
    const lean = wind * TREE.breezeSway * (1 - row / rows) ** 1.5;
    const swing = TREE.rustle * tree.flex[i];
    const time = seconds * TREE.rustleSpeed;
    const x = ((col - (tree.cols - 1) / 2) * cellWidth) / (rows * cellHeight);
    const y = row / rows;
    // Boughs bob less than they swing, and half a beat later, which draws small arcs.
    const right = sway.x[i] + lean + swing * rustle(time, x, y);
    const down = sway.y[i] + 0.55 * swing * rustle(time - 0.8, x, y);
    shift.x = right;
    shift.y = down;
    shift.cols = Math.round(right / cell.width);
    shift.rows = Math.round(down / cell.height);
  };
  /** Result of the last shiftAt. Reused, because it runs for every cell of every frame. */
  const shift = { x: 0, y: 0, cols: 0, rows: 0 };

  /** Height above a closed gift that belongs to its lid when it opens. */
  const spare = GIFT_SPARE * giftScale * cell.height;

  /** Where a gift is on the screen. The ones in front stand lower. */
  const giftBox = (gift: (typeof gifts)[number], [sprite]: HTMLCanvasElement[]) => {
    const row = giftScale * cell.height;
    const ground = foot + gift.forward * row - gift.lift;
    const width = sprite.width / ratio;
    return {
      left: origin.x + (tree.cols * cell.width) / 2 + gift.x * row - width / 2,
      top: ground - (gift.height + GIFT_TOP) * row,
      width,
      height: sprite.height / ratio,
    };
  };

  /** Half width of the tree, or of the star or the rug, between two heights of the screen. */
  const halfTree = (from: number, to: number) => {
    // The top of the tree is where it swings the least.
    const swing = TREE.breezeSway + 0.5 * TREE.rustle;
    const starHalf = STAR_ROWS * starSize * cell.height;
    let half = 0;
    if (starHalf > 0 && to > origin.y - 1.6 * starHalf && from < origin.y + starHalf) {
      half = 1.2 * starHalf;
    }
    const first = Math.max(0, Math.floor((from - origin.y) / cell.height));
    const last = Math.min(rows - 1, Math.ceil((to - origin.y) / cell.height));
    for (let row = first; row <= last; row++) half = Math.max(half, widths[row] * cell.width + swing);
    const isOnFloor = from < below && to > foot - 6 * cell.height;
    return isOnFloor ? Math.max(half, 27 * giftScale * cell.height) : half;
  };
  const below = foot + 8 * giftScale * cell.height;

  /** The phrase, built the first time the gifts open. */
  let message: ReturnType<typeof createMessage> | undefined;
  let messageTime = 0;
  const buildMessage = () => {
    const lids = gifts.map((gift, i) => {
      const { left, top, width } = giftBox(gift, giftFrames[i]);
      return { x: left + width / 2, y: top + (GIFT_TOP - 0.6) * giftScale * cell.height };
    });
    const colors = { text: "--fg-1", marked: theme.star };
    const space = { ...screen, halfTree, below };
    return createMessage(styles, MESSAGE.text, MESSAGE.names, MESSAGE.chars, colors, space, lids);
  };
  /** Writes the phrase again, already in its place if the gifts are open. */
  const rewriteMessage = (isOpen: boolean) => {
    message = isOpen && gifts.length > 0 ? buildMessage() : undefined;
    messageTime = message?.total ?? 0;
  };
  rewriteMessage(isOpen);

  /** The characters fly behind the tree. The first stretch also shows in front, over the gifts. */
  const drawMessage = (
    target: CanvasRenderingContext2D,
    seconds: number,
    isFront: boolean,
  ) => {
    if (!message || messageTime <= 0) return;
    if (isFront && messageTime > message.total) return;
    target.font = message.font;
    target.textBaseline = "top";
    for (const piece of message.pieces) {
      const { x, y, progress } = flightPoint(piece, messageTime);
      if (progress === 0) continue;
      if (isFront) {
        if (progress > 0.45) continue;
        target.globalAlpha = Math.min(1, (0.45 - progress) / 0.2);
      } else {
        target.globalAlpha = 0.86 + 0.14 * Math.sin(seconds * 2 + piece.to.x * 0.02);
      }
      target.fillStyle = piece.isMarked ? message.ink.marked : message.ink.text;
      target.fillText(piece.char, x, y);
    }
    target.globalAlpha = 1;
  };

  const moveBalls = (
    seconds: number,
    elapsed: number,
    wind: number,
    pointer: Point,
    stroke: Point,
    present: boolean,
  ) => {
    /** The hook follows the bough without snapping to cells, so the swing stays smooth. */
    const hookOf = (home: number) => {
      const row = Math.floor(home / tree.cols);
      const col = home % tree.cols;
      shiftAt(home, row, col, elapsed, wind);
      return {
        x: origin.x + (col + 0.5) * cell.width + shift.x,
        y: origin.y + (row + 0.5) * cell.height + shift.y,
      };
    };
    if (wreath && wreathSprite) {
      const length = wreathSprite.length / ratio;
      stepBall(wreath, length, seconds, { anchor: hookOf(wreath.cell), wind, give: WREATH.swing });
      // Only sweeps move it. A pointer resting inside the ring must not push it aside.
      if (present && (stroke.x || stroke.y)) {
        const sweep = { x: stroke.x * WREATH.swing, y: stroke.y * WREATH.swing };
        touchBall(wreath, length, length, pointer, sweep, seconds);
      }
    }
    for (const ball of balls) {
      const anchor = hookOf(ball.cell);
      const { length, radius } = ballSprites[nearnessOf(ball.facing)][ball.color];
      stepBall(ball, length / ratio, seconds, { anchor, wind });
      if (present) touchBall(ball, length / ratio, radius / ratio, pointer, stroke, seconds);
    }
    charms.forEach((charm, i) => {
      const { length, radius, faces } = charmSprites[i];
      stepBall(charm, length / ratio, seconds, { anchor: hookOf(charm.cell), wind });
      charm.rest = Math.max(0, charm.rest - seconds);
      const isHit =
        present && touchBall(charm, length / ratio, radius / ratio, pointer, stroke, seconds);
      if (isHit && charm.rest === 0 && faces.length > 1) {
        charm.face = rollDie(charm.face, faces.length);
        charm.rest = DIE_REST;
      }
    });
    gifts.forEach((gift, i) => {
      // The boxes wait for the last character before they close.
      stepGift(gift, seconds, isOpen || messageTime > 0);
      if (!present || !(stroke.x || stroke.y)) return;
      const { left, top, width, height } = giftBox(gift, giftFrames[i]);
      const isOver =
        pointer.x > left && pointer.x < left + width && pointer.y > top + spare && pointer.y < top + height;
      if (isOver) hopGift(gift);
    });
  };

  /** Draws a hanging sprite, tilted by its swing and brighter near the pointer. */
  const drawHung = (
    target: CanvasRenderingContext2D,
    ball: Ball,
    sprite: { canvas: HTMLCanvasElement; length: number },
    pointer: Point,
    force: number,
  ) => {
    if (!ball.anchor) return;
    const width = sprite.canvas.width / ratio;
    const height = sprite.canvas.height / ratio;
    const middle = ballCenter(ball, sprite.length / ratio);
    target.save();
    // At rest it sits on whole pixels, which keeps the characters sharp.
    const left = Math.round((ball.anchor.x - width / 2) * ratio) / ratio;
    target.translate(left + width / 2, Math.round(ball.anchor.y * ratio) / ratio);
    if (Math.abs(ball.angle) > REST_ANGLE) target.rotate(-ball.angle);
    target.drawImage(sprite.canvas, -width / 2, 0, width, height);
    const near = force * nearness(Math.hypot(pointer.x - middle.x, pointer.y - middle.y));
    if (near > 0) {
      target.globalCompositeOperation = "lighter";
      target.globalAlpha = BALL_SHEEN * near;
      target.drawImage(sprite.canvas, -width / 2, 0, width, height);
    }
    target.restore();
  };

  /** Sits on the tip of the tree and leans with it. */
  const drawTop = (
    target: CanvasRenderingContext2D,
    seconds: number,
    wind: number,
    pointer: Point,
    force: number,
  ) => {
    if (!star) return;
    const tip = (tree.cols - 1) / 2;
    shiftAt(tip, 0, tip, seconds, wind);
    const x = origin.x + (tip + 0.5) * cell.width + shift.x;
    // The two lower points hug the tip.
    const y = origin.y + shift.y + (1.6 - 0.45 * STAR_ROWS * starSize) * cell.height;
    const light = starLight(seconds, force * nearness(Math.hypot(pointer.x - x, pointer.y - y)));
    const put = (sprite: HTMLCanvasElement) => {
      const [width, height] = [sprite.width / ratio, sprite.height / ratio];
      const snap = (value: number) => Math.round(value * ratio) / ratio;
      target.drawImage(sprite, snap(x - width / 2), snap(y - height / 2), width, height);
    };
    target.globalCompositeOperation = "lighter";
    target.globalAlpha = light * light;
    put(star.rays);
    target.globalCompositeOperation = "source-over";
    target.globalAlpha = 1;
    put(star.star);
    target.globalAlpha = light;
    put(star.shine);
    target.globalAlpha = 1;
  };

  const drawOrnaments = (target: CanvasRenderingContext2D, pointer: Point, force: number) => {
    if (wreath && wreathSprite) drawHung(target, wreath, wreathSprite, pointer, force);
    for (const ball of balls) {
      const sprite = ballSprites[nearnessOf(ball.facing)][ball.color];
      const middle = ballCenter(ball, sprite.length / ratio);
      const size = (2.3 * sprite.radius) / ratio;
      dropShadow(target, middle.x, middle.y, size, size);
      drawHung(target, ball, sprite, pointer, force);
    }
    charms.forEach((charm, i) => {
      const { faces, length } = charmSprites[i];
      drawHung(target, charm, { canvas: faces[charm.face], length }, pointer, force);
    });
    gifts.forEach((gift, i) => {
      const { left, top, width, height } = giftBox(gift, giftFrames[i]);
      const snap = (value: number) => Math.round(value * ratio) / ratio;
      const frame = giftFrames[i][Math.round(gift.open * (LID_FRAMES - 1))];
      target.drawImage(frame, snap(left), snap(top), width, height);
    });
  };

  return {
    isFireplace({ x, y }: Point): boolean {
      if (!fireBox) return false;
      const { left, top, width, height } = fireBox;
      // The chimney is too faint to look like something to click.
      return x > left && x < left + width && y > top + height * 0.35 && y < top + height;
    },

    isGift({ x, y }: Point): boolean {
      return gifts.some((gift, i) => {
        const { left, top, width, height } = giftBox(gift, giftFrames[i]);
        return x > left && x < left + width && y > top + spare && y < top + height;
      });
    },

    rewriteMessage,

    /** Makes every gift jump, whether or not the pointer touches it. */
    hopGifts() {
      gifts.forEach(hopGift);
    },

    /** Moves the boughs and balls. `stroke` is how far the pointer moved since the last frame. */
    step(
      seconds: number,
      elapsed: number,
      wind: number,
      pointer: Point,
      stroke: Point,
      present: boolean,
      { isBurning, isOpen }: { isBurning: boolean; isOpen: boolean },
    ) {
      fireplace?.step(seconds, isBurning);
      if (isOpen && !message && gifts.length > 0) message = buildMessage();
      if (message) {
        // The way back into the gifts is a little faster.
        const next = messageTime + (isOpen ? seconds : -1.6 * seconds);
        messageTime = Math.max(0, Math.min(message.total + 0.01, next));
      }
      if (stroke.x || stroke.y) {
        brushSway(sway, tree, cell, { x: pointer.x - origin.x, y: pointer.y - origin.y }, stroke);
      }
      stepSway(sway, seconds);
      moveBalls(seconds, elapsed, wind, pointer, stroke, present);
    },

    draw(
      target: CanvasRenderingContext2D,
      seconds: number,
      wind: number,
      pointer: Point,
      force: number,
    ) {
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < tree.cols; col++) {
          // Each cell shows the part of the tree that the sway has carried into it.
          const i = row * tree.cols + col;
          shiftAt(i, row, col, seconds, wind);
          const fromCol = col - shift.cols;
          const fromRow = row - shift.rows;
          const inside = fromCol >= 0 && fromCol < tree.cols && fromRow >= 0 && fromRow < rows;
          const stamp = inside
            ? stampFor(
                fromRow * tree.cols + fromCol,
                origin.x + col * cell.width,
                origin.y + row * cell.height,
                pointer,
                force,
              )
            : -1;
          if (stamp === shown[i]) continue;
          shown[i] = stamp;

          const x = col * cellWidth;
          const y = row * cellHeight;
          if (stamp < 0) {
            ctx.clearRect(x, y, cellWidth, cellHeight);
            continue;
          }
          const stampX = (stamp % glyphs.length) * cellWidth;
          const stampY = Math.floor(stamp / glyphs.length) * cellHeight;
          ctx.drawImage(stamps, stampX, stampY, cellWidth, cellHeight, x, y, cellWidth, cellHeight);
        }
      }
      if (floor) {
        const width = floor.width / ratio;
        const left = Math.round((screen.width - width) * 0.5 * ratio) / ratio;
        const top = foot - HORIZON * cell.height;
        target.drawImage(floor, left, Math.round(top * ratio) / ratio, width, floor.height / ratio);
        if (fireplace && firelight && fireplace.fire.flicker > 0) {
          target.globalCompositeOperation = "lighter";
          target.globalAlpha = fireplace.fire.flicker;
          target.drawImage(firelight, left, Math.round(top * ratio) / ratio, width, floor.height / ratio);
          target.globalCompositeOperation = "source-over";
          target.globalAlpha = 1;
        }
      }
      if (fireplace && fireBox) {
        fireplace.draw();
        target.drawImage(fireplace.canvas, fireBox.left, fireBox.top, fireBox.width, fireBox.height);
      }
      drawMessage(target, seconds, false);
      target.drawImage(canvas, origin.x, origin.y, canvas.width / ratio, canvas.height / ratio);
      drawLights(target, seconds, wind, pointer, force);
      drawOrnaments(target, pointer, force);
      drawTop(target, seconds, wind, pointer, force);
      drawMessage(target, seconds, true);
    },
  };
}

/** Every character in every light level: one line per level, grouped by kind. */
function drawStamps(
  styles: CSSStyleDeclaration,
  paints: typeof PAINT,
  glyphs: string[],
  cellWidth: number,
  cellHeight: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = glyphs.length * cellWidth;
  canvas.height = paints.length * LIGHT_LEVELS * cellHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.font = `700 ${cellHeight * FONT_SHARE}px ${styles.fontFamily}`;
  ctx.textBaseline = "top";

  const background = styles.getPropertyValue("--bg-base");
  paints.forEach(({ color, dark, light }, paint) => {
    const mix = (percent: number) =>
      `color-mix(in srgb, ${styles.getPropertyValue(color)} ${percent}%, ${background})`;
    for (let level = 0; level < LIGHT_LEVELS; level++) {
      const share = dark + ((light - dark) * level) / (LIGHT_LEVELS - 1);
      const y = (paint * LIGHT_LEVELS + level) * cellHeight;
      // The cell is opaque, so it also hides the snow behind the tree.
      ctx.fillStyle = mix(share * CELL_TINT);
      ctx.fillRect(0, y, canvas.width, cellHeight);
      ctx.fillStyle = mix(share);
      glyphs.forEach((glyph, i) => ctx.fillText(glyph, i * cellWidth, y));
    }
  });
  return canvas;
}

/** Every character in every bulb color, one line per color. */
function drawLightStamps(
  styles: CSSStyleDeclaration,
  colors: string[],
  glyphs: string[],
  cellWidth: number,
  cellHeight: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = glyphs.length * cellWidth;
  canvas.height = colors.length * cellHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.font = `700 ${cellHeight * FONT_SHARE}px ${styles.fontFamily}`;
  ctx.textBaseline = "top";
  colors.forEach((color, line) => {
    const y = line * cellHeight;
    ctx.fillStyle = color;
    glyphs.forEach((glyph, i) => ctx.fillText(glyph, i * cellWidth, y));
  });
  return canvas;
}

/** Cells around a bulb that catch its color, stronger next to it. */
function haloCells(cellRatio: number) {
  const cells: { dx: number; dy: number; strength: number }[] = [];
  const wide = Math.ceil(HALO_REACH * cellRatio);
  const tall = Math.ceil(HALO_REACH);
  for (let dy = -tall; dy <= tall; dy++) {
    for (let dx = -wide; dx <= wide; dx++) {
      const distance = Math.hypot(dx / cellRatio, dy) / HALO_REACH;
      if (distance === 0 || distance >= 1) continue;
      cells.push({ dx, dy, strength: HALO_STRENGTH * (1 - distance) ** 1.5 });
    }
  }
  return cells;
}

/** One bulb color: the glass with its light off, and the light alone to fade in on top. */
function drawBulb(
  styles: CSSStyleDeclaration,
  color: string,
  cellWidth: number,
  cellHeight: number,
  brightness: number,
) {
  const token = (name: string) => styles.getPropertyValue(name);
  const layer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = (BULB[0].length + 2) * cellWidth;
    canvas.height = (BULB.length + 2) * cellHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.font = `700 ${cellHeight * FONT_SHARE}px ${styles.fontFamily}`;
    ctx.textBaseline = "top";
    return { canvas, ctx };
  };
  const fill = (ctx: CanvasRenderingContext2D, x: number, y: number, ink: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink;
    ctx.fillRect(x, y, cellWidth, cellHeight);
  };
  const write = (ctx: CanvasRenderingContext2D, x: number, y: number, ink: string, char: string) => {
    ctx.globalAlpha = 1;
    ctx.fillStyle = ink;
    ctx.fillText(char, x, y);
  };
  const mix = (ink: string, percent: number, base: string) =>
    `color-mix(in srgb, ${ink} ${percent}%, ${base})`;

  const unlit = layer();
  const lit = layer();
  const glassShape = dropShape(cellWidth, 2 * cellHeight, 3 * cellWidth, 3 * cellHeight);
  const isBulb = (row: number, col: number) => (BULB[row]?.[col] ?? " ") !== " ";

  for (let row = -1; row <= BULB.length; row++) {
    for (let col = -1; col <= BULB[0].length; col++) {
      const x = (col + 1) * cellWidth;
      const y = (row + 1) * cellHeight;
      if (!isBulb(row, col)) {
        // Dark outline that pushes the leaves back.
        const touches = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isBulb(row + dy, col + dx)));
        if (touches) fill(unlit.ctx, x, y, token("--bg-base"), 0.6);
        continue;
      }
      const char = BULB[row][col];
      const glass = GLASS[row][col];
      fill(unlit.ctx, x, y, token("--bg-base"), glass === 0 ? 1 : 0.6);
      if (glass === 0) {
        fill(unlit.ctx, x, y, token("--fg-5"), 0.7);
        write(unlit.ctx, x, y, token("--fg-3"), char);
        continue;
      }
      for (const { ctx } of [unlit, lit]) {
        ctx.save();
        ctx.clip(glassShape);
      }
      fill(unlit.ctx, x, y, token("--bg-base"), 1);
      fill(unlit.ctx, x, y, color, glass * UNLIT);
      write(unlit.ctx, x, y, mix(color, 55, token("--bg-base")), char);

      fill(lit.ctx, x, y, color, glass * 0.8);
      // The filament burns almost white, and the glass around it keeps the color.
      const whiteness = col === 1 ? (row === FILAMENT_ROW ? 90 : 60) : 25;
      write(lit.ctx, x, y, mix(token("--fg-1"), whiteness, color), char);
      unlit.ctx.restore();
      lit.ctx.restore();
    }
  }
  // Bulbs on the sides of the tree are farther away, so they are dimmer.
  for (const { canvas, ctx } of [unlit, lit]) {
    ctx.globalCompositeOperation = "source-atop";
    fillAll(ctx, canvas, token("--bg-base"), 0.7 * (1 - brightness));
  }
  return { unlit: unlit.canvas, lit: lit.canvas };
}

/** Christmas bulb outline: round shoulders near the socket, narrowing to a tip. */
function dropShape(x: number, y: number, width: number, height: number) {
  const middle = x + width / 2;
  const shape = new Path2D();
  shape.moveTo(middle - width * 0.2, y);
  shape.lineTo(middle + width * 0.2, y);
  shape.bezierCurveTo(x + width * 1.12, y + height * 0.2, x + width, y + height * 0.62, middle, y + height);
  shape.bezierCurveTo(x, y + height * 0.62, x - width * 0.12, y + height * 0.2, middle - width * 0.2, y);
  return shape;
}

function fillAll(
  ctx: CanvasRenderingContext2D,
  { width, height }: HTMLCanvasElement,
  color: string,
  alpha: number,
) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
}

function drawFirelight(
  floor: HTMLCanvasElement,
  { x, scale }: { x: number; scale: number },
  color: string,
  rowHeight: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = floor.width;
  canvas.height = floor.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(floor, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "destination-in";
  // The pool of light is flat, like everything that lies on the floor.
  ctx.translate(canvas.width / 2 + x * rowHeight, (HORIZON + HEARTH) * rowHeight);
  ctx.scale(1, 0.42);
  const reach = 21 * scale * rowHeight;
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
  pool.addColorStop(0, "black");
  pool.addColorStop(0.4, "rgb(0 0 0 / 0.6)");
  pool.addColorStop(1, "transparent");
  ctx.fillStyle = pool;
  ctx.fillRect(-2 * canvas.width, -8 * canvas.height, 4 * canvas.width, 16 * canvas.height);
  return canvas;
}
