"use client";

/** Adds a link to the library, or puts a newer file or link in a guide. */

import { useState, type FormEvent } from "react";
import { HandoutLinkFields } from "@/components/handouts/HandoutLinkFields";
import { useHandoutLink } from "@/components/handouts/useHandoutLink";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createHandout, replaceHandout } from "@/lib/api/handouts";
import {
  HANDOUT_FILE_TYPES,
  HANDOUT_FILES_LINE,
  HANDOUT_PRIVACY_NOTE,
  handoutFileProblem,
  isVideoFile,
} from "@/lib/handouts";
import type { DoctorHandout, HandoutSource } from "@/types/handout";

export type HandoutSourceTask =
  | { type: "link"; folderId: string | null }
  | { type: "replace"; handout: DoctorHandout };

interface HandoutSourceDialogProps {
  token: string;
  /** Null when closed. */
  task: HandoutSourceTask | null;
  onClose: () => void;
  onSaved: () => void;
}

export function HandoutSourceDialog({ token, task, onClose, onSaved }: HandoutSourceDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={task !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        {task ? (
          <SourceForm
            token={token}
            task={task}
            busy={busy}
            setBusy={setBusy}
            onClose={onClose}
            onSaved={onSaved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

interface SourceFormProps extends Omit<HandoutSourceDialogProps, "task"> {
  task: HandoutSourceTask;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}

function SourceForm({ token, task, busy, setBusy, onClose, onSaved }: SourceFormProps) {
  const replacing = task.type === "replace" ? task.handout : null;
  const [sourceType, setSourceType] = useState<HandoutSource["type"]>(
    replacing && replacing.linkHost === null ? "file" : "link",
  );
  const [file, setFile] = useState<File | null>(null);
  const draft = useHandoutLink(token);
  const [error, setError] = useState<string | null>(null);

  function problem(): string | null {
    if (sourceType === "file") return file ? handoutFileProblem(file) : "Choose a file.";
    if (!draft.link) return "Paste a link.";
    if (!replacing && !draft.title.trim()) return "Give the link a name.";
    return null;
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    // The dialog can sit inside the visit page. Its form must not be sent too.
    event.stopPropagation();
    const found = problem();
    setError(found);
    if (found || busy) return;
    const source: HandoutSource =
      sourceType === "file" ? { type: "file", file: file! } : { type: "link", url: draft.link };
    setBusy(true);
    try {
      if (task.type === "replace") await replaceHandout(token, task.handout.id, source);
      else {
        const place = { title: draft.title.trim(), folderId: task.folderId };
        await createHandout(token, place, source);
      }
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void save(event)} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{replacing ? "Replace" : "Add a link"}</DialogTitle>
        <DialogDescription>
          {replacing ? (
            <>
              <span className="font-medium text-foreground">{replacing.title}. </span>
              Patients who already have this guide will see the new one.
            </>
          ) : (
            "Patients open it from the QR code on the prescription."
          )}
        </DialogDescription>
      </DialogHeader>

      {replacing ? (
        <div className="flex gap-2" role="group" aria-label="File or link">
          {(["file", "link"] as const).map((type) => (
            <Button
              key={type}
              type="button"
              size="sm"
              variant={sourceType === type ? "default" : "outline"}
              aria-pressed={sourceType === type}
              disabled={busy}
              onClick={() => {
                setSourceType(type);
                setError(null);
              }}
            >
              {type === "file" ? "File" : "Link"}
            </Button>
          ))}
        </div>
      ) : null}

      {sourceType === "file" ? (
        <div className="grid gap-1.5">
          <Label htmlFor="handout-file">New file</Label>
          <Input
            id="handout-file"
            type="file"
            accept={HANDOUT_FILE_TYPES.join(",")}
            disabled={busy}
            onChange={(event) => {
              const next = event.target.files?.[0] ?? null;
              setFile(next);
              setError(next ? handoutFileProblem(next) : null);
            }}
          />
          <p className="text-xs text-muted-foreground">{HANDOUT_FILES_LINE}</p>
        </div>
      ) : (
        <HandoutLinkFields draft={draft} withName={!replacing} disabled={busy} />
      )}

      <p className="text-xs text-muted-foreground">{HANDOUT_PRIVACY_NOTE}</p>
      {busy && file && isVideoFile(file) ? (
        <p role="status" className="text-sm">
          A video can take a few minutes. Please keep this page open.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <DialogFooter className="gap-2 sm:space-x-0">
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : replacing ? "Replace" : "Add link"}
        </Button>
      </DialogFooter>
    </form>
  );
}
