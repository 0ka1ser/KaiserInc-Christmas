import { outline, type Bulb, type Zone } from "./lights";
import { BALLS } from "./settings";
import type { Point } from "./snow";
import { EMPTY, LEAF, seededRandom, type Tree } from "./tree";

/** A Christmas ball: a pendulum hanging from a tree cell. */
export type Ball = {
  cell: number;
  /** Index of its color in the theme. */
  color: number;
  /** 1 on the front of the tree, 0 on its sides. */
  facing: number;
  /** Swing in radians. 0 is straight down, positive is to the right. */
  angle: number;
  speed: number;
  /** Where its hook is on the screen, and how fast the bough carries it sideways. */
  anchor?: Point;
  anchorSpeed: number;
};

const COLORS = 3;
/** Distances in rows, from the middle of one ornament to the middle of the other. */
const BALL_DROP = 3;
const BULB_DROP = 1.5;
const BALL_GAP = 5.5;
const BULB_GAP = 2.7;
/** From the middle of a ball to the space reserved for something else. */
const RESERVED_GAP = 2.2;
/** Furthest a ball swings, in radians, and how much of its speed survives the stop. */
const MAX_ANGLE = 1.4;
const BOUNCE = 0.4;
const MAX_SPEED = 16;
const MAX_BOUGH_PULL = 4000;
/** Longest step of the pendulum. Longer ones make it gain energy out of nowhere. */
const MAX_STEP = 1 / 120;
/** How fast a resting pointer pushes a ball out of its way. */
const PUSH_RATE = 14;

/** Picks spots on the foliage, clear of the lights and spread over the tree. */
export function hangBalls(
  tree: Tree,
  bulbs: Bulb[],
  cellRatio: number,
  reserved: Zone[] = [],
): Ball[] {
  const { cols, rows, kind } = tree;
  const middle = (cols - 1) / 2;
  const widths = outline(tree);
  const random = seededRandom(12);
  const middleOf = (cell: number, drop: number) => ({
    x: (cell % cols) / cellRatio,
    y: Math.floor(cell / cols) + drop,
  });
  const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const lights = bulbs.map(({ cell }) => middleOf(cell, BULB_DROP));
  // The corners of the ball also need leaves behind them.
  const isCovered = (cell: number) =>
    kind[cell] === LEAF &&
    [-2, 0, 2].every((side) => kind[cell + BALL_DROP * cols + side] !== EMPTY);

  const free: { cell: number; middle: Point }[] = [];
  for (let cell = Math.floor(rows * 0.14) * cols; cell < Math.floor(rows * 0.86) * cols; cell++) {
    const middle = middleOf(cell, BALL_DROP);
    const isFree = reserved.every((zone) => apart(zone, middle) >= zone.radius + RESERVED_GAP);
    if (isFree && isCovered(cell) && lights.every((light) => apart(light, middle) >= BULB_GAP)) {
      free.push({ cell, middle });
    }
  }

  const balls: Ball[] = [];
  const taken: Point[] = [];
  while (balls.length < BALLS.count) {
    // Of a few random spots, keep the one farthest from the others, which spreads them evenly.
    let best: { cell: number; middle: Point; room: number } | undefined;
    for (let i = 0; i < 60 && free.length > 0; i++) {
      const spot = free[Math.floor(random() * free.length)];
      const room = Math.min(...taken.map((other) => apart(other, spot.middle)), 1000);
      if (room >= BALL_GAP && room > (best?.room ?? 0)) best = { ...spot, room };
    }
    if (!best) break;
    taken.push(best.middle);
    const side = ((best.cell % cols) - middle) / (widths[Math.floor(best.cell / cols)] || 1);
    balls.push({
      cell: best.cell,
      facing: Math.sqrt(Math.max(0, 1 - side * side)),
      color: balls.length % COLORS,
      angle: 0,
      speed: 0,
      anchorSpeed: 0,
    });
  }
  return balls;
}

/** Middle of the ball. `length` goes from the hook to it. */
export function ballCenter({ anchor = { x: 0, y: 0 }, angle }: Ball, length: number): Point {
  return { x: anchor.x + Math.sin(angle) * length, y: anchor.y + Math.cos(angle) * length };
}

/** Swings the ball in place: gravity, friction, wind, and the bough moving its hook. */
export function stepBall(
  ball: Ball,
  length: number,
  seconds: number,
  /** `give` is how much wind and bough move it: 1 for a light ball, near 0 for something heavy. */
  { anchor, wind, give = 1 }: { anchor: Point; wind: number; give?: number },
): void {
  if (seconds <= 0) return;
  const anchorSpeed = (anchor.x - (ball.anchor ?? anchor).x) / seconds;
  const pull = (anchorSpeed - ball.anchorSpeed) / seconds;
  const boughPull = Math.max(-MAX_BOUGH_PULL, Math.min(MAX_BOUGH_PULL, pull));
  ball.anchor = anchor;
  ball.anchorSpeed = anchorSpeed;

  const steps = Math.ceil(seconds / MAX_STEP - 1e-6);
  const slice = seconds / steps;
  for (let i = 0; i < steps; i++) {
    const down = -BALLS.gravity * Math.sin(ball.angle);
    const sideways = give * (BALLS.wind * wind - boughPull) * Math.cos(ball.angle);
    ball.speed += ((down + sideways) / length - BALLS.damping * ball.speed) * slice;
    ball.speed = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, ball.speed));
    ball.angle += ball.speed * slice;
    if (Math.abs(ball.angle) > MAX_ANGLE) {
      ball.angle = Math.sign(ball.angle) * MAX_ANGLE;
      ball.speed *= -BOUNCE;
    }
  }
}

/** Lets the pointer hit the ball, and tells whether it did. `stroke` is how far it moved in the last `seconds`. */
export function touchBall(
  ball: Ball,
  length: number,
  radius: number,
  pointer: Point,
  stroke: Point,
  seconds: number,
): boolean {
  if (seconds <= 0) return false;
  const center = ballCenter(ball, length);
  // Closest point of the whole stroke, so a fast pointer does not jump over the ball.
  const path = stroke.x ** 2 + stroke.y ** 2;
  const back = path
    ? ((pointer.x - center.x) * stroke.x + (pointer.y - center.y) * stroke.y) / path
    : 0;
  const along = Math.max(0, Math.min(1, back));
  const dx = center.x - (pointer.x - stroke.x * along);
  const dy = center.y - (pointer.y - stroke.y * along);
  const overlap = radius + BALLS.touch - Math.hypot(dx, dy);
  if (overlap <= 0) return false;

  const [across, down] = [Math.cos(ball.angle), -Math.sin(ball.angle)];
  const hit = (stroke.x * across + stroke.y * down) / seconds / length;
  if (hit) {
    // The ball is carried along, never faster than the hit, however long the touch lasts.
    const carried = hit * BALLS.kick;
    if (ball.speed * Math.sign(hit) < Math.abs(carried)) ball.speed = carried;
  } else {
    // A resting pointer holds the ball aside instead of hitting it.
    const side = Math.sign(dx * across + dy * down) || 1;
    ball.angle += side * (overlap / length) * Math.min(1, PUSH_RATE * seconds);
    if (ball.speed * side < 0) ball.speed = 0;
  }
  ball.speed = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, ball.speed));
  ball.angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, ball.angle));
  return hit !== 0;
}
