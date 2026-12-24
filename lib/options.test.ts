import { afterEach, describe, expect, test } from "vitest";
import { applySaved, changedOptions, getOption, isValid, OPTIONS, resetOptions, setOption } from "./options";
import * as settings from "./settings";

const fields = OPTIONS.flatMap(({ fields }) => fields);
afterEach(resetOptions);

describe("options", () => {
  test("every control can show what motion.ts says now", () => {
    for (const field of fields) expect([field.id, isValid(field, getOption(field.id))]).toEqual([field.id, true]);
  });

  test("change what the scene reads, and go back", () => {
    const { THEME } = settings;
    const { fall } = settings.SNOW;
    const games = [...settings.CHARMS.games];
    setOption("SNOW.fall", 2.5);
    setOption("THEME", THEME === "kaiserinc" ? "christmas" : "kaiserinc");
    setOption("CHARMS.games.frostWyrm", !games.includes("frostWyrm"));
    expect(settings.SNOW.fall).toBe(2.5);
    expect(settings.THEME).not.toBe(THEME);
    expect(settings.CHARMS.games.includes("frostWyrm")).toBe(!games.includes("frostWyrm"));
    resetOptions();
    expect(settings.SNOW.fall).toBe(fall);
    expect(settings.THEME).toBe(THEME);
    expect(settings.CHARMS.games).toEqual(games);
  });

  test("save only what changed", () => {
    expect(changedOptions()).toEqual({});
    setOption("STAR.size", 1.3);
    expect(changedOptions()).toEqual({ "STAR.size": 1.3 });
    setOption("STAR.size", settings.STAR.size);
    const json = JSON.stringify(changedOptions());
    resetOptions();
    applySaved(json);
    expect(settings.STAR.size).toBe(1.3);
  });

  test("ignore saved values that make no sense", () => {
    const { fall } = settings.SNOW;
    applySaved("not json");
    applySaved("null");
    applySaved(JSON.stringify({ "SNOW.fall": "fast", "BALLS.count": 1e9, "NOPE.size": 1, THEME: "x" }));
    expect(settings.SNOW.fall).toBe(fall);
    expect(changedOptions()).toEqual({});
  });
});
