import { afterEach, describe, expect, it } from "vitest";

import { isClinicalAiEnabled } from "./enabled";

describe("isClinicalAiEnabled", () => {
  const previous = process.env.NEXT_PUBLIC_CLINICAL_AI_ENABLED;

  afterEach(() => {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_CLINICAL_AI_ENABLED;
    else process.env.NEXT_PUBLIC_CLINICAL_AI_ENABLED = previous;
  });

  it("stays off unless the flag is exactly true", () => {
    delete process.env.NEXT_PUBLIC_CLINICAL_AI_ENABLED;
    expect(isClinicalAiEnabled()).toBe(false);
    process.env.NEXT_PUBLIC_CLINICAL_AI_ENABLED = "1";
    expect(isClinicalAiEnabled()).toBe(false);
    process.env.NEXT_PUBLIC_CLINICAL_AI_ENABLED = "true";
    expect(isClinicalAiEnabled()).toBe(true);
  });
});
