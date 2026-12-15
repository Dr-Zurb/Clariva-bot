/**
 * Save / apply helpers for Plan investigations section templates.
 * Form-state only — persists the flat `investigations_orders` TEXT on
 * `doctor_rx_templates.investigations` (scope `investigations_orders`).
 */

import {
  displayLabelForInvestigationSegment,
  parseInvestigationsOrders,
} from "@/components/cockpit/rx/inputs/investigations-orders-format";
import type { RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import type { TemplateAdd } from "@/lib/cockpit/template-add";
import {
  addInvestigationSetToFlat,
  MAX_INVESTIGATION_ORDERS,
  type AddInvestigationSetResult,
  splitNamedSetsInFlat,
} from "@/lib/cockpit/investigation-order-catalog";
import type {
  CreateRxTemplatePayload,
  DoctorRxTemplate,
} from "@/types/rx-template";

export const INVESTIGATIONS_TEMPLATE_SCOPE = "investigations_orders" as const;

export function investigationsOrdersCount(value: string | null | undefined): number {
  return parseInvestigationsOrders(splitNamedSetsInFlat(value ?? "")).length;
}

export function investigationsScopeHasContent(
  fields: Pick<RxFormFields, "investigationsOrders">,
): boolean {
  return investigationsOrdersCount(fields.investigationsOrders) > 0;
}

export function templateInvestigationsHasContent(
  template: DoctorRxTemplate,
): boolean {
  return investigationsOrdersCount(template.investigations) > 0;
}

/** What adding a saved set did, said under the Investigations box. */
export function investigationsAddNotice(
  name: string,
  { added, alreadyListed, leftOut, sharedWith }: AddInvestigationSetResult,
): string {
  const parts: string[] = [];
  if (added > 0) parts.push(`Added ${added} test${added === 1 ? "" : "s"} from “${name}”`);
  else if (leftOut === 0) parts.push(`Every test in “${name}” is already listed`);
  if (added > 0 && alreadyListed > 0) parts.push(`${alreadyListed} already listed`);
  for (const other of sharedWith) {
    parts.push(`${other.count} also in “${other.title}”`);
  }
  if (leftOut > 0) {
    parts.push(`${leftOut} left out, the list is full at ${MAX_INVESTIGATION_ORDERS}`);
  }
  return parts.join(" · ");
}

/**
 * Add the template to the current list as one package (INV-D12). Tests
 * already listed stay as they are, and the template is never written to.
 */
export function addInvestigationsTemplate(
  template: DoctorRxTemplate,
  fields: Pick<RxFormFields, "investigationsOrders">,
): TemplateAdd {
  const result = addInvestigationSetToFlat(
    fields.investigationsOrders,
    template.name,
    template.investigations ?? "",
  );
  return {
    actions:
      result.added > 0
        ? [{ type: "SET_FIELD", key: "investigationsOrders", value: result.value }]
        : [],
    added: result.added,
    skipped: result.alreadyListed,
    leftOut: result.leftOut,
    notice: investigationsAddNotice(template.name.trim(), result),
  };
}

export function buildInvestigationsTemplateSavePayload(
  fields: Pick<RxFormFields, "investigationsOrders">,
): Omit<CreateRxTemplatePayload, "name"> {
  return {
    scope: INVESTIGATIONS_TEMPLATE_SCOPE,
    investigations: splitNamedSetsInFlat(fields.investigationsOrders.trim()),
    medicines: [],
  };
}

export function defaultInvestigationsSaveName(
  fields: Pick<RxFormFields, "investigationsOrders">,
): string {
  const count = investigationsOrdersCount(fields.investigationsOrders);
  if (count <= 0) return "Investigations";
  const rows = parseInvestigationsOrders(fields.investigationsOrders);
  if (rows.length === 1) {
    // One test, or one set under its own name.
    const label = displayLabelForInvestigationSegment(rows[0]!).trim();
    if (label) return label.length > 40 ? `${label.slice(0, 37)}…` : label;
  }
  return `Investigations (${count})`;
}
