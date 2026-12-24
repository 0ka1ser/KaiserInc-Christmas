import type { Palette, Theme } from "./settings";

/** Light colors, chosen by LIGHTS.palette. "theme" leaves the choice to the theme. */
const PALETTES: Record<Exclude<Palette, "theme">, string[]> = {
  multicolor: ["--danger-500", "--warning-500", "--success-300", "--purple-400"],
  white: ["--fg-1"],
  warm: ["--warning-300"],
  purple: ["--purple-400", "--purple-200", "--purple-300"],
  red: ["--danger-500"],
  green: ["--success-300"],
};

/** Design system tokens for the ornaments. `balls` always has three, one per Ball.color. The bow and
 *  the ribbon share one color. */
export function themeColors(theme: Theme, palette: Palette) {
  if (theme === "kaiserinc") {
    return {
      star: "--purple-300",
      die: "--purple-500",
      fireplace: {
        brick: "--purple-700",
        mantel: "--gray-200",
        flames: ["--purple-700", "--purple-500", "--purple-200", "--gray-50"],
      },
      floor: { wood: "--purple-700", rug: "--purple-600", trim: "--gray-200" },
      gifts: [
        { paper: "--purple-500", ribbon: "--gray-100" },
        { paper: "--gray-200", ribbon: "--purple-500" },
        { paper: "--purple-300", ribbon: "--purple-800" },
      ],
      ribbon: "--purple-500",
      berries: ["--purple-200", "--gray-100"],
      balls: ["--purple-500", "--purple-200", "--gray-200"],
      lights: PALETTES[palette === "theme" ? "purple" : palette],
    };
  }
  return {
    star: "--warning-300",
    die: "--danger-500",
    fireplace: {
      brick: "--danger-500",
      mantel: "--warning-500",
      flames: ["--danger-500", "--warning-500", "--warning-300", "--gray-50"],
    },
    floor: { wood: "--warning-500", rug: "--danger-500", trim: "--warning-300" },
    gifts: [
      { paper: "--danger-500", ribbon: "--warning-300" },
      { paper: "--success-500", ribbon: "--danger-500" },
      { paper: "--warning-300", ribbon: "--success-500" },
    ],
    ribbon: "--danger-500",
    berries: ["--danger-500", "--warning-300"],
    balls: ["--danger-500", "--warning-300", "--gray-200"],
    lights: PALETTES[palette === "theme" ? "multicolor" : palette],
  };
}
