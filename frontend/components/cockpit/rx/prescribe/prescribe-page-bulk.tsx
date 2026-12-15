"use client";

/**
 * prescribe-pad: Expand all, Collapse all and Clear all for the whole Rx pad.
 *
 * The page shows sections from four parts (Subjective, Objective, Assessment,
 * Plan), and each part keeps its own open/closed state and its own clear
 * rules. In placed mode each part registers here what its SOAP tab's buttons
 * would do; the page's buttons run every part's action. Nothing new is
 * cleared: a part clears exactly what its SOAP tab's Clear all clears.
 *
 * Whole-visit templates (`visit_full`, owner's choice of 6 Dec 2026): each
 * part gives its share of the template with its own whole-tab save builder,
 * and adds its share by its own whole-tab rule, which never replaces what is
 * written (TPL-D1). One template row holds all four parts in the columns the part templates already use.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { PlacementTab } from "@/components/cockpit/rx/placement/SectionPlacement";
import { joinTemplateAdds, type TemplateAdd } from "@/lib/cockpit/template-add";
import { templateHasScopedContent } from "@/lib/cockpit/template-picker-summary";
import type {
  CreateRxTemplatePayload,
  DoctorRxTemplate,
  RxTemplateScope,
} from "@/types/rx-template";

export interface PrescribePagePartActions {
  expandAll: () => void;
  collapseAll: () => void;
  /** This part holds something Clear all would remove. */
  hasClearable: boolean;
  /** What this part's Clear all removes, as its SOAP tab's dialog lists it. */
  clearBullets: readonly string[];
  clearAll: () => void | Promise<void>;
}

/** A part's share of a whole-visit template. */
export interface PrescribePagePartTemplate {
  /** The part's whole-tab save payload, or `null` when it holds nothing. */
  savePayload: () => Omit<CreateRxTemplatePayload, "name"> | null;
  /** Add the template to the part (only called when it carries this part). */
  apply: (template: DoctorRxTemplate) => TemplateAdd | Promise<TemplateAdd>;
}

const PART_FULL_SCOPE: Record<PlacementTab, RxTemplateScope> = {
  subjective: "subjective_full",
  objective: "objective_full",
  assessment: "assessment_full",
  plan: "plan_full",
};

interface Registry {
  register: (part: PlacementTab, actions: PrescribePagePartActions | null) => void;
  registerTemplate: (part: PlacementTab, template: PrescribePagePartTemplate | null) => void;
}

const PrescribePageBulkContext = createContext<Registry | null>(null);

export const PRESCRIBE_PAGE_PART_ORDER: readonly PlacementTab[] = [
  "subjective",
  "objective",
  "assessment",
  "plan",
];

export const PRESCRIBE_PAGE_PART_LABEL: Record<PlacementTab, string> = {
  subjective: "Subjective",
  objective: "Objective",
  assessment: "Assessment",
  plan: "Plan",
};

export interface PrescribePageBulk {
  expandAll: () => void;
  collapseAll: () => void;
  hasClearable: boolean;
  /** Parts that hold something to clear, with what each clears. */
  clearParts: { part: PlacementTab; bullets: readonly string[] }[];
  clearAll: () => Promise<void>;
  /** One `visit_full` payload from every part that holds something, or `null`. */
  visitTemplatePayload: () => Omit<CreateRxTemplatePayload, "name"> | null;
  /** Add a `visit_full` template, part by part. */
  applyVisitTemplate: (template: DoctorRxTemplate) => Promise<TemplateAdd>;
}

