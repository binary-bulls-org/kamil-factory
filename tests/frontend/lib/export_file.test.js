import { describe, expect, it } from "vitest";

import { defaultExportName, ensureCsvName } from "@/lib/exportFile";

describe("ensureCsvName", () => {
  it("appends .csv when missing", () => {
    expect(ensureCsvName("my brews")).toBe("my brews.csv");
  });

  it("does not add the extension twice, case-insensitively", () => {
    expect(ensureCsvName("x.csv")).toBe("x.csv");
    expect(ensureCsvName("x.CSV")).toBe("x.CSV");
  });

  it("trims and falls back to the default name when empty", () => {
    expect(ensureCsvName("  tea  ")).toBe("tea.csv");
    expect(ensureCsvName("   ")).toMatch(/^czarka-journal-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});

describe("defaultExportName", () => {
  it("contains the date", () => {
    expect(defaultExportName(new Date(2026, 11, 5))).toBe("czarka-journal-2026-12-05.csv");
  });
});
