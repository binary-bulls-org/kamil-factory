/**
 * Sensible starting points for each tea kind and brewing method.
 * grams: leaf per 100 ml; steeps: suggested seconds for the first infusions.
 */

const GONGFU = {
  green: { temp: 80, grams: 4, steeps: [15, 15, 25, 35, 50] },
  white: { temp: 90, grams: 5, steeps: [20, 15, 20, 30, 45, 60] },
  yellow: { temp: 80, grams: 4, steeps: [20, 20, 30, 45, 60] },
  oolong: { temp: 95, grams: 6, steeps: [20, 15, 20, 25, 35, 50, 70] },
  red: { temp: 90, grams: 5, steeps: [10, 10, 15, 20, 30, 45] },
  dark: { temp: 100, grams: 6, steeps: [10, 8, 10, 15, 20, 30, 45, 60] },
  herbal: { temp: 100, grams: 3, steeps: [60, 90, 120] },
  other: { temp: 90, grams: 5, steeps: [15, 20, 30, 45] },
};

const WESTERN = {
  green: { temp: 80, grams: 1, steeps: [120, 180] },
  white: { temp: 85, grams: 1.5, steeps: [180, 240] },
  yellow: { temp: 80, grams: 1, steeps: [150, 210] },
  oolong: { temp: 95, grams: 1.2, steeps: [180, 240] },
  red: { temp: 95, grams: 1, steeps: [180, 240] },
  dark: { temp: 100, grams: 1, steeps: [180, 300] },
  herbal: { temp: 100, grams: 1, steeps: [300] },
  other: { temp: 90, grams: 1, steeps: [180] },
};

const KYUSU = {
  green: { temp: 70, grams: 5, steeps: [60, 10, 30, 60] },
  white: { temp: 80, grams: 4, steeps: [60, 30, 60] },
  yellow: { temp: 75, grams: 4, steeps: [60, 30, 60] },
  oolong: { temp: 90, grams: 4, steeps: [60, 40, 60, 90] },
  red: { temp: 90, grams: 4, steeps: [60, 45, 75] },
  dark: { temp: 95, grams: 4, steeps: [45, 40, 60, 90] },
  herbal: { temp: 95, grams: 3, steeps: [120, 180] },
  other: { temp: 85, grams: 4, steeps: [60, 45, 75] },
};

const VESSEL_FOR_METHOD = {
  gongfu: "gaiwan",
  western: "teapot",
  kyusu: "kyusu",
  grandpa: "glass",
  cold: "teapot",
};

const VOLUME_FOR_METHOD = {
  gongfu: 100,
  western: 400,
  kyusu: 200,
  grandpa: 300,
  cold: 750,
};

export function presetFor(kind = "other", method = "gongfu") {
  const water_ml = VOLUME_FOR_METHOD[method] ?? 100;
  const vessel = VESSEL_FOR_METHOD[method] ?? "gaiwan";
  let base;
  if (method === "cold") {
    base = { temp: 4, grams: 1, steeps: [8 * 3600] };
  } else if (method === "grandpa") {
    const temp = (GONGFU[kind] ?? GONGFU.other).temp;
    base = { temp, grams: 1, steeps: [300] };
  } else {
    const table = method === "western" ? WESTERN : method === "kyusu" ? KYUSU : GONGFU;
    base = table[kind] ?? table.other;
  }
  return {
    vessel,
    water_ml,
    water_temp_c: base.temp,
    leaf_grams: Math.round((base.grams * water_ml) / 10) / 10,
    steeps: [...base.steeps],
  };
}

/** Parameters and plan for brewing again exactly like a past session. */
export function planFromSession(session) {
  return {
    tea: session.tea,
    method: session.method,
    vessel: session.vessel,
    leaf_grams: Number(session.leaf_grams),
    water_ml: session.water_ml,
    water_temp_c: session.water_temp_c,
    water_note: session.water_note ?? "",
    steeps: (session.infusions ?? []).map((i) => i.seconds),
  };
}

/**
 * Suggested time for infusion number `index` (0-based).
 * Past the end of the plan, keep growing by the last step (at least 5 s).
 */
export function suggestedSeconds(steeps, index) {
  if (!steeps || steeps.length === 0) return 30;
  if (index < steeps.length) return steeps[index];
  const last = steeps[steeps.length - 1];
  const previous = steeps.length > 1 ? steeps[steeps.length - 2] : last;
  const step = Math.max(5, last - previous);
  return last + step * (index - steeps.length + 1);
}
