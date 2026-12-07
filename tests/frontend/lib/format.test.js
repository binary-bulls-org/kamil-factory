import { describe, expect, it } from "vitest";

import { numeral } from "@/lib/constants";
import {
  formatClock,
  formatDate,
  formatDuration,
  formatRatio,
  fromLocalInput,
  monthKey,
  toLocalInput,
} from "@/lib/format";

describe("formatting", () => {
  it("formats a clock", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(9)).toBe("0:09");
    expect(formatClock(75)).toBe("1:15");
    expect(formatClock(3661)).toBe("1:01:01");
    expect(formatClock(-4)).toBe("0:00");
  });

  it("formats durations", () => {
    expect(formatDuration(45)).toBe("45 s");
    expect(formatDuration(60)).toBe("1 min");
    expect(formatDuration(90)).toBe("1 min 30 s");
    expect(formatDuration(7200)).toBe("2 h");
    expect(formatDuration(28800 + 65)).toBe("8 h 1 min 5 s");
  });

  it("formats the leaf-to-water ratio", () => {
    expect(formatRatio("5.0", 100)).toBe("1:20");
    expect(formatRatio(7, 100)).toBe("1:14");
    expect(formatRatio(0, 100)).toBe("—");
    expect(formatRatio("", 100)).toBe("—");
  });

  it("formats dates per locale", () => {
    expect(formatDate("2026-12-03T12:00:00Z", "en-GB")).toBe("3 December 2026");
    expect(formatDate("2026-12-03T12:00:00Z", "pl-PL")).toBe("3 grudnia 2026");
    expect(formatDate(null, "pl-PL")).toBe("");
  });

  it("builds month keys", () => {
    expect(monthKey("2026-03-15T12:00:00")).toBe("2026-03");
  });

  it("round-trips datetime-local values", () => {
    const iso = "2026-05-04T10:30:00.000Z";
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(toLocalInput()).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  });
});

describe("numeral", () => {
  it("writes traditional numerals", () => {
    expect([1, 2, 3, 10].map(numeral)).toEqual(["一", "二", "三", "十"]);
    expect(numeral(11)).toBe("十一");
    expect(numeral(20)).toBe("二十");
    expect(numeral(34)).toBe("三十四");
    expect(numeral(0)).toBe("0");
    expect(numeral(150)).toBe("150");
  });
});
