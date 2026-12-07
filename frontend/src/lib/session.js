import { DIMENSIONS } from "./constants";

export const EMPTY_TASTING = {
  rating: null,
  ...Object.fromEntries(DIMENSIONS.map((d) => [d, null])),
  flavor_tags: [],
  notes: "",
};

/** Build the API payload for a brew session from form state. */
export function sessionPayload({ params, tasting, infusions, brewedAt }) {
  const payload = {
    tea: params.tea,
    method: params.method,
    vessel: params.vessel,
    leaf_grams: Number(params.leaf_grams).toFixed(1),
    water_ml: Number(params.water_ml),
    water_temp_c: Number(params.water_temp_c),
    water_note: (params.water_note ?? "").trim(),
    rating: tasting.rating ?? null,
    flavor_tags: tasting.flavor_tags ?? [],
    notes: tasting.notes ?? "",
    infusions: infusions.map((i) => ({
      seconds: Number(i.seconds),
      rating: i.rating ?? null,
      note: (i.note ?? "").trim(),
    })),
  };
  for (const dimension of DIMENSIONS) payload[dimension] = tasting[dimension] ?? null;
  if (brewedAt) payload.brewed_at = brewedAt;
  return payload;
}

/** Client-side checks that mirror the API, returning { field: message-key }. */
export function validateParams(params) {
  const errors = {};
  if (!params.tea) errors.tea = "common.required";
  const grams = Number(params.leaf_grams);
  if (params.leaf_grams === "" || !(grams >= 0.1 && grams <= 500)) errors.leaf_grams = "common.invalid";
  const ml = Number(params.water_ml);
  if (params.water_ml === "" || !(ml >= 10 && ml <= 5000)) errors.water_ml = "common.invalid";
  const temp = Number(params.water_temp_c);
  if (params.water_temp_c === "" || !(temp >= 1 && temp <= 100)) errors.water_temp_c = "common.invalid";
  return errors;
}

export function splitSession(session) {
  const params = {
    tea: session.tea,
    method: session.method,
    vessel: session.vessel,
    leaf_grams: Number(session.leaf_grams),
    water_ml: session.water_ml,
    water_temp_c: session.water_temp_c,
    water_note: session.water_note ?? "",
  };
  const tasting = {
    rating: session.rating,
    ...Object.fromEntries(DIMENSIONS.map((d) => [d, session[d]])),
    flavor_tags: session.flavor_tags ?? [],
    notes: session.notes ?? "",
  };
  const infusions = (session.infusions ?? []).map((i) => ({ seconds: i.seconds, rating: i.rating, note: i.note ?? "" }));
  return { params, tasting, infusions };
}
