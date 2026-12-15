"use client";

/**
 * A package on the Investigations list (INV-D12): the same row as a panel, open
 * when it lands so every test is in view. × takes the whole package off, a tick
 * takes off one test, and a panel inside opens to its own tests. Everything here
 * is for this prescription only. The saved template is never written to.
 */
import { useId, useState } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { ChartCatalogCombobox } from "@/components/ehr/chart/ChartCatalogCombobox";
import {
  INVESTIGATION_MEMBER_OPTIONS,
  InvestigationOrderChecklist,
  isExpandableOrder,
} from "@/components/cockpit/rx/inputs/InvestigationOrderChecklist";
import {
  INVESTIGATION_ROW_CLASS,
  INVESTIGATION_ROW_OPEN_CLASS,
  InvestigationRowHeader,
} from "@/components/cockpit/rx/inputs/InvestigationRowHeader";
import {
  filterInvestigationOrderCatalog,
  orderFromCatalogOrCustom,
  orderToPackageMember,
  packageMemberDetails,
  packageMemberToOrder,
  resolveInvestigationOrderCatalog,
} from "@/lib/cockpit/investigation-order-catalog";
import type { InvestigationOrder, InvestigationOrderMember } from "@/types/prescription";
import { cn } from "@/lib/utils";

function memberKey(member: InvestigationOrderMember): string {
  return `${member.kind}:${member.id}`;
}

export interface InvestigationPackageRowProps {
  order: InvestigationOrder;
  disabled?: boolean;
  onChange: (next: InvestigationOrder) => void;
  onRemove: () => void;
  onAddTest: (test: InvestigationOrder) => void;
}

export function InvestigationPackageRow({
  order,
  disabled = false,
  onChange,
  onRemove,
  onAddTest,
}: InvestigationPackageRowProps): JSX.Element {
  const addInputId = useId();
  const [open, setOpen] = useState(true);
  const [openMember, setOpenMember] = useState<string | null>(null);
  const members = order.members ?? [];

  const untick = (index: number) => {
    // With its last test gone the name would print alone, so the package goes too.
    if (members.length === 1) onRemove();
    else onChange({ ...order, members: members.filter((_, i) => i !== index) });
  };

  return (
    <li
      className={cn(
        INVESTIGATION_ROW_CLASS,
        open && cn(INVESTIGATION_ROW_OPEN_CLASS, "sm:col-span-2"),
      )}
      data-testid="investigation-package"
    >
      <InvestigationRowHeader
        id={order.id}
        label={order.label}
        count={members.length}
        expandable
        expanded={open}
        onToggle={() => setOpen((prev) => !prev)}
        onRemove={disabled ? undefined : onRemove}
      />
      {open ? (
        <div className="space-y-1.5 border-t border-border/50 px-2 pb-2 pt-1.5">
          <ul className="grid gap-0.5 sm:grid-cols-2" aria-label={`Tests in ${order.label}`}>
            {members.map((member, index) => {
              const key = memberKey(member);
              const test = packageMemberToOrder(member);
              const expandable = !disabled && isExpandableOrder(test);
              const expanded = expandable && openMember === key;
              const Chevron = expanded ? ChevronDown : ChevronRight;
              const details = packageMemberDetails(member).join(", ");
              const picked = member.members?.length ?? 0;
              return (
                <li key={`${key}:${index}`} className={cn("min-w-0", expanded && "sm:col-span-2")}>
                  <div className="flex min-w-0 items-start gap-1 rounded-md hover:bg-background/70">
                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed
                      aria-label={`${member.label} in ${order.label}`}
                      title={disabled ? undefined : "Untick to take it off"}
                      className="flex min-w-0 flex-1 items-start gap-2 rounded-md px-1.5 py-1 text-left text-sm text-foreground"
                      onClick={() => untick(index)}
                    >
                      <span
                        className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border border-primary bg-primary text-primary-foreground"
                        aria-hidden
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                      <span className="min-w-0 break-words">
                        {member.label}
                        {details ? (
                          <span className="text-xs text-muted-foreground"> · {details}</span>
                        ) : null}
                      </span>
                    </button>
                    {expandable ? (
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={`${expanded ? "Collapse" : "Expand"} ${member.label} in ${order.label}`}
                        className="flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-muted-foreground hover:bg-background hover:text-foreground"
                        onClick={() => setOpenMember(expanded ? null : key)}
                      >
                        {picked > 0 ? (
                          <span className="rounded-full bg-background/80 px-1.5 py-px text-[10px] font-medium tabular-nums ring-1 ring-border/60">
                            {picked}
                          </span>
                        ) : null}
                        <Chevron size={14} />
                      </button>
                    ) : null}
                  </div>
                  {expanded ? (
                    <div className="my-1 ml-6">
                      <InvestigationOrderChecklist
                        order={test}
                        insidePackage
                        onClose={() => setOpenMember(null)}
                        onChange={(next) =>
                          onChange({
                            ...order,
                            members: members.map((m, i) =>
                              i === index ? orderToPackageMember(next) : m,
                            ),
                          })
                        }
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {!disabled ? (
            <ChartCatalogCombobox
              inputId={addInputId}
              testId="investigation-package-add"
              ariaLabel={`Add a test to ${order.label}`}
              placeholder="Add any test to this package…"
              catalogOptions={[...INVESTIGATION_MEMBER_OPTIONS]}
              filterCatalog={filterInvestigationOrderCatalog}
              resolveCatalog={resolveInvestigationOrderCatalog}
              exactMatchOnEnter
              customLabel={(text) => `Add "${text}" to this package`}
              onCommit={(payload) =>
                onAddTest(
                  orderFromCatalogOrCustom(
                    (payload.kind === "catalog" ? payload.label : payload.text).trim(),
                  ),
                )
              }
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
