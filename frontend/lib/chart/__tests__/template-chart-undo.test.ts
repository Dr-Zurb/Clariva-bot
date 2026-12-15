import { afterEach, describe, expect, it, vi } from "vitest";
import {
  chartEditsSaved,
  splitChartRows,
  tellLeftOnChart,
  trackChartEdit,
} from "@/lib/chart/template-chart-undo";

const row = (id: string, over: object = {}) => ({
  id,
  condition: `Dummy ${id}`,
  note: null as string | null,
  updated_at: "2026-01-01",
  ...over,
});

afterEach(() => vi.restoreAllMocks());

describe("splitChartRows (TPL-D1)", () => {
  it("keeps apart the rows the doctor has changed, and skips those already gone", () => {
    const changed = row("b", { note: "written since" });
    const { untouched, changed: left } = splitChartRows(
      [row("a"), row("b"), row("c")],
      [row("a"), changed, row("older")],
    );
    expect(untouched.map(({ id }) => id)).toEqual(["a"]);
    expect(left).toEqual([changed]);
  });

  it("does not take a server date or a missing blank for a change", () => {
    const now = row("a", { updated_at: "2026-02-02", medications: [], code: null });
    expect(splitChartRows([row("a")], [now]).untouched).toEqual([now]);
  });

  it("keeps a row whose edit has only reached the other list", () => {
    const other = [row("a", { note: "written since" })];
    expect(splitChartRows([row("a"), row("b")], [row("a"), row("b")], other)).toEqual({
      untouched: [row("b")],
      changed: [row("a")],
    });
  });

  it("keeps a condition the doctor has put a medicine under", () => {
    const now = row("a", { medications: [{ id: "m" }] });
    expect(splitChartRows([row("a")], [now]).changed).toEqual([now]);
  });
});

describe("chartEditsSaved", () => {
  it("waits for an edit being saved, even one that fails", async () => {
    await chartEditsSaved();
    let fail = () => {};
    trackChartEdit(new Promise((_, reject) => (fail = () => reject(new Error("offline")))));
    const waited = vi.fn();
    const done = chartEditsSaved().then(waited);
    await Promise.resolve();
    expect(waited).not.toHaveBeenCalled();
    fail();
    await done;
    expect(waited).toHaveBeenCalledTimes(1);
  });
});

describe("tellLeftOnChart", () => {
  it("names what stayed, and says nothing when all of it came off", () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    tellLeftOnChart([]);
    expect(alert).not.toHaveBeenCalled();
    tellLeftOnChart(["Dummy a", "Dummy b"]);
    expect(alert).toHaveBeenCalledWith(expect.stringContaining("Dummy a, Dummy b"));
  });
});
