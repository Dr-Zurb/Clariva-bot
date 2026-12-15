"use client";

/** Small questions the handout library asks: a name, a folder, and before the trash. */

import { useState, type FormEvent, type ReactNode } from "react";
import { Folder, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { HANDOUT_NAME_MAX } from "@/lib/handouts";
import {
  canMoveTo,
  entryName,
  folderList,
  HANDOUT_ROOT_NAME,
  toSelection,
  type HandoutEntry,
  type HandoutTree,
} from "@/lib/handout-tree";
import { cn } from "@/lib/utils";

/** "Knee pain", or "3 items". */
export function entriesLabel(entries: readonly HandoutEntry[]): string {
  return entries.length === 1 ? `“${entryName(entries[0]!)}”` : `${entries.length} items`;
}

interface QuestionProps {
  title: string;
  description?: string;
  action: string;
  destructive?: boolean;
  onClose: () => void;
  /** Throws with a message to show. The dialog closes when it is done. */
  onAnswer: () => Promise<void>;
  children?: ReactNode;
}

/** Mounted only while it is open, so each question starts fresh. */
function Question({
  title,
  description,
  action,
  destructive,
  onClose,
  onAnswer,
  children,
}: QuestionProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(event: FormEvent) {
    event.preventDefault();
    // The dialog can sit inside the visit page. Its form must not be sent too.
    event.stopPropagation();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onAnswer();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent {...(description ? {} : { "aria-describedby": undefined })}>
        <form onSubmit={(event) => void answer(event)} className="grid min-w-0 gap-4" noValidate>
          <DialogHeader>
            <DialogTitle className="break-words leading-snug">{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          {children}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={busy}>
              {busy ? "Please wait…" : action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface NameDialogProps {
  title: string;
  action: string;
  initial?: string;
  hint?: string;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}

export function NameDialog({ title, action, initial = "", hint, onClose, onSave }: NameDialogProps) {
  const [name, setName] = useState(initial);
  return (
    <Question
      title={title}
      action={action}
      onClose={onClose}
      onAnswer={async () => {
        if (!name.trim()) throw new Error("Type a name.");
        if (name.trim() !== initial) await onSave(name.trim());
      }}
    >
      <div className="grid gap-1.5">
        <Input
          aria-label="Name"
          autoFocus
          value={name}
          maxLength={HANDOUT_NAME_MAX}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setName(event.target.value)}
        />
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </Question>
  );
}

interface MoveDialogProps {
  tree: HandoutTree;
  entries: readonly HandoutEntry[];
  /** Where they are now. */
  fromFolderId: string | null;
  onClose: () => void;
  onMove: (toFolderId: string | null) => Promise<void>;
}

export function MoveDialog({ tree, entries, fromFolderId, onClose, onMove }: MoveDialogProps) {
  const [target, setTarget] = useState<string | null>(fromFolderId);
  const chosen = toSelection(entries);
  const choices = [
    { id: null, name: HANDOUT_ROOT_NAME, depth: 0 },
    ...folderList(tree).map(({ folder, depth }) => ({
      id: folder.id,
      name: folder.name,
      depth: depth + 1,
    })),
  ].filter(({ id }) => canMoveTo(tree, chosen, id));

  return (
    <Question
      title={`Move ${entriesLabel(entries)} to`}
      action="Move here"
      onClose={onClose}
      onAnswer={() => onMove(target)}
    >
      <div
        role="radiogroup"
        aria-label="Folder"
        className="max-h-72 overflow-y-auto rounded-md border border-border p-1"
      >
        {choices.map(({ id, name, depth }) => {
          const Icon = id === null ? Home : Folder;
          return (
            <label
              key={id ?? "top"}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm focus-within:ring-2 focus-within:ring-ring",
                target === id ? "bg-primary/10 text-primary" : "hover:bg-muted",
              )}
              style={{ paddingLeft: 8 + depth * 18 }}
            >
              <input
                type="radio"
                name="handout-folder"
                className="sr-only"
                checked={target === id}
                onChange={() => setTarget(id)}
              />
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">{name}</span>
            </label>
          );
        })}
      </div>
    </Question>
  );
}

interface RemoveDialogProps {
  tree: HandoutTree;
  entries: readonly HandoutEntry[];
  onClose: () => void;
  onRemove: (hideFromPatients: boolean) => Promise<void>;
}

export function RemoveDialog({ tree, entries, onClose, onRemove }: RemoveDialogProps) {
  const [hide, setHide] = useState(false);
  const inside = entries.reduce(
    (sum, entry) => sum + (entry.type === "folder" ? tree.countInside(entry.folder.id) : 0),
    0,
  );
  return (
    <Question
      title={`Move ${entriesLabel(entries)} to Trash?`}
      description={[
        inside > 0 ? `${inside === 1 ? "1 handout" : `${inside} handouts`} inside will go too.` : "",
        "You can put it back later.",
      ]
        .filter(Boolean)
        .join(" ")}
      action="Move to Trash"
      destructive
      onClose={onClose}
      onAnswer={() => onRemove(hide)}
    >
      <label className="flex items-start gap-2 text-sm">
        <Checkbox
          className="mt-0.5"
          checked={hide}
          onCheckedChange={(checked) => setHide(checked === true)}
        />
        <span>
          Also hide from patients who already have it
          <span className="block text-xs text-muted-foreground">
            For a guide that is wrong or out of date.
          </span>
        </span>
      </label>
    </Question>
  );
}
