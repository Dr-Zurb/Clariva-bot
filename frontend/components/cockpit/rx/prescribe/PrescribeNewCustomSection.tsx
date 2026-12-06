"use client";

/**
 * prescribe-pad (pad-10, owner decision 7): make a new custom section from the
 * Prescribe page. The doctor picks its SOAP group, full name first and its
 * meaning in brackets. The choice opens on the doctor's last one (Plan the
 * first time), so one click creates it. The SOAP tabs keep their own add
 * controls; this picker is only on the page.
 */

import { useEffect, useId, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { PlacementTab } from "@/components/cockpit/rx/placement/SectionPlacement";
import { cn } from "@/lib/utils";

export const NEW_CUSTOM_SECTION_GROUPS: readonly {
  tab: PlacementTab;
  label: string;
}[] = [
  { tab: "subjective", label: "Subjective (History)" },
  { tab: "objective", label: "Objective (Examination)" },
  { tab: "assessment", label: "Assessment (Diagnosis)" },
  { tab: "plan", label: "Plan (Treatment)" },
];

export function newCustomSectionGroupLabel(tab: PlacementTab): string {
  return NEW_CUSTOM_SECTION_GROUPS.find((g) => g.tab === tab)?.label ?? tab;
}

/** The doctor's last choice, kept in this browser (a convenience, like layouts). */
export const LAST_GROUP_STORAGE_KEY = "axolem.prescribe.newCustomSectionGroup";
const DEFAULT_GROUP: PlacementTab = "plan";

function readLastGroup(): PlacementTab {
  try {
    const raw = window.localStorage.getItem(LAST_GROUP_STORAGE_KEY);
    if (NEW_CUSTOM_SECTION_GROUPS.some((g) => g.tab === raw)) return raw as PlacementTab;
  } catch {
    // Storage blocked: fall back to the default.
  }
  return DEFAULT_GROUP;
}

function writeLastGroup(tab: PlacementTab): void {
  try {
    window.localStorage.setItem(LAST_GROUP_STORAGE_KEY, tab);
  } catch {
    // Storage blocked: the choice is simply not remembered.
  }
}

export interface PrescribeNewCustomSectionProps {
  /** Groups that already hold the most custom sections a visit can have. */
  fullGroups: ReadonlySet<PlacementTab>;
  onCreate: (tab: PlacementTab) => void;
}

export function PrescribeNewCustomSection({
  fullGroups,
  onCreate,
}: PrescribeNewCustomSectionProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<PlacementTab>(DEFAULT_GROUP);
  const headingId = useId();
  const allFull = NEW_CUSTOM_SECTION_GROUPS.every((g) => fullGroups.has(g.tab));

  // Each time the panel opens it starts on the last choice, or the first
  // group with room when that one is full.
  useEffect(() => {
    if (!open) return;
    const last = readLastGroup();
    const pick = fullGroups.has(last)
      ? (NEW_CUSTOM_SECTION_GROUPS.find((g) => !fullGroups.has(g.tab))?.tab ?? last)
      : last;
    setGroup(pick);
  }, [open, fullGroups]);

  const create = () => {
    if (fullGroups.has(group)) return;
    writeLastGroup(group);
    setOpen(false);
    onCreate(group);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          disabled={allFull}
          data-testid="prescribe-new-custom-section-trigger"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Custom section
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[20rem] max-w-[calc(100vw-2rem)] p-0"
        collisionPadding={8}
        data-testid="prescribe-new-custom-section"
        // Creating moves focus to the new section's title; do not pull it back.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            create();
          }}
        >
          <div className="border-b border-border px-3 py-2.5">
            <p id={headingId} className="text-sm font-medium">
              New custom section goes under
            </p>
            <p className="text-xs text-muted-foreground">
              It also shows in that SOAP tab, and prints with that part of the prescription.
            </p>
          </div>
          <div role="radiogroup" aria-labelledby={headingId} className="space-y-0.5 p-1.5">
            {NEW_CUSTOM_SECTION_GROUPS.map((g) => {
              const full = fullGroups.has(g.tab);
              return (
                <label
                  key={g.tab}
                  className={cn(
                    "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm transition-colors hover:bg-muted/50",
                    full && "cursor-not-allowed opacity-50 hover:bg-transparent",
                  )}
                >
                  <input
                    type="radio"
                    name="prescribe-new-custom-section-group"
                    value={g.tab}
                    checked={group === g.tab}
                    disabled={full}
                    onChange={() => setGroup(g.tab)}
                    className="h-4 w-4 accent-primary"
                    data-testid={`prescribe-new-custom-section-group-${g.tab}`}
                  />
                  <span className="flex-1">{g.label}</span>
                  {full ? <span className="text-xs text-muted-foreground">Full</span> : null}
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-1.5 border-t border-border p-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={fullGroups.has(group)}
              data-testid="prescribe-new-custom-section-create"
            >
              Create
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
