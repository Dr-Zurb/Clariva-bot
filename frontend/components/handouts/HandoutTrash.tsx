"use client";

/** What was thrown away. Nothing is deleted for good: patients may still hold its QR code. */

import { Folder } from "lucide-react";
import { HandoutIcon } from "@/components/handouts/HandoutIcon";
import { Button } from "@/components/ui/button";
import { formatDateMedium } from "@/lib/format-date";
import { entryName, trashEntries, type HandoutEntry } from "@/lib/handout-tree";
import type { DoctorHandout, HandoutLibrary } from "@/types/handout";

interface HandoutTrashProps {
  library: HandoutLibrary | undefined;
  busy: boolean;
  onOpen: (handout: DoctorHandout) => void;
  onHide: (entry: HandoutEntry) => void;
  onPutBack: (entry: HandoutEntry) => void;
}

export function HandoutTrash({ library, busy, onOpen, onHide, onPutBack }: HandoutTrashProps) {
  const items = trashEntries(library);
  if (items.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">The trash is empty.</p>;
  }
  return (
    <ul className="divide-y divide-border" aria-label="Trash">
      {items.map(({ entry, removedAt, handouts }) => {
        const name = entryName(entry);
        const isHidden = handouts.every((handout) => handout.hiddenFromPatients);
        return (
          <li key={entry.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
            {entry.type === "folder" ? (
              <Folder className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            ) : (
              <HandoutIcon
                kind={entry.handout.kind}
                className="h-5 w-5 shrink-0 text-muted-foreground"
              />
            )}
            <div className="min-w-0 flex-1 basis-48">
              <p className="break-words text-sm text-foreground">{name}</p>
              <p className="text-xs text-muted-foreground">
                {[
                  entry.type === "folder"
                    ? `${handouts.length} ${handouts.length === 1 ? "handout" : "handouts"}`
                    : null,
                  `Moved here ${formatDateMedium(removedAt)}`,
                  handouts.length === 0
                    ? null
                    : isHidden
                      ? "Hidden from patients"
                      : "Patients who have it can still open it",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-1" role="group" aria-label={name}>
              {entry.type === "handout" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onOpen(entry.handout)}
                >
                  Open
                </Button>
              ) : null}
              {isHidden ? null : (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onHide(entry)}
                >
                  Hide from patients
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => onPutBack(entry)}
              >
                Put back
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
