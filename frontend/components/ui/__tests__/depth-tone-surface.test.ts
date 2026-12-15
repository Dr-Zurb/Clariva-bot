import { describe, expect, it } from "vitest";
import {
  DEPTH_TONE_RAIL_BY_FAMILY,
  resolveDepthToneRail,
  resolveSoapNestedStatusDotClass,
  resolveSubjectiveSubsectionStatusDotClass,
} from "@/components/cockpit/rx/sections/section-chrome";
import {
  DEPTH_TONE_RAIL,
  DEPTH_TONE_RECESSED_SURFACE,
  DEPTH_TONE_RAISED_SURFACE,
  resolveDepthToneSurface,
  resolveStickyPinShadowClass,
} from "@/components/ui/sticky-stack";

describe("resolveDepthToneSurface", () => {
  it("returns inactive when depth is null", () => {
    expect(resolveDepthToneSurface(null)).toEqual({
      active: false,
      depth: null,
      recessed: false,
      surface: undefined,
      rail: undefined,
    });
  });

  it("alternates recessed and raised by depth", () => {
    expect(resolveDepthToneSurface(0).surface).toBe(DEPTH_TONE_RECESSED_SURFACE);
    expect(resolveDepthToneSurface(0).recessed).toBe(true);
    expect(resolveDepthToneSurface(1).surface).toBe(DEPTH_TONE_RAISED_SURFACE);
    expect(resolveDepthToneSurface(1).recessed).toBe(false);
    expect(resolveDepthToneSurface(2).surface).toBe(DEPTH_TONE_RECESSED_SURFACE);
  });

  it("omits rail at depth 0 by default", () => {
    expect(resolveDepthToneSurface(0).rail).toBeUndefined();
    expect(resolveDepthToneSurface(1).rail).toBe(DEPTH_TONE_RAIL);
  });

  it("shows rail at depth 0 when railMinDepth is 0", () => {
    expect(resolveDepthToneSurface(0, { railMinDepth: 0 }).rail).toBe(DEPTH_TONE_RAIL);
  });

  it("uses each SOAP family's own rail, and the neutral rail outside them", () => {
    for (const family of ["subjective", "objective", "assessment", "plan"] as const) {
      expect(DEPTH_TONE_RAIL_BY_FAMILY[family]).toContain(`border-l-soap-${family}`);
      expect(resolveDepthToneRail(family)).toBe(DEPTH_TONE_RAIL_BY_FAMILY[family]);
      expect(resolveDepthToneSurface(1, { tabFamily: family }).rail).toBe(
        DEPTH_TONE_RAIL_BY_FAMILY[family],
      );
    }
    expect(resolveDepthToneRail(null)).toBe(DEPTH_TONE_RAIL);
  });
});

describe("resolveSoapNestedStatusDotClass", () => {
  it("uses solid circles for L2 cluster cards", () => {
    expect(resolveSoapNestedStatusDotClass("subjective", false, "cluster")).toContain(
      "rounded-full",
    );
    expect(resolveSoapNestedStatusDotClass("objective", true, "cluster")).toContain("bg-soap-objective");
    expect(resolveSubjectiveSubsectionStatusDotClass(true, "cluster")).toContain("bg-soap-subjective");
  });

  it("uses rounded squares for L3+ leaf cards", () => {
    expect(resolveSoapNestedStatusDotClass("objective", false, "leaf")).toContain("rounded-sm");
    expect(resolveSoapNestedStatusDotClass("objective", true, "leaf")).toContain("bg-soap-objective");
    expect(resolveSubjectiveSubsectionStatusDotClass(true, "leaf")).toContain("bg-soap-subjective");
  });
});

describe("resolveStickyPinShadowClass", () => {
  it("ramps shadow with stack depth", () => {
    expect(resolveStickyPinShadowClass(1)).toBe("shadow-sm");
    expect(resolveStickyPinShadowClass(2)).toBe("shadow-md");
    expect(resolveStickyPinShadowClass(3)).toBe("shadow-lg");
  });
});
