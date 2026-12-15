"use client";

/**
 * Handouts for the patient in a visit: from the doctor's library, or something
 * new. A file from the computer is for this patient only, unless the doctor saves
 * it to the library: only library guides are on the QR page, where a file with a
 * patient's details must never be. A link always goes to the library.
 */

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FolderUp, Upload, X } from "lucide-react";
import { useDropTarget, useFileChoosers, useKeepPageOnDrop } from "@/components/handouts/file-input";
import { HandoutBrowser } from "@/components/handouts/HandoutBrowser";
import { HandoutLinkFields } from "@/components/handouts/HandoutLinkFields";
import { HandoutUploadStatus, useHandoutUpload } from "@/components/handouts/HandoutUploads";
import { useHandoutLink } from "@/components/handouts/useHandoutLink";
import { useVisitHandouts, type VisitHandouts } from "@/components/cockpit/rx/plan/useVisitHandouts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHandoutLibrary } from "@/hooks/queries/useHandoutQueries";
import { createHandout } from "@/lib/api/handouts";
import {
  HANDOUT_FILES_LINE,
  HANDOUT_MAX_MB,
  HANDOUT_PRIVACY_NOTE,
  isVideoFile,
} from "@/lib/handouts";
import { buildHandoutTree, folderList, HANDOUT_ROOT_NAME, pathText } from "@/lib/handout-tree";
import {
  pickedFromDrop,
  planUpload,
  type PickedFile,
  type UploadProblem,
} from "@/lib/handout-upload";
import { queryKeys } from "@/lib/query/keys";
import { cn } from "@/lib/utils";

