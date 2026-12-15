"use client";

/** In the print window: which guides of this visit also go on paper. */

import type { GuideOnPaper } from "@/components/cockpit/rx/useGuidesOnPaper";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

export interface GuidesOnPaperProps {
  guides: readonly GuideOnPaper[];
  onPick: (handoutId: string, picked: boolean) => void;
  /**
   * Set when the clinic prints on its own pad: guides on that pad would be
   * unreadable, so they are printed by themselves.
   */
  onPrintApart?: () => void;
  busy: boolean;
}

const ROW =
  "flex min-w-0 cursor-pointer items-start gap-2 has-[:disabled]:cursor-default has-[:disabled]:opacity-60";

function pagesText(pages: GuideOnPaper["pages"]): string {
  if (pages === undefined) return "";
  if (pages === null) return ", locked file, cannot be printed here";
  return pages === 1 ? ", 1 page" : `, ${pages} pages`;
}

export function GuidesOnPaper({ guides, onPick, onPrintApart, busy }: GuidesOnPaperProps) {
  if (guides.length === 0) return null;
  const printable = guides.filter((guide) => guide.pages !== null);
  const somePicked = printable.some((guide) => guide.picked);
  const allPicked = printable.every((guide) => guide.picked);
  const pickAll = (picked: boolean) => {
    for (const guide of printable) if (guide.picked !== picked) onPick(guide.id, picked);
  };
  const where = onPrintApart ? "on plain paper, apart from your pad" : "with the prescription";
  const heading = `Guides to print ${where}`;
  return (
    <fieldset
      className="min-w-0 overflow-hidden rounded-md border border-border bg-background"
      disabled={busy}
    >
      <legend className="sr-only">{heading}</legend>
      <div className="flex min-h-9 items-center justify-between gap-3 border-b border-border bg-muted/60 px-3 py-1 text-sm font-medium text-foreground">
        {printable.length > 1 ? (
          <label className={ROW}>
            <Checkbox
              className="mt-0.5"
              checked={allPicked || (somePicked && "indeterminate")}
              disabled={busy}
              onCheckedChange={(value) => pickAll(value === true)}
            />
            {`Print all ${printable.length} guides ${where}`}
          </label>
        ) : (
          <span aria-hidden>{heading}</span>
        )}
        {onPrintApart ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="shrink-0"
            disabled={busy || !somePicked}
            onClick={onPrintApart}
          >
            Print guides
          </Button>
        ) : null}
      </div>
      {/* A long name wraps: guides often differ only in the language at the end. */}
      <ul className="grid max-h-28 grid-cols-[repeat(auto-fill,minmax(min(22rem,100%),1fr))] gap-x-5 gap-y-1 overflow-y-auto px-3 py-2 text-sm text-foreground">
        {guides.map((guide) => {
          const locked = guide.pages === null;
          return (
            <li key={guide.id} className="min-w-0">
              <label className={ROW}>
                <Checkbox
                  className="mt-0.5"
                  checked={guide.picked && !locked}
                  disabled={busy || locked}
                  onCheckedChange={(value) => onPick(guide.id, value === true)}
                />
                <span className="min-w-0 break-words">
                  {guide.title}
                  <span className="text-muted-foreground">{pagesText(guide.pages)}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
