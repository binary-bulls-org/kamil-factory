import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { DIMENSIONS, FLAVOR_TAGS, METHODS, TEA_KINDS, VESSELS } from "@/lib/constants";
import en from "@/i18n/en";
import { makeTranslator } from "@/i18n/I18nProvider";
import pl from "@/i18n/pl";

const isPlural = (node) => node && typeof node === "object" && "other" in node && typeof node.other === "string";

function leafKeys(node, prefix = "") {
  return Object.entries(node).flatMap(([key, value]) => {
    const full = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string" || isPlural(value)) return [full];
    return leafKeys(value, full);
  });
}

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(jsx?|tsx?)$/.test(entry.name) ? [full] : [];
  });
}

describe("dictionaries", () => {
  it("Polish and English have exactly the same keys", () => {
    expect(leafKeys(pl).sort()).toEqual(leafKeys(en).sort());
  });

  it("translate every choice the API knows", () => {
    for (const dict of [pl, en]) {
      for (const kind of TEA_KINDS) expect(dict.kinds[kind]).toBeTruthy();
      for (const method of METHODS) expect(dict.methods[method]).toBeTruthy();
      for (const vessel of VESSELS) expect(dict.vessels[vessel]).toBeTruthy();
      for (const dimension of DIMENSIONS) expect(dict.dimensions[dimension]).toBeTruthy();
      for (const tag of FLAVOR_TAGS) expect(dict.tags[tag]).toBeTruthy();
    }
  });

  it("every literal key used in the source exists", () => {
    const srcDir = path.resolve(__dirname, "../../../frontend/src");
    const keys = new Set(leafKeys(pl));
    const missing = [];
    for (const file of sourceFiles(srcDir)) {
      const text = fs.readFileSync(file, "utf8");
      for (const match of text.matchAll(/\bt\(\s*"([a-zA-Z_.]+)"/g)) {
        if (!keys.has(match[1])) missing.push(`${path.basename(file)}: ${match[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("dynamic key families used in templates exist", () => {
    for (const key of ["morning", "afternoon", "evening"]) expect(pl.home[key]).toBeTruthy();
    for (const step of ["setup", "steep", "taste"]) expect(en.brew.steps[step]).toBeTruthy();
    for (const f of ["brew", "rate", "replay"]) {
      expect(pl.login.features[`${f}Title`]).toBeTruthy();
      expect(en.login.features[`${f}Text`]).toBeTruthy();
    }
  });
});

describe("translator", () => {
  it("looks up nested keys and interpolates", () => {
    const t = makeTranslator("en");
    expect(t("nav.shelf")).toBe("Shelf");
    expect(t("brew.infusion", { n: 3 })).toBe("Infusion 3");
    expect(t("brew.infusion")).toBe("Infusion {n}");
  });

  it("returns the key when missing", () => {
    expect(makeTranslator("pl")("does.not.exist")).toBe("does.not.exist");
  });

  it("uses Polish plural forms", () => {
    const t = makeTranslator("pl");
    expect(t("plural.sessions", { count: 1 })).toBe("1 parzenie");
    expect(t("plural.sessions", { count: 3 })).toBe("3 parzenia");
    expect(t("plural.sessions", { count: 5 })).toBe("5 parzeń");
    expect(t("plural.sessions", { count: 22 })).toBe("22 parzenia");
    expect(t("plural.sessions", { count: 12 })).toBe("12 parzeń");
  });

  it("uses English plural forms", () => {
    const t = makeTranslator("en");
    expect(t("plural.infusions", { count: 1 })).toBe("1 infusion");
    expect(t("plural.infusions", { count: 4 })).toBe("4 infusions");
  });

  it("falls back to Polish for unknown languages", () => {
    expect(makeTranslator("de")("nav.shelf")).toBe("Półka");
  });
});
