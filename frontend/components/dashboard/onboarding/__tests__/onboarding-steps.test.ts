import { describe, expect, it } from "vitest";

import type { OnboardingStatus } from "@/lib/api";
import {
  buildGoLiveChecklist,
  isGoLiveComplete,
  remainingGoLiveSteps,
} from "../onboarding-steps";

const incompleteSetup: OnboardingStatus = {
  instagramConnected: false,
  instagramRequired: true,
  practiceInfoSet: true,
  pricingSet: false,
  availabilitySet: false,
  complete: false,
};

const completeSetup: OnboardingStatus = {
  instagramConnected: true,
  instagramRequired: true,
  practiceInfoSet: true,
  pricingSet: true,
  availabilitySet: true,
  complete: true,
};

const clinicReady: OnboardingStatus = {
  instagramConnected: false,
  instagramRequired: false,
  practiceInfoSet: true,
  pricingSet: true,
  availabilitySet: true,
  complete: true,
};

describe("buildGoLiveChecklist", () => {
  it("leaves Connect socials out on a plan without Social", () => {
    const clinic = { ...clinicReady, socialInPlan: false };
    const ids = buildGoLiveChecklist(clinic, "verified").map((step) => step.id);
    expect(ids).not.toContain("instagram");
    expect(ids).toContain("availability");
    expect(isGoLiveComplete(clinic, "verified")).toBe(true);
  });

  it("puts Get verified first, then the four setup steps", () => {
    const steps = buildGoLiveChecklist(incompleteSetup, "unverified");
    expect(steps.map((s) => s.id)).toEqual([
      "verify",
      "recording_attestation",
      "instagram",
      "practice",
      "pricing",
      "availability",
    ]);
    expect(steps[0]?.href).toBe("/dashboard/get-verified");
    expect(steps[0]?.cta).toBe("Get verified");
    expect(steps[0]?.done).toBe(false);
  });

  // browser-recording bvr-06
  it("leaves out the recording terms step when consults are not recorded", () => {
    const steps = buildGoLiveChecklist(incompleteSetup, "unverified", undefined, true);
    expect(steps.map((s) => s.id)).not.toContain("recording_attestation");
    expect(steps[0]?.id).toBe("verify");
  });

  it("marks verify done only when status is verified", () => {
    expect(buildGoLiveChecklist(incompleteSetup, "verified")[0]?.done).toBe(
      true
    );
    expect(
      buildGoLiveChecklist(incompleteSetup, "pending_review")[0]?.done
    ).toBe(false);
    expect(
      buildGoLiveChecklist(incompleteSetup, "pending_review")[0]?.statusLabel
    ).toBe("Under review");
  });

  it("uses Update documents / Fix & resubmit CTAs for review outcomes", () => {
    expect(
      buildGoLiveChecklist(incompleteSetup, "changes_requested")[0]?.cta
    ).toBe("Update documents");
    expect(buildGoLiveChecklist(incompleteSetup, "rejected")[0]?.cta).toBe(
      "Fix & resubmit"
    );
  });

  it("does not hijack Instagram href when unverified", () => {
    const ig = buildGoLiveChecklist(incompleteSetup, "unverified").find(
      (s) => s.id === "instagram"
    );
    expect(ig?.href).toBe("/dashboard/settings/integrations");
    expect(ig?.cta).toBe("Connect socials");
  });
});

describe("remainingGoLiveSteps / isGoLiveComplete", () => {
  it("counts verify among remaining when unverified", () => {
    const remaining = remainingGoLiveSteps(completeSetup, "unverified");
    expect(remaining.map((s) => s.id)).toEqual([
      "verify",
      "recording_attestation",
    ]);
  });

  it("is complete only when setup complete AND verified", () => {
    expect(isGoLiveComplete(completeSetup, "verified")).toBe(true);
    expect(isGoLiveComplete(completeSetup, "unverified")).toBe(false);
    expect(isGoLiveComplete(incompleteSetup, "verified")).toBe(false);
  });

  it("keeps Instagram visible but not remaining when Not yet", () => {
    const ig = buildGoLiveChecklist(clinicReady, "verified").find(
      (s) => s.id === "instagram",
    );
    expect(ig?.optional).toBe(true);
    expect(ig?.done).toBe(false);
    expect(ig?.title).toBe("Connect socials (optional)");
    expect(
      remainingGoLiveSteps(clinicReady, "verified").map((s) => s.id),
    ).toEqual(["recording_attestation"]);
    expect(isGoLiveComplete(clinicReady, "verified")).toBe(true);
  });
});
