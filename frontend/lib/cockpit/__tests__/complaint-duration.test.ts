import { describe, expect, it } from "vitest";
import {
  durationChoices,
  formatDurationLabel,
  parseDuration,
  serializeDuration,
  splitDuration,
} from "@/lib/cockpit/complaint-duration";

describe("serializeDuration", () => {
  it("pluralises correctly", () => {
    expect(serializeDuration(1, "day")).toBe("1 day");
    expect(serializeDuration(3, "day")).toBe("3 days");
    expect(serializeDuration(2, "week")).toBe("2 weeks");
    expect(serializeDuration(1, "month")).toBe("1 month");
  });

  it("returns empty for non-positive values", () => {
    expect(serializeDuration(0, "day")).toBe("");
    expect(serializeDuration(-2, "day")).toBe("");
  });
});

describe("parseDuration", () => {
  it("parses canonical strings", () => {
    expect(parseDuration("3 days")).toEqual({ value: 3, unit: "day" });
    expect(parseDuration("1 week")).toEqual({ value: 1, unit: "week" });
  });

  it("parses common abbreviations", () => {
    expect(parseDuration("2d")).toEqual({ value: 2, unit: "day" });
    expect(parseDuration("6 hrs")).toEqual({ value: 6, unit: "hour" });
    expect(parseDuration("2wk")).toEqual({ value: 2, unit: "week" });
  });

  it("returns null for unparseable strings", () => {
    expect(parseDuration("Today")).toBeNull();
    expect(parseDuration(">1mo")).toBeNull();
    expect(parseDuration("since childhood")).toBeNull();
    expect(parseDuration("")).toBeNull();
    expect(parseDuration(null)).toBeNull();
  });
});

describe("durationChoices", () => {
  it("offers a bare number in every unit, days first", () => {
    expect(durationChoices("4")).toEqual([
      "4 days",
      "4 weeks",
      "4 months",
      "4 years",
      "4 hours",
    ]);
  });

  it("starts with the unit that was already there", () => {
    expect(durationChoices("4", "week").slice(0, 2)).toEqual(["4 weeks", "4 days"]);
  });

  it.each([
    ["1", "1 day"],
    ["2-3", "2-3 days"],
    ["2 - 3", "2-3 days"],
    ["1.5", "1.5 days"],
    ["10+", "10+ days"],
  ])("%s → %s", (typed, first) => {
    expect(durationChoices(typed)[0]).toBe(first);
  });

  it.each([
    ["3 w", "3 weeks"],
    ["3w", "3 weeks"],
    ["2 months", "2 months"],
    ["3 din", "3 days"],
    ["since morning", "Since morning"],
    ["subah se", "Since morning"],
    ["today", "Today"],
  ])("%s is clear: %s", (typed, expected) => {
    expect(durationChoices(typed)).toEqual([expected]);
  });

  it.each(["", "  ", "since marriage", "abc", "-"])("has nothing to offer for %j", (typed) => {
    expect(durationChoices(typed)).toEqual([]);
  });
});

describe("splitDuration", () => {
  it.each([
    ["3 days", { amount: "3", unit: "day" }],
    ["1 week", { amount: "1", unit: "week" }],
    ["2d", { amount: "2", unit: "day" }],
    ["2-3 days", { amount: "2-3", unit: "day" }],
    ["10+ years", { amount: "10+", unit: "year" }],
    ["Since morning", null],
    [null, null],
  ] as const)("%j", (saved, expected) => {
    expect(splitDuration(saved)).toEqual(expected);
  });
});

describe("formatDurationLabel", () => {
  it.each([
    ["3 days", "3 Days"],
    ["2d", "2 Days"],
    ["2-3 weeks", "2-3 Weeks"],
    ["Since morning", "Since morning"],
    ["since marriage", "since marriage"],
    ["", ""],
  ])("%j → %j", (saved, expected) => {
    expect(formatDurationLabel(saved)).toBe(expected);
  });
});
