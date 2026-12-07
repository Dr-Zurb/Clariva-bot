/**
 * prescribe-pad pad-12: in Prescribe mode the describe box's flash lights the
 * Prescribe tab, since the SOAP tab it names is not on screen.
 */
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import {
  DestinationFlashProvider,
  useDestinationFlash,
} from "@/lib/patient-profile/v3/destination-flash";

function wrap(resolvePaneId?: (id: string) => string) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <DestinationFlashProvider resolvePaneId={resolvePaneId}>
        {children}
      </DestinationFlashProvider>
    );
  };
}

describe("DestinationFlashProvider", () => {
  it("flashes the requested panes when no mapping is given (SOAP)", () => {
    const { result } = renderHook(() => useDestinationFlash(), { wrapper: wrap() });
    act(() => result.current.flashPanes(["subjective", "plan"]));
    expect(Array.from(result.current.flashingPaneIds).sort()).toEqual([
      "plan",
      "subjective",
    ]);
  });

  it("maps SOAP panes to the Prescribe tab once, through resolvePaneId", () => {
    const soap = new Set(["subjective", "objective", "assessment", "plan"]);
    const { result } = renderHook(() => useDestinationFlash(), {
      wrapper: wrap((id) => (soap.has(id) ? "prescribe" : id)),
    });
    act(() => result.current.flashPanes(["subjective", "plan", "summary"]));
    expect(Array.from(result.current.flashingPaneIds).sort()).toEqual([
      "prescribe",
      "summary",
    ]);
  });
});
