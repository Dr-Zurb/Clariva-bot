import { describe, expect, it } from "vitest";

import { haloSenseSheetKey } from "@/lib/liora/sheet-page";

describe("Halo Sense sheet page", () => {
  it("reports a thoughts card as the idea page and a making or ready card as the making card", () => {
    expect(haloSenseSheetKey("thoughts")).toBe("/dashboard/social/idea");
    expect(haloSenseSheetKey("making")).toBe("/dashboard/social/making");
    expect(haloSenseSheetKey("ready")).toBe("/dashboard/social/making");
    expect(haloSenseSheetKey("chosen")).toBeNull();
    expect(haloSenseSheetKey(null)).toBeNull();
  });
});
