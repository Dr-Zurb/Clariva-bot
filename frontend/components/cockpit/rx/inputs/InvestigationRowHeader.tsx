"use client";

/** The name, count, and × of one Investigations row. Every row and package uses it. */
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const INVESTIGATION_ROW_CLASS =
  "min-w-0 rounded-md border border-border/70 bg-muted/25 hover:border-border hover:bg-muted/45";
export const INVESTIGATION_ROW_OPEN_CLASS =
  "border-primary/35 bg-primary/[0.06] hover:bg-primary/[0.08]";

export interface InvestigationRowHeaderProps {
  id: string;
  label: string;
  /** Pill after the name. */
  count?: number | string | null;
  expandable: boolean;
  expanded: boolean;
  onToggle: () => void;
  /** No × when left out. */
  onRemove?: () => void;
}

export function InvestigationRowHeader({
  id,
  label,
  count,
  expandable,
  expanded,
  onToggle,
  onRemove,
}: InvestigationRowHeaderProps): JSX.Element {
  const Chevron = expanded ? ChevronDown : ChevronRight;
  return (
    <div className="flex min-w-0 items-center gap-1 px-1.5 py-1">
      {expandable ? (
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm text-foreground"
          aria-expanded={expanded}
          aria-label={`${expanded ? "Collapse" : "Expand"} ${label} members`}
          data-testid={`investigation-panel-expand-${id}`}
          onClick={onToggle}
        >
          <Chevron size={14} className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate font-medium">{label}</span>
          {count ? (
            <span className="shrink-0 rounded-full bg-background/80 px-1.5 py-px text-[10px] font-medium tabular-nums text-muted-foreground ring-1 ring-border/60">
              {count}
            </span>
          ) : null}
        </button>
      ) : (
        <span className="min-w-0 flex-1 truncate pl-5 text-sm font-medium text-foreground">
          {label}
        </span>
      )}
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className={cn(
            "shrink-0 rounded-md p-1 text-muted-foreground",
            "opacity-70 hover:bg-background hover:text-foreground hover:opacity-100",
            "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary",
          )}
        >
          <X size={13} />
        </button>
      ) : null}
    </div>
  );
}
