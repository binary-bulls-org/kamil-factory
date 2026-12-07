import { describe, expect, it } from "vitest";

import { EMPTY_TASTING, sessionPayload, splitSession, validateParams } from "@/lib/session";
import { loadJSON, removeKey, saveJSON } from "@/lib/storage";

import { makeSession } from "../utils";

const PARAMS = { tea: 2, method: "gongfu", vessel: "gaiwan", leaf_grams: 5, water_ml: 100, water_temp_c: 95, water_note: "  spring " };

describe("sessionPayload", () => {
  it("builds the API payload", () => {
    const payload = sessionPayload({
      params: PARAMS,
      tasting: { ...EMPTY_TASTING, rating: 8, aroma: 7, flavor_tags: ["floral"], notes: "nice" },
      infusions: [{ seconds: "15", rating: null, note: " a " }],
    });
    expect(payload).toEqual({
      tea: 2,
      method: "gongfu",
      vessel: "gaiwan",
      leaf_grams: "5.0",
      water_ml: 100,
      water_temp_c: 95,
      water_note: "spring",
      rating: 8,
      aroma: 7,
      body: null,
      sweetness: null,
      bitterness: null,
      astringency: null,
      aftertaste: null,
      flavor_tags: ["floral"],
      notes: "nice",
      infusions: [{ seconds: 15, rating: null, note: "a" }],
    });
    expect(payload).not.toHaveProperty("brewed_at");
  });

  it("includes the date when given", () => {
    const payload = sessionPayload({ params: PARAMS, tasting: EMPTY_TASTING, infusions: [], brewedAt: "2026-01-01T00:00:00Z" });
    expect(payload.brewed_at).toBe("2026-01-01T00:00:00Z");
  });
});

describe("validateParams", () => {
  it("accepts valid parameters", () => {
    expect(validateParams(PARAMS)).toEqual({});
  });

  it("flags missing tea and out-of-range numbers", () => {
    expect(validateParams({ ...PARAMS, tea: null, leaf_grams: 0, water_ml: "", water_temp_c: 120 })).toEqual({
      tea: "common.required",
      leaf_grams: "common.invalid",
      water_ml: "common.invalid",
      water_temp_c: "common.invalid",
    });
  });
});

describe("splitSession", () => {
  it("is the inverse of the payload", () => {
    const session = makeSession();
    const { params, tasting, infusions } = splitSession(session);
    expect(params).toMatchObject({ tea: 2, leaf_grams: 6, vessel: "yixing", water_note: "spring" });
    expect(tasting).toMatchObject({ rating: 8, aroma: 9, body: null, flavor_tags: ["roasted", "floral"] });
    expect(infusions).toEqual([
      { seconds: 15, rating: 7, note: "" },
      { seconds: 20, rating: 9, note: "peak" },
    ]);
    const payload = sessionPayload({ params, tasting, infusions });
    expect(payload.leaf_grams).toBe("6.0");
    expect(payload.notes).toBe("Deep and long.");
  });
});

describe("storage", () => {
  it("saves, loads and removes JSON", () => {
    saveJSON("k", { a: 1 });
    expect(loadJSON("k")).toEqual({ a: 1 });
    removeKey("k");
    expect(loadJSON("k", "fallback")).toBe("fallback");
  });

  it("survives broken JSON", () => {
    window.localStorage.setItem("bad", "{oops");
    expect(loadJSON("bad", 1)).toBe(1);
  });
});