export function usePrescribePageBulkRegistry(): {
  registry: Registry;
  bulk: PrescribePageBulk;
} {
  // Functions live in a ref (they change on every keystroke); only what the
  // buttons draw (which parts have something to clear) is state.
  const actionsRef = useRef<Partial<Record<PlacementTab, PrescribePagePartActions>>>({});
  const [clearable, setClearable] = useState<
    Partial<Record<PlacementTab, readonly string[]>>
  >({});

  const register = useCallback(
    (part: PlacementTab, actions: PrescribePagePartActions | null) => {
      if (actions) actionsRef.current[part] = actions;
      else delete actionsRef.current[part];
      const bullets = actions?.hasClearable ? actions.clearBullets : null;
      setClearable((prev) => {
        const had = prev[part] ?? null;
        if (had === bullets) return prev;
        const next = { ...prev };
        if (bullets) next[part] = bullets;
        else delete next[part];
        return next;
      });
    },
    [],
  );

  const templatesRef = useRef<Partial<Record<PlacementTab, PrescribePagePartTemplate>>>({});
  const registerTemplate = useCallback(
    (part: PlacementTab, template: PrescribePagePartTemplate | null) => {
      if (template) templatesRef.current[part] = template;
      else delete templatesRef.current[part];
    },
    [],
  );

  const registry = useMemo(
    () => ({ register, registerTemplate }),
    [register, registerTemplate],
  );

  const each = useCallback(
    (run: (actions: PrescribePagePartActions) => void) => {
      for (const part of PRESCRIBE_PAGE_PART_ORDER) {
        const actions = actionsRef.current[part];
        if (actions) run(actions);
      }
    },
    [],
  );

  const clearParts = useMemo(
    () =>
      PRESCRIBE_PAGE_PART_ORDER.flatMap((part) => {
        const bullets = clearable[part];
        return bullets ? [{ part, bullets }] : [];
      }),
    [clearable],
  );

  const bulk = useMemo<PrescribePageBulk>(
    () => ({
      expandAll: () => each((a) => a.expandAll()),
      collapseAll: () => each((a) => a.collapseAll()),
      hasClearable: clearParts.length > 0,
      clearParts,
      clearAll: async () => {
        for (const part of PRESCRIBE_PAGE_PART_ORDER) {
          const actions = actionsRef.current[part];
          if (actions?.hasClearable) await actions.clearAll();
        }
      },
      visitTemplatePayload: () => {
        const shares = PRESCRIBE_PAGE_PART_ORDER.map((part) => ({
          part,
          payload: templatesRef.current[part]?.savePayload() ?? null,
        })).filter((share) => share.payload !== null);
        if (shares.length === 0) return null;
        // Each part fills its own columns. Medicines belong to Plan; the other
        // parts' builders send an empty list, which must not win.
        const merged: Omit<CreateRxTemplatePayload, "name"> = {};
        for (const { payload } of shares) Object.assign(merged, payload);
        const plan = shares.find((share) => share.part === "plan")?.payload;
        merged.medicines = plan?.medicines ?? [];
        merged.scope = "visit_full";
        return merged;
      },
      applyVisitTemplate: async (template) => {
        const results: TemplateAdd[] = [];
        for (const part of PRESCRIBE_PAGE_PART_ORDER) {
          const share = templatesRef.current[part];
          if (share && templateHasScopedContent(template, PART_FULL_SCOPE[part])) {
            results.push(await share.apply(template));
          }
        }
        return joinTemplateAdds(results);
      },
    }),
    [clearParts, each],
  );

  return { registry, bulk };
}

export function PrescribePageBulkProvider({
  registry,
  children,
}: {
  registry: Registry;
  children: ReactNode;
}): JSX.Element {
  return (
    <PrescribePageBulkContext.Provider value={registry}>{children}</PrescribePageBulkContext.Provider>
  );
}

/**
 * Called by a part in placed mode. Pass `null` outside placed mode (the SOAP
 * tab keeps its own buttons). Re-registers whenever the actions change.
 */
export function useRegisterPrescribePagePart(
  part: PlacementTab,
  actions: PrescribePagePartActions | null,
): void {
  const registry = useContext(PrescribePageBulkContext);
  useEffect(() => {
    if (!registry || !actions) return;
    registry.register(part, actions);
  }, [registry, part, actions]);
  useEffect(() => {
    if (!registry) return;
    return () => registry.register(part, null);
  }, [registry, part]);
}

/** Called by a part in placed mode with its share of a whole-visit template. */
export function useRegisterPrescribePageTemplatePart(
  part: PlacementTab,
  template: PrescribePagePartTemplate | null,
): void {
  const registry = useContext(PrescribePageBulkContext);
  useEffect(() => {
    if (!registry) return;
    registry.registerTemplate(part, template);
    return () => registry.registerTemplate(part, null);
  }, [registry, part, template]);
}
