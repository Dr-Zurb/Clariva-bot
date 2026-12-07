"use client";

/**
 * prescribe-pad (pad-09): Manage sections for the Prescribe page.
 *
 * One menu for every section from all four groups, by title only (PA-5): the
 * sections on the page first, in page order, then the rest. Hide, bring onto
 * the page, move, and reset to the default (PA-6, with a confirm). Looks and
 * behaves like the per-tab menus (`ManagePlanSectionsMenu`). Writes only the
 * page's own lists (PA-7).
 */

import { useState } from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff, GripVertical, RotateCcw, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SOAP_TAB_CHROME_ICON_BTN_CLASS } from "@/components/cockpit/rx/SoapTabChromeActions";
import {
  isPrescribeCustomSection,
  prescribeCustomSectionKind,
  prescribeSectionName,
  prescribeSectionTitle,
  type PrescribeSection,
} from "@/lib/cockpit/prescribe-page";
import type { PrescribePageSections } from "@/lib/cockpit/prescribe-page-order";
import type { PrescribeSectionName } from "@/types/doctor-settings";
import { cn } from "@/lib/utils";

/** pad-13: on a touch screen the row's buttons are a finger's size. */
const TOUCH_SIZE = "[@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10";

const ROW_ICON_BTN = `flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary ${TOUCH_SIZE}`;

/** A custom section's mark, and its SOAP tab when its title is not unique (pad-10). */
function CustomMark({
  section,
  all,
}: {
  section: PrescribeSection;
  all: readonly PrescribeSection[];
}): JSX.Element | null {
  if (!isPrescribeCustomSection(section)) return null;
  const kind = prescribeCustomSectionKind(section, all);
  return (
    <span className="ml-1.5 inline-flex items-center rounded border border-border/70 px-1 py-px align-middle text-[10px] font-medium leading-none text-muted-foreground">
      {kind ? `Custom · ${kind}` : "Custom"}
    </span>
  );
}

export interface PrescribeSectionsMenuProps {
  page: PrescribePageSections;
  /** Sections that hold something for this visit (PA-3). */
  withContent: ReadonlySet<string>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onHide: (name: PrescribeSectionName) => void;
  onShow: (name: PrescribeSectionName) => void;
  onMove: (name: PrescribeSectionName, direction: "up" | "down") => void;
  onReset: () => void;
  /** Where focus goes when the menu closes (default: back to its button). */
  onCloseAutoFocus?: (event: Event) => void;
}