interface VisitHandoutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VisitHandoutsDialog({ open, onOpenChange }: VisitHandoutsDialogProps) {
  const visit = useVisitHandouts();
  return (
    // It closes by itself when the visit is closed or sent.
    <Dialog open={open && visit.canChange} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[88vh] max-w-4xl flex-col gap-3 p-4 sm:p-6"
        data-testid="visit-handouts"
      >
        <VisitHandoutsWindow visit={visit} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function VisitHandoutsWindow({ visit, onDone }: { visit: VisitHandouts; onDone: () => void }) {
  const [folderId, setFolderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function takeBack(handoutId: string) {
    setError(null);
    try {
      await visit.takeBack(handoutId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove it. Please try again.");
    }
  }

  const nothingGiven = visit.guides.length === 0 && visit.filesForPatient === 0;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Handouts</DialogTitle>
        <DialogDescription>
          Guides from your library print as one QR code on the prescription.
        </DialogDescription>
      </DialogHeader>

      <Tabs defaultValue="library" className="flex min-h-0 flex-1 flex-col">
        <TabsList className="self-start">
          <TabsTrigger value="library">My library</TabsTrigger>
          <TabsTrigger value="new">Add new</TabsTrigger>
        </TabsList>
        <TabsContent value="library" className="mt-3 min-h-0 flex-1 overflow-y-auto data-[state=active]:flex">
          {/* On a short screen the whole tab scrolls, so nothing is cut off. */}
          <HandoutBrowser
            token={visit.token}
            folderId={folderId}
            onFolderChange={setFolderId}
            giving={{
              givenIds: visit.guides.map((guide) => guide.handoutId),
              room: visit.guidesRoom,
              onGive: visit.give,
            }}
            className="h-full min-w-0 flex-1"
          />
        </TabsContent>
        <TabsContent value="new" className="mt-3 min-h-0 flex-1 overflow-y-auto">
          <AddNew visit={visit} folderId={folderId} onFolderChange={setFolderId} />
        </TabsContent>
      </Tabs>

      <div className="flex items-end justify-between gap-3 border-t border-border pt-3">
        <section aria-label="Given at this visit" className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">
            {nothingGiven ? "Nothing given at this visit yet." : "Given at this visit"}
          </p>
          {nothingGiven ? null : (
            <ul className="mt-1 flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
              {visit.guides.map((guide) => (
                <li
                  key={guide.handoutId}
                  className="inline-flex max-w-full items-center gap-1 rounded-full bg-muted py-0.5 pl-2.5 pr-1 text-xs"
                >
                  <span className="truncate">{guide.title}</span>
                  <button
                    type="button"
                    className="rounded-full p-0.5 text-muted-foreground hover:text-destructive focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Remove ${guide.title} from this visit`}
                    onClick={() => void takeBack(guide.handoutId)}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
              {visit.filesForPatient > 0 ? (
                <li className="rounded-full bg-muted px-2.5 py-0.5 text-xs">
                  {visit.filesForPatient === 1 ? "1 file" : `${visit.filesForPatient} files`} for
                  this patient only
                </li>
              ) : null}
            </ul>
          )}
          {error ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </section>
        <Button type="button" onClick={onDone}>
          Done
        </Button>
      </div>
    </>
  );
}

/** Radix Select has no empty value. */
const TOP_LEVEL = "top";

interface AddNewProps {
  visit: VisitHandouts;
  folderId: string | null;
  onFolderChange: (folderId: string | null) => void;
}

function AddNew({ visit, folderId, onFolderChange }: AddNewProps) {
  const queryClient = useQueryClient();
  const tree = buildHandoutTree(useHandoutLibrary(visit.token).data);
  const here = tree.folder(folderId)?.id ?? null;
  const [toLibrary, setToLibrary] = useState(false);
  const [sending, setSending] = useState<{ done: number; total: number } | null>(null);
  const [sent, setSent] = useState(0);
  const [problems, setProblems] = useState<UploadProblem[]>([]);
  const [note, setNote] = useState<string | null>(null);

  const draft = useHandoutLink(visit.token);
  const [savingLink, setSavingLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  /** Gives what was just saved, and says how that went. */
  async function giveSaved(ids: readonly string[]) {
    const given = visit.guides.map((guide) => guide.handoutId);
    const toGive = ids.filter((id) => !given.includes(id));
    if (toGive.length === 0) return;
    if (toGive.length > visit.guidesRoom) {
      setNote("Saved, but this visit cannot hold that many. Pick the ones to give in My library.");
      return;
    }
    try {
      await visit.give(toGive);
      setNote(toGive.length === 1 ? "Saved and given." : "All saved and given.");
    } catch {
      setNote("Saved, but not given yet. Give it from My library.");
    }
  }

  const upload = useHandoutUpload(
    visit.token,
    (added) => void giveSaved(added.map((handout) => handout.id)),
  );

  async function addLink(event: FormEvent) {
    event.preventDefault();
    // The window sits inside the visit page. Its form must not be sent too.
    event.stopPropagation();
    if (busy) return;
    clearMessages();
    if (!draft.link || !draft.title.trim()) {
      setLinkError(draft.link ? "Give the link a name." : "Paste a link.");
      return;
    }
    setSavingLink(true);
    try {
      const { id } = await createHandout(
        visit.token,
        { title: draft.title.trim(), folderId: here },
        { type: "link", url: draft.link },
      );
      draft.clear();
      void queryClient.invalidateQueries({ queryKey: queryKeys.handouts.library() });
      await giveSaved([id]);
    } catch (caught) {
      setLinkError(caught instanceof Error ? caught.message : "Could not save. Please try again.");
    } finally {
      setSavingLink(false);
    }
  }

  async function addForPatient(picked: readonly PickedFile[]) {
    // Names do not matter here, so nothing can be taken already.
    const plan = planUpload(buildHandoutTree(undefined), picked, null);
    const chosen = plan.items.map((item) => item.file);
    const files = chosen.filter((file) => !isVideoFile(file));
    const failed = [
      ...plan.problems,
      ...chosen.filter(isVideoFile).map(({ name }) => ({
        name,
        problem: "A video can only go in your library. Choose that above, then add it again.",
      })),
    ];
    for (const file of files.splice(visit.filesRoom)) {
      failed.push({ name: file.name, problem: "This visit has the most files it can hold." });
    }
    let done = 0;
    // One after another: the first one may still have to start the prescription.
    for (const file of files) {
      setSending({ done, total: files.length });
      try {
        await visit.addFileForPatient(file);
        done += 1;
      } catch {
        failed.push({ name: file.name, problem: "Could not be added. Please try again." });
      }
    }
    setSending(null);
    setSent(done);
    setProblems(failed);
  }

  const busy = upload.busy || sending !== null || savingLink;

  function clearMessages() {
    setNote(null);
    setLinkError(null);
    setSent(0);
    setProblems([]);
  }

  function add(picked: readonly PickedFile[]) {
    if (busy || picked.length === 0) return;
    clearMessages();
    if (toLibrary) upload.start(picked, here);
    else void addForPatient(picked);
  }

  useKeepPageOnDrop();
  const choosers = useFileChoosers(add);
  const drop = useDropTarget(
    (event) => !busy && event.dataTransfer.types.includes("Files"),
    (event) => {
      void pickedFromDrop(event.dataTransfer).then(add, () =>
        setNote("These files could not be read. Please try again."),
      );
    },
  );

  const choice = (value: boolean, label: string, hint: string) => (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm",
        toLibrary === value ? "border-primary bg-primary/5" : "border-border",
      )}
    >
      <input
        type="radio"
        name="visit-handout-for"
        className="mt-1 accent-primary"
        checked={toLibrary === value}
        disabled={busy}
        onChange={() => {
          setToLibrary(value);
          clearMessages();
        }}
      />
      <span>
        {label}
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );

  return (
    <div className="space-y-3 pb-1 pr-1">
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">Who is it for</legend>
        {choice(
          false,
          "Only for this patient",
          "On this patient's prescription link. Not on the QR page, not in your library.",
        )}
        {choice(
          true,
          "Save to my library and give it",
          "You can give it to any patient. It goes on the QR page.",
        )}
      </fieldset>

      {toLibrary ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span id="visit-handout-folder">Save in</span>
          <Select
            value={here ?? TOP_LEVEL}
            disabled={busy}
            onValueChange={(value) => onFolderChange(value === TOP_LEVEL ? null : value)}
          >
            <SelectTrigger className="h-8 w-auto min-w-48 max-w-full" aria-labelledby="visit-handout-folder">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TOP_LEVEL}>{HANDOUT_ROOT_NAME}</SelectItem>
              {folderList(tree).map(({ folder }) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {pathText(tree, folder.id)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div
        className={cn(
          "rounded-md border border-dashed border-border px-4 py-10 text-center",
          drop.isOver && "border-primary bg-primary/5",
        )}
        {...drop.dropProps}
      >
        <p className="text-sm text-foreground">Drop files here</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {toLibrary ? HANDOUT_FILES_LINE : `PDF or photo up to ${HANDOUT_MAX_MB} MB.`}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={choosers.chooseFiles}
          >
            <Upload aria-hidden />
            Choose files
          </Button>
          {toLibrary ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={choosers.chooseFolder}
            >
              <FolderUp aria-hidden />
              Choose a folder
            </Button>
          ) : null}
        </div>
      </div>

      {toLibrary ? (
        <>
          <p className="text-xs text-muted-foreground">{HANDOUT_PRIVACY_NOTE}</p>
          <HandoutUploadStatus upload={upload} />
        </>
      ) : null}
      {sending ? (
        <p className="text-sm" role="status">
          Adding {sending.done + 1} of {sending.total}…
        </p>
      ) : null}
      {sent > 0 ? (
        <p className="text-sm" role="status">
          {sent === 1 ? "1 file" : `${sent} files`} added for this patient.
        </p>
      ) : null}
      {note ? (
        <p className="text-sm" role="status">
          {note}
        </p>
      ) : null}
      {problems.length > 0 ? (
        <ul className="space-y-0.5 text-sm text-destructive" role="alert">
          {problems.map(({ name, problem }, index) => (
            <li key={index} className="break-words">
              <span className="font-medium">{name}</span> {problem}
            </li>
          ))}
        </ul>
      ) : null}

      <form
        aria-label="Add a link"
        className="grid gap-3 border-t border-border pt-3"
        noValidate
        onSubmit={(event) => void addLink(event)}
      >
        <HandoutLinkFields draft={draft} withName={draft.link !== ""} disabled={busy} />
        {draft.link ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" disabled={busy}>
              {savingLink ? "Saving…" : "Save and give"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Saved in {here ? pathText(tree, here) : HANDOUT_ROOT_NAME}, so you can give it again.
            </p>
          </div>
        ) : null}
        {linkError ? (
          <p role="alert" className="text-sm text-destructive">
            {linkError}
          </p>
        ) : null}
      </form>

      {choosers.inputs}
    </div>
  );
}
