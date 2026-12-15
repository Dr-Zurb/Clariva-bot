"use client";

/**
 * The open checklist of one panel or scan. Works out which rows, words, and
 * search list the order needs, so it is the same on the list and inside a
 * package (INV-D12).
 */
import { useCallback } from "react";
import type { ChartCatalogOption } from "@/components/ehr/chart/ChartCatalogCombobox";
import { InvestigationPanelChecklist } from "@/components/cockpit/rx/inputs/InvestigationPanelChecklist";
import {
  addMemberToBasket,
  filterInvestigationOrderCatalog,
  findOrderCatalogEntryByValue,
  imagingViewOptions,
  INVESTIGATION_ORDER_CATALOG,
  isNamedSet,
  resolveInvestigationOrderCatalog,
} from "@/lib/cockpit/investigation-order-catalog";
import {
  getImagingOrderById,
  getImagingViewById,
  imagingOrderHasViews,
  imagingOrderIsExpandable,
  imagingRelatedOptions,
  IMAGING_VIEWS,
  lookupImagingViewByAlias,
} from "@/lib/cockpit/lab-test-library";
import type { InvestigationOrder, InvestigationOrderMember } from "@/types/prescription";

/** Every catalog order, for adding a test to a panel or package. */
export const INVESTIGATION_MEMBER_OPTIONS: readonly ChartCatalogOption[] =
  INVESTIGATION_ORDER_CATALOG.map(({ value, label }) => ({ value, label }));

const VIEW_OPTIONS: readonly ChartCatalogOption[] = IMAGING_VIEWS.map((view) => ({
  value: `view:${view.id}`,
  label: view.name,
}));

function filterViews(options: readonly ChartCatalogOption[], query: string) {
  const q = query.trim().toLowerCase();
  return q ? options.filter((opt) => opt.label.toLowerCase().includes(q)) : [...options];
}

function resolveView(query: string): string | undefined {
  const view = lookupImagingViewByAlias(query);
  return view ? `view:${view.id}` : undefined;
}

export function isExpandableOrder(order: InvestigationOrder): boolean {
  if (order.kind === "panel") return true;
  // A typed test has nothing inside it, and a package has its own row. Only a
  // renamed X-ray keeps its views here.
  if (order.kind === "custom") {
    return (order.members?.length ?? 0) > 0 && !isNamedSet(order);
  }
  if (order.kind !== "imaging") return false;
  return imagingOrderIsExpandable(getImagingOrderById(order.sourcePanelId ?? order.id));
}

export interface InvestigationOrderChecklistProps {
  order: InvestigationOrder;
  onChange: (next: InvestigationOrder) => void;
  onClose: () => void;
  /** Inside a package the row above already shows the name and closes it. */
  insidePackage?: boolean;
}

export function InvestigationOrderChecklist({
  order,
  onChange,
  onClose,
  insidePackage = false,
}: InvestigationOrderChecklistProps): JSX.Element {
  const imaging =
    order.kind === "imaging" ? getImagingOrderById(order.sourcePanelId ?? order.id) : undefined;
  const hasViews = imaging ? imagingOrderHasViews(imaging) : false;
  const memberNoun = hasViews
    ? ("view" as const)
    : (imaging?.relatedIds?.length ?? 0) > 0
      ? ("related" as const)
      : ("test" as const);
  const templateMembers = imaging
    ? hasViews
      ? imagingViewOptions(imaging)
      : imagingRelatedOptions(imaging)
    : [];

  const add = useCallback(
    (member: InvestigationOrderMember) => onChange(addMemberToBasket(order, member)),
    [onChange, order],
  );

  return (
    <InvestigationPanelChecklist
      order={order}
      templateMembers={templateMembers}
      templateMemberKind={order.kind === "imaging" ? "custom" : "analyte"}
      memberNoun={memberNoun}
      showRequisition={imaging?.requiresRequisition === true}
      insidePackage={insidePackage}
      onChange={onChange}
      onClose={onClose}
      memberCatalogOptions={hasViews ? VIEW_OPTIONS : INVESTIGATION_MEMBER_OPTIONS}
      filterMemberCatalog={hasViews ? filterViews : filterInvestigationOrderCatalog}
      resolveMemberCatalog={hasViews ? resolveView : resolveInvestigationOrderCatalog}
      onAddMember={(payload) => {
        const text = (payload.kind === "catalog" ? payload.label : payload.text).trim();
        if (!text) return;
        if (hasViews) {
          const view =
            (payload.kind === "catalog"
              ? getImagingViewById(payload.value.replace(/^view:/, ""))
              : undefined) ?? lookupImagingViewByAlias(text);
          if (view) {
            add({ id: view.id, label: view.name, kind: "custom" });
            return;
          }
        } else if (payload.kind === "catalog") {
          const entry = findOrderCatalogEntryByValue(payload.value);
          if (!entry) return;
          add({
            id: entry.id,
            label: entry.label,
            kind: entry.kind === "analyte" ? "analyte" : "custom",
          });
          return;
        }
        add({ id: `custom:${text.toLowerCase()}`, label: text, kind: "custom" });
      }}
    />
  );
}