export function PrescribeSectionsMenu({
  page,
  withContent,
  open,
  onOpenChange,
  onHide,
  onShow,
  onMove,
  onReset,
  onCloseAutoFocus,
}: PrescribeSectionsMenuProps): JSX.Element {
  const [confirmReset, setConfirmReset] = useState(false);
  const hiddenNames = new Set(page.names.working.hidden);
  const offCount = page.offPage.length;
  const triggerLabel = offCount > 0 ? `Sections · ${offCount} not on the page` : "Manage sections";
  const onPageCount = page.sections.length;
  const all = [...page.sections, ...page.offPage];

  const handleOpenChange = (next: boolean) => {
    if (!next) setConfirmReset(false);
    onOpenChange?.(next);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <IconTooltipGroup>
        <IconTooltip label={triggerLabel}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={cn(SOAP_TAB_CHROME_ICON_BTN_CLASS, "relative")}
              aria-label={triggerLabel}
              data-testid="prescribe-section-manager-trigger"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden />
              {offCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-muted-foreground px-0.5 text-[9px] font-semibold leading-none text-background">
                  {offCount}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
        </IconTooltip>
      </IconTooltipGroup>
      <PopoverContent
        align="end"
        // Fits the room the screen has, so Reset is always reachable (narrow
        // screens); only the list scrolls.
        className="flex max-h-[min(32rem,var(--radix-popover-content-available-height))] w-[30rem] max-w-[calc(100vw-2rem)] flex-col p-0"
        collisionPadding={8}
        data-testid="prescribe-section-manager"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className="shrink-0 border-b border-border px-3 py-2.5">
          <p className="text-sm font-medium">Manage sections</p>
          <p className="text-xs text-muted-foreground">
            {onPageCount} on the page · {offCount} more to add. Hiding a section deletes nothing.
          </p>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5" role="list" aria-label="Sections">
          {page.sections.map((section, index) => {
            const name = prescribeSectionName(section);
            const title = prescribeSectionTitle(section);
            // Spoken names stay unique when two custom titles match (3.4).
            const kind = prescribeCustomSectionKind(section, all);
            const spoken = kind ? `${title} (${kind})` : title;
            const marked = hiddenNames.has(name);
            const hasContent = withContent.has(name);
            return (
              <li
                key={name}
                className="flex items-center gap-2.5 rounded-md px-2 py-2 transition-colors hover:bg-muted/50"
                data-testid={`prescribe-section-manager-row-${name}`}
              >
                <div className="flex shrink-0 items-center gap-1">
                  <GripVertical className="h-4 w-4 text-muted-foreground/40" aria-hidden />
                  <div className="flex items-center gap-px">
                    <button
                      type="button"
                      className={ROW_ICON_BTN}
                      aria-label={`Move ${spoken} up`}
                      disabled={index === 0}
                      onClick={() => onMove(name, "up")}
                    >
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={ROW_ICON_BTN}
                      aria-label={`Move ${spoken} down`}
                      disabled={index === page.sections.length - 1}
                      onClick={() => onMove(name, "down")}
                    >
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug break-words">
                    {title}
                    <CustomMark section={section} all={all} />
                  </p>
                  {marked || hasContent ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {marked && hasContent
                        ? "Hidden. Stays on this visit's page because it has something written."
                        : hasContent
                          ? "Has something written for this visit"
                          : null}
                    </p>
                  ) : null}
                </div>
                {marked ? (
                  <button
                    type="button"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted/40 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary ${TOUCH_SIZE}`}
                    aria-label={`Show ${spoken}`}
                    aria-pressed
                    data-testid={`prescribe-section-manager-toggle-${name}`}
                    onClick={() => onShow(name)}
                  >
                    <EyeOff className="h-4 w-4 text-muted-foreground" aria-hidden />
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary ${TOUCH_SIZE}`}
                    aria-label={`Hide ${spoken}`}
                    aria-pressed={false}
                    data-testid={`prescribe-section-manager-toggle-${name}`}
                    onClick={() => onHide(name)}
                  >
                    <Eye className="h-4 w-4 text-foreground/70" aria-hidden />
                  </button>
                )}
              </li>
            );
          })}
          {page.offPage.length > 0 ? (
            <li
              className="px-2 pb-1 pt-2.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground"
              aria-hidden
            >
              Not on the page
            </li>
          ) : null}
          {page.offPage.map((section) => {
            const name = prescribeSectionName(section);
            const title = prescribeSectionTitle(section);
            // Spoken names stay unique when two custom titles match (3.4).
            const kind = prescribeCustomSectionKind(section, all);
            const spoken = kind ? `${title} (${kind})` : title;
            return (
              <li
                key={name}
                className="flex items-center gap-2.5 rounded-md px-2 py-2 opacity-80 transition-colors hover:bg-muted/50"
                data-testid={`prescribe-section-manager-row-${name}`}
              >
                <span className="h-4 w-4 shrink-0" aria-hidden />
                <p className="min-w-0 flex-1 text-sm leading-snug break-words text-muted-foreground">
                  {title}
                  <CustomMark section={section} all={all} />
                </p>
                <button
                  type="button"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted/40 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary ${TOUCH_SIZE}`}
                  aria-label={`Show ${spoken}`}
                  aria-pressed
                  data-testid={`prescribe-section-manager-toggle-${name}`}
                  onClick={() => onShow(name)}
                >
                  <EyeOff className="h-4 w-4 text-muted-foreground" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
        <div className="shrink-0 border-t border-border p-2">
          {confirmReset ? (
            <div
              role="group"
              aria-label="Reset to default"
              className="space-y-2"
              data-testid="prescribe-section-manager-reset-confirm"
            >
              <p className="text-xs text-foreground">
                Put the page back to the default sections and order? Nothing written in this
                visit changes, and the SOAP tabs are not affected.
              </p>
              <div className="flex justify-end gap-1.5">
                <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  data-testid="prescribe-section-manager-reset-confirm-button"
                  onClick={() => {
                    setConfirmReset(false);
                    onReset();
                  }}
                >
                  Reset
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-muted/50"
              data-testid="prescribe-section-manager-reset"
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Reset to default
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
