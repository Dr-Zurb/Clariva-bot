"use client";

import { StickyNote, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMyNotes } from "./my-notes-context";

/** Marks the button on screen, so the pad can open just under it. */
export const MY_NOTES_BUTTON = "data-my-notes-button";

/** Opens My notes. Shows nothing outside the doctor's pages. */
export function MyNotesButton({
  className,
  labelClassName,
}: {
  className?: string;
  labelClassName?: string;
}) {
  const notes = useMyNotes();
  if (!notes) return null;
  const Icon = notes.notSaved ? TriangleAlert : StickyNote;
  return (
    <button
      type="button"
      {...{ [MY_NOTES_BUTTON]: "" }}
      aria-label={notes.notSaved ? "My notes, not saved yet" : "My notes"}
      aria-expanded={notes.open}
      title={
        notes.notSaved
          ? "My notes: something is not saved yet. Keep this page open."
          : `My notes (${notes.shortcut}). Only you see these.`
      }
      onClick={notes.toggle}
      className={cn(className, notes.open && "bg-muted text-foreground")}
    >
      <Icon
        className={cn("h-3.5 w-3.5 shrink-0", notes.notSaved && "text-destructive")}
        aria-hidden
      />
      <span className={labelClassName}>My notes</span>
    </button>
  );
}
