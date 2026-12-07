import { describe, expect, it } from "vitest";

import { TEA_KINDS, METHODS } from "@/lib/constants";
import { planFromSession, presetFor, suggestedSeconds } from "@/lib/presets";

describe("presetFor", () => {
  it("gives gongfu oolong a hot, leafy gaiwan brew", () => {
    expect(presetFor("oolong", "gongfu")).toEqual({
      vessel: "gaiwan",
      water_ml: 100,
      water_temp_c: 95,
      leaf_grams: 6,
      steeps: [20, 15, 20, 25, 35, 50, 70],
    });
  });

  it("scales leaf to the vessel volume for western brewing", () => {
    const preset = presetFor("red", "western");
    expect(preset.water_ml).toBe(400);
    expect(preset.leaf_grams).toBe(4);
    expect(preset.vessel).toBe("teapot");
  });

  it("uses cold water and long steeps for cold brew", () => {
    const preset = presetFor("green", "cold");
    expect(preset.water_temp_c).toBeLessThan(10);
    expect(preset.steeps[0]).toBe(8 * 3600);
  });

  it("uses the kind's temperature for grandpa style", () => {
    expect(presetFor("green", "grandpa").water_temp_c).toBe(80);
    expect(presetFor("green", "grandpa").vessel).toBe("glass");
  });

  it("falls back for unknown kinds and methods", () => {
    expect(presetFor("coffee", "gongfu")).toEqual(presetFor("other", "gongfu"));
    expect(presetFor("green", "teleport").vessel).toBe("gaiwan");
  });

  it("covers every kind and method with valid values", () => {
    for (const kind of TEA_KINDS) {
      for (const method of METHODS) {
        const p = presetFor(kind, method);
        expect(p.water_temp_c).toBeGreaterThanOrEqual(1);
        expect(p.water_temp_c).toBeLessThanOrEqual(100);
        expect(p.leaf_grams).toBeGreaterThan(0);
        expect(p.steeps.length).toBeGreaterThan(0);
      }
    }
  });

  it("returns a copy of the steeps", () => {
    presetFor("green", "gongfu").steeps.push(999);
    expect(presetFor("green", "gongfu").steeps).not.toContain(999);
  });
});

describe("planFromSession", () => {
  it("copies parameters and infusion times", () => {
    const plan = planFromSession({
      tea: 3,
      method: "kyusu",
      vessel: "kyusu",
      leaf_grams: "5.5",
      water_ml: 180,
      water_temp_c: 70,
      water_note: "soft",
      infusions: [{ seconds: 60 }, { seconds: 10 }],
    });
    expect(plan).toEqual({
      tea: 3,
      method: "kyusu",
      vessel: "kyusu",
      leaf_grams: 5.5,
      water_ml: 180,
      water_temp_c: 70,
      water_note: "soft",
      steeps: [60, 10],
    });
  });

  it("handles sessions without infusions", () => {
    expect(planFromSession({ leaf_grams: "1", infusions: undefined }).steeps).toEqual([]);
  });
});

describe("suggestedSeconds", () => {
  it("follows the plan", () => {
    expect(suggestedSeconds([10, 15, 25], 0)).toBe(10);
    expect(suggestedSeconds([10, 15, 25], 2)).toBe(25);
  });

  it("extends past the plan by the last step", () => {
    expect(suggestedSeconds([10, 15, 25], 3)).toBe(35);
    expect(suggestedSeconds([10, 15, 25], 4)).toBe(45);
  });

  it("grows by at least 5 seconds", () => {
    expect(suggestedSeconds([20, 15], 2)).toBe(20);
    expect(suggestedSeconds([30], 1)).toBe(35);
  });

  it("defaults to 30 seconds without a plan", () => {
    expect(suggestedSeconds([], 0)).toBe(30);
    expect(suggestedSeconds(undefined, 3)).toBe(30);
  });
});
