import type { Game } from "./game-art";
import * as motion from "./motion";

/**
 * What the code reads. motion.ts is edited by hand, and an editor can save an old version of it, so
 * anything missing there falls back to the values here. Tune motion.ts, not this file.
 */
const saved: Record<string, unknown> = { ...motion };

function withDefaults<T extends object>(name: string, defaults: T): T {
  return { ...defaults, ...(saved[name] as Partial<T> | undefined) };
}

export type Theme = "christmas" | "kaiserinc";
export type Palette = "theme" | "multicolor" | "white" | "warm" | "purple" | "red" | "green";

export let THEME: Theme = saved.THEME === "kaiserinc" ? "kaiserinc" : "christmas";

export const TREE = withDefaults("TREE", {
  brushStrength: 5,
  brushReach: 65,
  swayLimit: 36,
  stiffness: 110,
  damping: 4.5,
  breezeSway: 7,
  rustle: 14,
  rustleSpeed: 1,
});

export const BREEZE = withDefaults("BREEZE", { speed: 1 });

export const SNOW = withDefaults("SNOW", {
  fall: 1,
  drift: 1,
  trail: 6,
  pointerRadius: 90,
  pointerHole: 60,
  pointerFade: 0.4,
});

export const LIGHTS = withDefaults("LIGHTS", {
  palette: "theme" as Palette,
  size: 0.6,
  min: 0.3,
  max: 0.7,
  hover: 1,
  period: 4,
  pointerReach: 150,
  turns: 7,
  spacing: 11,
});

export const BALLS = withDefaults("BALLS", {
  count: 24,
  size: 1,
  gravity: 900,
  damping: 1.2,
  wind: 60,
  kick: 0.35,
  touch: 14,
});

export const RIBBON_WRAP = withDefaults("RIBBON_WRAP", { turns: 4, width: 3.4 });

export const WREATH = withDefaults("WREATH", { size: 1, swing: 0.15 });

export const CHARMS = withDefaults("CHARMS", {
  games: [
    "eldenRing",
    "frostWyrm",
    "theLastOfUs",
    "residentEvil",
    "lucario",
    "charizard",
    "rayquaza",
  ] as Game[],
  cans: 3,
  controllers: 2,
  dice: 3,
  logos: 1,
  size: 1,
});

export const GIFTS = withDefaults("GIFTS", { count: 6, size: 1, hop: 170 });

export const FLOOR = withDefaults("FLOOR", { planks: true, rug: 1 });

export const FIREPLACE = withDefaults("FIREPLACE", {
  side: "right" as "left" | "right" | "none",
  lit: true,
  size: 1,
});

export const STAR = withDefaults("STAR", { size: 1 });

export const MESSAGE = withDefaults("MESSAGE", {
  text: "Pedro Melo & KaiserInc desejam um Feliz Natal!",
  names: ["Pedro Melo", "Kaiser", "Feliz Natal!"],
  chars: "@%#*+=:",
});

export function setTheme(theme: Theme): void {
  THEME = theme;
}

/** Every block by name, for the settings dialog. The code reads them again, so they can change. */
export const BLOCKS: Record<string, Record<string, unknown>> = {
  TREE,
  BREEZE,
  SNOW,
  LIGHTS,
  BALLS,
  RIBBON_WRAP,
  WREATH,
  CHARMS,
  GIFTS,
  FLOOR,
  FIREPLACE,
  STAR,
  MESSAGE,
};
