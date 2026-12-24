/** An ember thrown by the fire. Positions in cells of the fire grid, speeds in cells per second. */
export type Spark = {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  /** Seconds left, and how many it started with. */
  life: number;
  total: number;
};

export type Fire = {
  cols: number;
  rows: number;
  /** One value per cell, from 0 (cold) to 1. The last row is the bed of the fire. */
  heat: Float32Array;
  sparks: Spark[];
  /** 0 is out, 1 is burning. In between it is catching or dying down. */
  power: number;
  /** How bright it is right now, for the light it throws around. */
  flicker: number;
  /** Seconds until the next step of the flames and the next crackle. */
  wait: number;
  crackle: number;
};

/** The flames move in steps, which reads as fire. Every frame would read as noise. */
const STEP_SECONDS = 1 / 22;
/** Seconds to catch and to die down. */
const IGNITE_SECONDS = 0.9;
/** Heat lost per row on the way up, as a share of the height of the grid. */
const COOLING = 2.05;
/** Half width of the bed, as a share of the grid. */
const BED = 0.27;
const MAX_SPARKS = 60;

/** A fire that starts lit is already in full flames. */
export function createFire(
  cols: number,
  rows: number,
  isOn: boolean,
  random = Math.random,
): Fire {
  const fire: Fire = {
    cols,
    rows,
    heat: new Float32Array(cols * rows),
    sparks: [],
    power: isOn ? 1 : 0,
    flicker: 0,
    wait: 0,
    crackle: 0.5,
  };
  if (isOn) for (let i = 0; i < 2 * rows; i++) spread(fire, random);
  return fire;
}

/** Burns for a while, in place. */
export function stepFire(fire: Fire, seconds: number, isOn: boolean, random = Math.random): void {
  const change = seconds / IGNITE_SECONDS;
  fire.power = Math.min(1, Math.max(0, fire.power + (isOn ? change : -change)));

  fire.wait -= seconds;
  while (fire.wait <= 0) {
    fire.wait += STEP_SECONDS;
    spread(fire, random);
    const target = fire.power * (0.75 + 0.25 * random());
    fire.flicker += (target - fire.flicker) * 0.45;
    if (fire.power === 0 && fire.flicker < 0.01) fire.flicker = 0;
  }

  fire.crackle -= seconds;
  if (fire.crackle <= 0) {
    fire.crackle = 0.15 + random() * 0.9;
    if (fire.power > 0.5) pop(fire, random);
  }
  for (const spark of fire.sparks) {
    spark.life -= seconds;
    spark.x += (spark.speedX + Math.sin(spark.life * 9 + spark.total * 40) * 3) * seconds;
    spark.y += spark.speedY * seconds;
    spark.speedY += 5 * seconds;
  }
  fire.sparks = fire.sparks.filter(({ life }) => life > 0);
}

/** Each cell takes the heat from below, drifting sideways and cooling on the way. */
function spread({ cols, rows, heat, power }: Fire, random: () => number): void {
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols; col++) {
      const drift = Math.floor(random() * 3) - 1;
      const from = Math.max(0, Math.min(cols - 1, col + drift));
      const cooled = heat[(row + 1) * cols + from] - (random() * COOLING) / rows;
      heat[row * cols + col] = cooled > 0.004 ? cooled : 0;
    }
  }
  const bed = (rows - 1) * cols;
  for (let col = 0; col < cols; col++) {
    const away = ((col + 0.5) / cols - 0.5) / BED;
    const fuel = power * Math.exp(-(away ** 2)) * (0.75 + 0.45 * random());
    heat[bed + col] = fuel > 0.06 ? Math.min(1, fuel) : 0;
  }
}

/** A burst of embers, all from the same spot. */
function pop({ cols, rows, sparks }: Fire, random: () => number): void {
  const x = cols * (0.5 + (random() - 0.5) * BED * 1.6);
  const count = 2 + Math.floor(random() * 6);
  for (let i = 0; i < count && sparks.length < MAX_SPARKS; i++) {
    const total = 0.6 + random() * 1.1;
    sparks.push({
      x,
      y: rows * (0.62 + random() * 0.2),
      speedX: (random() - 0.5) * 14,
      speedY: -(7 + random() * 11),
      life: total,
      total,
    });
  }
}
