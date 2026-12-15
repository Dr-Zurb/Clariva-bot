/** TPL-D1 in the real Plan section: medicines keep their rows, Undo takes the new ones off. */

import { useCallback, useRef, useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EMPTY_RX_MEDICINE,
  RxFormProvider,
  createEmptyRxFormFields,
  useRxForm,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { PrescriptionFormShellProvider } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { PlanSection } from "@/components/cockpit/rx/sections/PlanSection";
import type { RxFormProviderSetup } from "@/components/cockpit/rx/useRxFormProviderSetup";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { DoctorRxTemplate } from "@/types/rx-template";

const api = vi.hoisted(() => ({
  listRxTemplates: vi.fn(),
  recordRxTemplateUse: vi.fn(),
  searchDrugs: vi.fn(),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  ...api,
}));
vi.mock("@/components/cockpit/rx/plan/AdviceHandoutsStrip", () => ({
  AdviceHandoutsStrip: () => null,
}));

const TEMPLATES = [
  {
    id: "tpl-med",
    name: "Zebra set",
    scope: "medicines",
    medicines_json: [
      { medicineName: "Dummycillin", dosage: "500 mg" },
      { medicineName: "placebol", dosage: "5 mg" },
    ],
  },
  {
    id: "tpl-ref",
    name: "Zebra referral",
    scope: "referral",
    medicines_json: [],
    plan_json: { referralSpecialties: ["Cardiology"], referralUrgency: "Routine" },
  },
] as unknown as DoctorRxTemplate[];

let fields: RxFormFields;
function Note() {
  fields = useRxForm().state.fields;
  return null;
}

function Plan({ initialFields }: { initialFields: RxFormFields }) {
  const [medicineInstanceIds, setMedicineInstanceIds] = useState(
    initialFields.medicines.map((_, i) => `row-${i}`),
  );
  const nextId = useRef(0);
  const generateInstanceIds = useCallback(
    (count: number) => Array.from({ length: count }, () => `new-${(nextId.current += 1)}`),
    [],
  );
  return (
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <RxFormProvider
          appointmentId="appt-1"
          patientId="pat-1"
          token="test-token"
          entryMode="structured"
          initialFields={initialFields}
          autosaveEnabled={false}
          prescriptionIdRef={{ current: null }}
          onPrescriptionCreated={() => {}}
        >
          <PrescriptionFormShellProvider
            value={
              {
                planDefaults: {
                  sectionOrder: [],
                  sectionCollapsed: {},
                  sectionHidden: ["__show_all__"],
                },
                setPlanDefaults: () => {},
              } as unknown as RxFormProviderSetup
            }
          >
            <PlanSection
              heading={null}
              safetyLifted
              token="test-token"
              drugMasterIndex={new Map()}
              setDrugMasterIndex={() => {}}
              allergies={[]}
              ddiInteractions={[]}
              isAcked={() => false}
              onAcknowledge={() => {}}
              onAckDdi={() => {}}
              medicineInstanceIds={medicineInstanceIds}
              setMedicineInstanceIds={setMedicineInstanceIds}
              generateInstanceIds={generateInstanceIds}
            />
          </PrescriptionFormShellProvider>
          <Note />
        </RxFormProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

async function pick(input: HTMLElement) {
  await act(async () => {
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "zeb" } });
  });
  const row = await screen.findByRole("option", { name: /Template/ });
  await act(async () => {
    fireEvent.mouseDown(row);
    if (row.isConnected) fireEvent.click(row);
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  api.listRxTemplates.mockResolvedValue({ data: { templates: TEMPLATES } });
  api.recordRxTemplateUse.mockResolvedValue({});
  api.searchDrugs.mockResolvedValue({ data: { results: [] } });
  window.sessionStorage.clear();
});

describe("Plan section templates", () => {
  it("adds the missing medicines, leaves the one written, and Undo takes them off", async () => {
    const initialFields = {
      ...createEmptyRxFormFields(),
      medicines: [{ ...EMPTY_RX_MEDICINE, medicineName: "Placebol", dosage: "20 mg" }],
    };
    render(<Plan initialFields={initialFields} />);

    await pick(await screen.findByPlaceholderText(/^Add medicine/));
    const listed = () => fields.medicines.map((m) => [m.medicineName, m.dosage]);
    expect(listed()).toEqual([
      ["Dummycillin", "500 mg"],
      ["Placebol", "20 mg"],
    ]);
    expect(screen.getByTestId("template-notice-medicines")).toHaveTextContent(
      "Added 1 medicine from “Zebra set” · 1 already there, left as written · Undo",
    );

    await act(async () => fireEvent.click(screen.getByTestId("template-undo-medicines")));
    expect(listed()).toEqual([["Placebol", "20 mg"]]);
  });

  it("replaces the empty first row instead of leaving a gap", async () => {
    render(<Plan initialFields={createEmptyRxFormFields()} />);
    await pick(await screen.findByPlaceholderText(/^Add medicine/));
    expect(fields.medicines.map((m) => m.medicineName)).toEqual(["Dummycillin", "placebol"]);
  });

  it("adds a referral template from the specialty box and keeps the urgency written", async () => {
    render(
      <Plan initialFields={{ ...createEmptyRxFormFields(), referralUrgency: "Urgent" }} />,
    );
    await pick(await screen.findByPlaceholderText("Search specialty…"));
    expect(fields.referralSpecialties).toEqual(["Cardiology"]);
    expect(fields.referralUrgency).toBe("Urgent");
    expect(screen.getByTestId("template-notice-referral")).toHaveTextContent("Undo");
  });
});
