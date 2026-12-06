import type { ReactElement } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  RxFormProvider,
  createEmptyRxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import ObjectivePane from "@/components/patient-profile/panes/ObjectivePane";
import { TabSetSwapProvider } from "@/lib/patient-profile/v3/tab-set-swap";

const prescriptionIdRef = { current: null as string | null };

function renderWithRxForm(ui: ReactElement) {
  // The section's vitals read through React Query (added after these tests).
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="test-token"
      entryMode="structured"
      initialFields={createEmptyRxFormFields()}
      autosaveEnabled={false}
      prescriptionIdRef={prescriptionIdRef}
      onPrescriptionCreated={() => {}}
    >
      {ui}
    </RxFormProvider>,
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    },
  );
}

describe("ObjectivePane", () => {
  it("renders the Objective section inside RxFormProvider", async () => {
    renderWithRxForm(<ObjectivePane hideHeader />);
    // The content mounts one frame after the pane (a quick tab add). The old
    // free-text exam fields this test also looked for were removed from the
    // section earlier; the section's own tests cover what it holds now.
    await waitFor(() => expect(screen.getByLabelText("Objective")).toBeInTheDocument());
  });

  it("paints a placeholder first on a tab add, then the content", async () => {
    renderWithRxForm(<ObjectivePane hideHeader />);
    expect(screen.getByTestId("objective-pane-mount-skeleton")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Objective")).toBeInTheDocument());
    expect(screen.queryByTestId("objective-pane-mount-skeleton")).not.toBeInTheDocument();
  });

  it("draws the content at once, with no placeholder, when the Rx pad | SOAP switch swaps the tabs (prescribe-pad)", () => {
    // A swap is a change of the provider's key while it stays mounted.
    const { rerender } = renderWithRxForm(
      <TabSetSwapProvider swapKey="prescribe-layout">{null}</TabSetSwapProvider>,
    );
    rerender(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={createEmptyRxFormFields()}
        autosaveEnabled={false}
        prescriptionIdRef={prescriptionIdRef}
        onPrescriptionCreated={() => {}}
      >
        <TabSetSwapProvider swapKey="soap-layout">
          <ObjectivePane hideHeader />
        </TabSetSwapProvider>
      </RxFormProvider>,
    );
    expect(screen.queryByTestId("objective-pane-mount-skeleton")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Objective")).toBeInTheDocument();
  });

  it("omits the section H2 when hideHeader is true", () => {
    renderWithRxForm(<ObjectivePane hideHeader />);
    expect(screen.queryByRole("heading", { name: "Objective" })).not.toBeInTheDocument();
  });
});
