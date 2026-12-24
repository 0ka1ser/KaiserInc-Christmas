import type { Game } from "./game-art";

/**
 * Every knob that controls movement and lights. Save this file with `pnpm dev` running and the page updates.
 * For a bigger effect, start with TREE.brushStrength, TREE.swayLimit and TREE.breezeSway.
 */

/** Colors of the lights and balls: "christmas" or "kaiserinc" (brand purple and silver). */
export const THEME = "christmas" as "christmas" | "kaiserinc";

export const TREE = {
  /** How hard the pointer throws the boughs. Try 5 to 20. */
  brushStrength: 5,
  /** Radius around the pointer that gets thrown, in pixels. Try 40 to 200. */
  brushReach: 65,
  /** Furthest a bough can travel, in pixels. Raise it together with brushStrength. Try 20 to 120. */
  swayLimit: 36,
  /** Pull back to rest. Lower swings wider and slower, higher is short and nervous. Try 30 to 300. */
  stiffness: 110,
  /** Friction. Lower keeps swinging for longer. Try 1 to 12, never 0. */
  damping: 4.5,
  /** How far the breeze moves the top of the tree, in pixels. Try 0 to 60. */
  breezeSway: 7,
  /** How far the boughs swing on their own, in pixels, without the pointer. Try 0 to 30. */
  rustle: 14,
  /** How fast they swing on their own. 1 is a light breeze, 2 is windy. */
  rustleSpeed: 1,
};

export const BREEZE = {
  /** How fast the wind changes sides. 1 is calm, 3 is restless. */
  speed: 3,
};

export const SNOW = {
  /** Multiplies the falling speed of every layer. */
  fall: 1.65,
  /** Multiplies how far the wind carries the flakes. */
  drift: 1.5,
  /** Trail behind the nearest flakes, in characters. Others get shorter ones. 0 turns it off. */
  trail: 6,
  /** Radius around the pointer where flakes give way, in pixels. */
  pointerRadius: 90,
  /** Part of that radius left empty, in pixels. Keep it below pointerRadius. */
  pointerHole: 60,
  /** Seconds the gap takes to open and close. */
  pointerFade: 0.4,
};

export const LIGHTS = {
  /** "theme" (the colors of THEME), "multicolor", "white", "warm" (yellowish), "purple", "red" or "green". */
  palette: "theme" as "theme" | "multicolor" | "white" | "warm" | "purple" | "red" | "green",
  /** Bulb size. 1 is large, 0.6 is discreet. Try 0.4 to 1. */
  size: 0.5,
  /** The light of each bulb drifts between min and max. 0 is off, 1 is full. */
  min: 0.4,
  max: 1.5,
  /** Light of a bulb with the pointer right on it. */
  hover: 3,
  /** Seconds a bulb takes to go from dim to bright and back. */
  period: 2,
  /** How far from the pointer bulbs start to brighten, in pixels. */
  pointerReach: 150,
  /** How many times the wire goes around the tree. */
  turns: 7,
  /** Characters of wire between two bulbs. Lower means more bulbs. */
  spacing: 11,
};

export const BALLS = {
  /** How many to hang. Small trees get fewer, because each ball needs room. */
  count: 25,
  /** Ball size. Try 0.6 to 1.4. */
  size: 0.7,
  /** Pull back down. Higher swings faster. Try 300 to 2000. */
  gravity: 900,
  /** Friction. Lower keeps swinging for longer. Try 0.3 to 4. */
  damping: 1.2,
  /** How hard the breeze pushes them. Try 0 to 200. */
  wind: 60,
  /** Share of the pointer's speed a ball takes when hit. Try 0.1 to 1. */
  kick: 0.35,
  /** Size of the pointer when it touches a ball, in pixels. */
  touch: 14,
};

export const RIBBON_WRAP = {
  /** How many times the ribbon goes around the tree. 0 takes it off. */
  turns: 3,
  /** Width of the ribbon, in characters. Try 1.5 to 4. */
  width: 2.5,
};

export const WREATH = {
  /** Size of the wreath and its bow. 1 is large, 0 takes them off. Try 0.6 to 1.3. */
  size: 0.8,
  /** How much the pointer, the wind and the boughs swing it. Balls take 1. Try 0 to 0.4. */
  swing: 0.15,
};

/** Personal ornaments: how many of each to hang. Small trees leave out the ones that do not fit. */
export const CHARMS = {
  /** Ornaments of favorite games. Take a name out of the list to hide it. */
  games: [
    "eldenRing",
    "frostWyrm",
    "residentEvil",
    "lucario",
    "charizard",
  ] as Game[],
  /** White energy drink cans, up to 4. */
  cans: 3,
  /** Game controllers, up to 3. */
  controllers: 2,
  /** Twenty-sided dice, up to 4. They roll when the pointer hits them. */
  dice: 3,
  /** KaiserInc logo medals, up to 2. */
  logos: 1,
  /** Size of all of them. Try 0.7 to 1.3. */
  size: 0.85,
};

export const GIFTS = {
  /** Boxes at the foot of the tree, up to 6. */
  count: 6,
  /** Size of the boxes. Try 0.7 to 1.3. */
  size: 1,
  /** How high a gift jumps when the pointer hits it. Try 0 to 400. */
  hop: 170,
};

export const FLOOR = {
  /** Wooden planks under the tree. */
  planks: true,
  /** Size of the rug. 1 fits all the gifts, 0 takes it off. */
  rug: 1.25,
};

export const FIREPLACE = {
  /** Side of the tree: "left", "right" or "none". Narrow screens have no room for it. */
  side: "left" as "left" | "right" | "none",
  /** Whether the fire starts burning. A click on the fireplace also turns it on and off. */
  lit: true,
  /** Size of the fireplace. Try 0.7 to 1.2. */
  size: 1,
};

export const STAR = {
  /** Size of the star on top of the tree. 0 takes it off. Try 0.6 to 1.4. */
  size: 1,
};

export const MESSAGE = {
  /** What the gifts write in the sky when someone clicks on them. */
  text: "Pedro Melo & KaiserInc desejam um Feliz Natal!",
  /** Parts of the text in the color of the theme. */
  names: ["Pedro Melo", "Kaiser", "Feliz Natal!"],
  /** Characters that draw the letters, from dense to light. Try "10" or "*+.". "" uses the letter itself. */
  chars: "@%#*+=:",
};
