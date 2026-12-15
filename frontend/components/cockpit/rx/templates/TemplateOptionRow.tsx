"use client";

import type { SectionTemplateSuggestion } from "@/lib/cockpit/section-template-suggestions";
import { cn } from "@/lib/utils";

/**
 * One saved template in a search box's list (TPL-D1). Resting the pointer on it
 * does not select it, so Enter still adds what was typed.
 */
export function TemplateOptionRow({
  id,
  suggestion,
  active,
  onPick,
}: {
  id?: string;
  suggestion: SectionTemplateSuggestion;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      data-testid="template-option"
      ref={(el) => {
        if (active) el?.scrollIntoView?.({ block: "nearest" });
      }}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
      className={cn(
        "flex cursor-pointer items-center gap-2 px-3 py-2 text-xs",
        active ? "bg-primary/10" : "hover:bg-muted/50",
      )}
    >
      <span className="min-w-0 flex-1 truncate text-foreground">
        {suggestion.label}
        {suggestion.detail ? (
          <span className="text-muted-foreground"> · {suggestion.detail}</span>
        ) : null}
      </span>
      <span className="shrink-0 rounded-full border border-border px-1.5 text-[10px] text-muted-foreground">
        {suggestion.badge}
      </span>
    </li>
  );
}
