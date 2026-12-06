import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  isPrescribePageOnScreen,
  setPrescribePageOnScreen,
  usePrescribePageOnScreen,
} from "@/lib/cockpit/prescribe-page-on-screen";

afterEach(() => setPrescribePageOnScreen(false));

describe("prescribe-page-on-screen (pad-12)", () => {
  it("starts false (SOAP) and follows what the shell publishes", () => {
    expect(isPrescribePageOnScreen()).toBe(false);
    const { result } = renderHook(() => usePrescribePageOnScreen());
    expect(result.current).toBe(false);
    act(() => setPrescribePageOnScreen(true));
    expect(result.current).toBe(true);
    expect(isPrescribePageOnScreen()).toBe(true);
    act(() => setPrescribePageOnScreen(false));
    expect(result.current).toBe(false);
  });
});
