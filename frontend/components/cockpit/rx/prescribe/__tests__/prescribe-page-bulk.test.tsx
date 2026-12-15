/**
 * prescribe-pad — the Rx pad's Expand all, Collapse all, Clear all and
 * whole-visit (`visit_full`) templates, run across the page's four parts.
 * No patient data: dummy values only.
 */

import { act, render } from "@testing-library/react";
import { useEffect } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  PrescribePageBulkProvider,
  useRegisterPrescribePagePart,
  useRegisterPrescribePageTemplatePart,
  usePrescribePageBulkRegistry,
  type PrescribePageBulk,
  type PrescribePagePartActions,
  type PrescribePagePartTemplate,
} from "@/components/cockpit/rx/prescribe/prescribe-page-bulk";
import type { PlacementTab } from "@/components/cockpit/rx/placement/SectionPlacement";
import { NOTHING_TO_ADD } from "@/lib/cockpit/template-add";
import type { DoctorRxTemplate } from "@/types/rx-template";

function part(hasClearable: boolean, bullets: readonly string[]): PrescribePagePartActions {
  return {
    expandAll: vi.fn(),
    collapseAll: vi.fn(),
    hasClearable,
    clearBullets: bullets,
    clearAll: vi.fn(),
  };
}

function Registrar({
  parts,
  templates,
}: {
  parts: Partial<Record<PlacementTab, PrescribePagePartActions>>;
  templates: Partial<Record<PlacementTab, PrescribePagePartTemplate>>;
}) {
  useRegisterPrescribePagePart("subjective", parts.subjective ?? null);
  useRegisterPrescribePagePart("objective", parts.objective ?? null);
  useRegisterPrescribePagePart("assessment", parts.assessment ?? null);
  useRegisterPrescribePagePart("plan", parts.plan ?? null);
  useRegisterPrescribePageTemplatePart("subjective", templates.subjective ?? null);
  useRegisterPrescribePageTemplatePart("objective", templates.objective ?? null);
  useRegisterPrescribePageTemplatePart("assessment", templates.assessment ?? null);
  useRegisterPrescribePageTemplatePart("plan", templates.plan ?? null);
  return null;
}


function mount(
  parts: Partial<Record<PlacementTab, PrescribePagePartActions>>,
  templates: Partial<Record<PlacementTab, PrescribePagePartTemplate>> = {},
): { current: PrescribePageBulk } {
  const out = { current: null as unknown as PrescribePageBulk };
  function Page() {
    const { registry, bulk } = usePrescribePageBulkRegistry();
    useEffect(() => {
      out.current = bulk;
    });
    out.current = bulk;
    return (
      <PrescribePageBulkProvider registry={registry}>
        <Registrar parts={parts} templates={templates} />
      </PrescribePageBulkProvider>
    );
  }
  render(<Page />);
  return out;
}

const dummyTemplate = (over: Partial<DoctorRxTemplate>): DoctorRxTemplate =>
  ({
    id: "tpl-dummy",
    doctor_id: "doc-dummy",
    name: "Dummy",
    description: null,
    cc: null,
    hopi: null,
    provisional_diagnosis: null,
    investigations: null,
    follow_up: null,
    patient_education: null,
    clinical_notes: null,
    medicines_json: [],
    subjective_json: {},
    objective_json: {},
    plan_json: {},
    assessment_json: {},
    pmh_json: {},
    allergies_json: {},
    scope: "visit_full",
    use_count: 0,
    last_used_at: null,
    archived_at: null,
    created_at: "",
    updated_at: "",
    ...over,
  }) as DoctorRxTemplate;

describe("Rx pad bulk actions", () => {
  it("expands and collapses every part on the page", () => {
    const s = part(false, []);
    const p = part(false, []);
    const bulk = mount({ subjective: s, plan: p });
    act(() => bulk.current.expandAll());
    act(() => bulk.current.collapseAll());
    expect(s.expandAll).toHaveBeenCalledTimes(1);
    expect(p.expandAll).toHaveBeenCalledTimes(1);
    expect(s.collapseAll).toHaveBeenCalledTimes(1);
    expect(p.collapseAll).toHaveBeenCalledTimes(1);
  });

  it("offers Clear all only for parts that hold something, and clears only those", async () => {
    const s = part(true, ["Chief complaints"]);
    const o = part(false, ["Vitals"]);
    const bulk = mount({ subjective: s, objective: o });
    expect(bulk.current.hasClearable).toBe(true);
    expect(bulk.current.clearParts).toEqual([{ part: "subjective", bullets: ["Chief complaints"] }]);
    await act(async () => {
      await bulk.current.clearAll();
    });
    expect(s.clearAll).toHaveBeenCalledTimes(1);
    expect(o.clearAll).not.toHaveBeenCalled();
  });

  it("has nothing to clear on an empty page", () => {
    const bulk = mount({ subjective: part(false, ["x"]) });
    expect(bulk.current.hasClearable).toBe(false);
  });
});

describe("Rx pad whole-visit template", () => {
  it("merges every part's share into one visit_full payload; medicines come from Plan", () => {
    const bulk = mount(
      {},
      {
        subjective: {
          savePayload: () => ({ scope: "subjective_full", subjective: { familyHistory: "dummy" }, medicines: [] }),
          apply: vi.fn(),
        },
        objective: { savePayload: () => null, apply: vi.fn() },
        assessment: {
          savePayload: () => ({ scope: "assessment_full", assessment: { assessmentNote: "dummy" }, medicines: [] }),
          apply: vi.fn(),
        },
        plan: {
          savePayload: () => ({
            scope: "plan_full",
            plan: { advice: "dummy" },
            medicines: [{ medicineName: "Dummy tab" }],
          }),
          apply: vi.fn(),
        },
      },
    );
    const payload = bulk.current.visitTemplatePayload();
    expect(payload?.scope).toBe("visit_full");
    expect(payload?.subjective).toEqual({ familyHistory: "dummy" });
    expect(payload?.assessment).toEqual({ assessmentNote: "dummy" });
    expect(payload?.plan).toEqual({ advice: "dummy" });
    expect(payload?.medicines).toEqual([{ medicineName: "Dummy tab" }]);
    expect(payload?.objective).toBeUndefined();
  });

  it("gives no payload when no part holds anything", () => {
    const bulk = mount({}, { subjective: { savePayload: () => null, apply: vi.fn() } });
    expect(bulk.current.visitTemplatePayload()).toBeNull();
  });

  it("applies only the parts the template carries", async () => {
    const subjective = { savePayload: () => null, apply: vi.fn(() => NOTHING_TO_ADD) };
    const plan = { savePayload: () => null, apply: vi.fn(() => NOTHING_TO_ADD) };
    const bulk = mount({}, { subjective, plan });
    await act(async () => {
      await bulk.current.applyVisitTemplate(
        dummyTemplate({ plan_json: { advice: "Plenty of fluids" } }),
      );
    });
    expect(plan.apply).toHaveBeenCalledTimes(1);
    expect(subjective.apply).not.toHaveBeenCalled();
  });
});
