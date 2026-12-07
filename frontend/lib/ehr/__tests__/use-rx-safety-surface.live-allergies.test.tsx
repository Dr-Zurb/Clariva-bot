/**
 * prescribe-pad pad-15 (gate 5.2): an allergy recorded during the visit is
 * checked against the medicines at once. Before, the safety check read the
 * allergies once when the visit opened, so a clash showed only after a reload.
 * Dummy data only.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/lib/query/keys";
import type { PatientAllergiesQueryData } from "@/lib/query/options";
import type { PatientAllergy } from "@/types/patient-chart";

vi.mock("@/lib/api", () => ({
  listPatientAllergies: vi.fn().mockResolvedValue({
    data: { allergies: [], sectionNotes: null, noKnownAllergies: false },
  }),
}));
vi.mock("@/lib/api/drug-interactions", () => ({
  checkDrugInteractions: vi.fn().mockResolvedValue({ data: { results: [] } }),
}));
vi.mock("@/lib/drug-master-catalog", () => ({
  loadDrugMasterCatalog: vi.fn().mockResolvedValue([]),
}));
// Stable objects, as the real form gives: a fresh list each render would loop.
const FORM = {
  state: { fields: { medicines: [{ medicineName: "amoxicillin", drugMasterId: null }] } },
};
const SHELL = { medicineInstanceIds: ["m-1"] };
vi.mock("@/components/cockpit/rx/RxFormContext", () => ({ useRxForm: () => FORM }));
vi.mock("@/components/cockpit/rx/PrescriptionFormShellContext", () => ({
  usePrescriptionFormShell: () => SHELL,
}));

import { useRxSafetySurface } from "@/lib/ehr/use-rx-safety-surface";

const PATIENT = "pat-dummy";

function allergy(id: string, allergen: string): PatientAllergy {
  return {
    id,
    doctor_id: "doc-dummy",
    patient_id: PATIENT,
    allergen,
    severity: "unknown",
    reaction: null,
    note: null,
    archived_at: null,
    created_at: "2026-12-06T00:00:00.000Z",
    updated_at: "2026-12-06T00:00:00.000Z",
  } as PatientAllergy;
}

function setup(withClient: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    withClient ? (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ) : (
      <>{children}</>
    );
  const hook = renderHook(() => useRxSafetySurface({ token: "t", patientId: PATIENT }), {
    wrapper,
  });
  return { client, hook };
}

function putAllergies(client: QueryClient, allergies: PatientAllergy[]) {
  client.setQueryData<PatientAllergiesQueryData>(queryKeys.patient(PATIENT).allergies(), {
    allergies,
    sectionNotes: null,
    noKnownAllergies: false,
  });
}

describe("useRxSafetySurface — allergies recorded during the visit", () => {
  it("flags a clash as soon as the allergy lands in the shared cache", async () => {
    const { client, hook } = setup(true);
    await waitFor(() => expect(hook.result.current.allergies).toEqual([]));
    expect(hook.result.current.formAllergyMatches).toHaveLength(0);

    act(() => putAllergies(client, [allergy("al-1", "Amoxicillin")]));

    await waitFor(() => expect(hook.result.current.formAllergyMatches).toHaveLength(1));
    expect(hook.result.current.visible).toBe(true);
  });

  it("clears the clash when the allergy is removed", async () => {
    const { client, hook } = setup(true);
    act(() => putAllergies(client, [allergy("al-1", "Amoxicillin")]));
    await waitFor(() => expect(hook.result.current.formAllergyMatches).toHaveLength(1));

    act(() => putAllergies(client, []));
    await waitFor(() => expect(hook.result.current.formAllergyMatches).toHaveLength(0));
  });

  it("still works without a query client (reads the list once)", async () => {
    const { hook } = setup(false);
    await waitFor(() => expect(hook.result.current.allergies).toEqual([]));
    expect(hook.result.current.formAllergyMatches).toHaveLength(0);
  });
});
