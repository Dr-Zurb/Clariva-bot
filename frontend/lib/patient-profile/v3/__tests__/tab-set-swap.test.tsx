/**
 * prescribe-pad — `TabSetSwapProvider`: true in the render that swaps the
 * visit's tab set (the Rx pad | SOAP switch), false once it has been drawn.
 */

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TabSetSwapProvider, useTabSetSwapping } from "@/lib/patient-profile/v3/tab-set-swap";

const seenAtMount: boolean[] = [];

function Probe() {
  const swapping = useTabSetSwapping();
  return <div data-testid="probe">{String(swapping)}</div>;
}

function MountRecorder() {
  const swapping = useTabSetSwapping();
  // Recorded on the first render only, as a pane reads it when it mounts.
  if (seenAtMount.length === 0) seenAtMount.push(swapping);
  return null;
}

describe("TabSetSwapProvider", () => {
  it("is false on first draw", () => {
    render(
      <TabSetSwapProvider swapKey="soap-layout">
        <Probe />
      </TabSetSwapProvider>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("false");
  });

  it("is true for a pane mounted by the swap, then false again", async () => {
    seenAtMount.length = 0;
    const { rerender } = render(
      <TabSetSwapProvider swapKey="soap-layout">
        <Probe />
      </TabSetSwapProvider>,
    );
    rerender(
      <TabSetSwapProvider swapKey="rx-pad-layout">
        <Probe />
        <MountRecorder />
      </TabSetSwapProvider>,
    );
    expect(seenAtMount).toEqual([true]);
    await waitFor(() => expect(screen.getByTestId("probe")).toHaveTextContent("false"));
  });
});
