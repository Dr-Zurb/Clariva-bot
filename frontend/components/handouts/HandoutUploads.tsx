"use client";

/** Adding files to the library: the question about taken names, progress, and what failed. */

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isVideoFile } from "@/lib/handouts";
import { buildHandoutTree, type HandoutTree } from "@/lib/handout-tree";
import {
  freeTitle,
  planUpload,
  runUpload,
  type PickedFile,
  type UploadItem,
  type UploadProblem,
} from "@/lib/handout-upload";
import { queryKeys } from "@/lib/query/keys";
import type { DoctorHandout, HandoutLibrary } from "@/types/handout";

interface Job {
  items: UploadItem[];
  /** Files that were left out before sending. */
  problems: UploadProblem[];
  toFolderId: string | null;
}

type State =
  | { phase: "idle" }
  | { phase: "asking"; job: Job }
  | { phase: "running"; done: number; total: number; hasVideo: boolean }
  | { phase: "finished"; added: number; problems: UploadProblem[]; retry: Job | null };

export interface HandoutUpload {
  state: State;
  busy: boolean;
  start: (picked: readonly PickedFile[], toFolderId: string | null) => void;
  answer: (choice: "replace" | "both" | "skip" | "cancel") => void;
  retry: () => void;
  dismiss: () => void;
  /** Call on moving elsewhere: drops a plain "added" message, keeps one that lists problems. */
  moveOn: () => void;
}

export function useHandoutUpload(
  token: string,
  /** Called with the new guides once the library has them. */
  onAdded?: (added: DoctorHandout[]) => void,
): HandoutUpload {
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>({ phase: "idle" });
  const onAddedRef = useRef(onAdded);
  useEffect(() => {
    onAddedRef.current = onAdded;
  });

  const currentTree = (): HandoutTree =>
    buildHandoutTree(queryClient.getQueryData<HandoutLibrary>(queryKeys.handouts.library()));

  async function run(job: Job) {
    const total = job.items.length;
    if (total === 0) {
      setState(
        job.problems.length > 0
          ? { phase: "finished", added: 0, problems: job.problems, retry: null }
          : { phase: "idle" },
      );
      return;
    }
    const hasVideo = job.items.some((item) => isVideoFile(item.file));
    const running = (done: number) => setState({ phase: "running", done, total, hasVideo });
    running(0);
    const { added, failed } = await runUpload(
      token,
      currentTree(),
      job.items,
      job.toFolderId,
      running,
    );
    await queryClient.invalidateQueries({ queryKey: queryKeys.handouts.library() });
    setState({
      phase: "finished",
      added: added.length,
      problems: [
        ...job.problems,
        ...failed.map(({ item, problem }) => ({ name: item.file.name, problem })),
      ],
      retry:
        failed.length > 0
          ? { items: failed.map(({ item }) => item), problems: job.problems, toFolderId: job.toFolderId }
          : null,
    });
    if (added.length > 0) onAddedRef.current?.(added);
  }

  return {
    state,
    busy: state.phase === "running" || state.phase === "asking",
    start(picked, toFolderId) {
      if (state.phase === "running" || picked.length === 0) return;
      const job = { ...planUpload(currentTree(), picked, toFolderId), toFolderId };
      if (job.items.some((item) => item.existing)) setState({ phase: "asking", job });
      else void run(job);
    },
    answer(choice) {
      if (state.phase !== "asking") return;
      const { job } = state;
      if (choice === "cancel") setState({ phase: "idle" });
      else if (choice === "replace") void run(job);
      else if (choice === "skip") {
        void run({ ...job, items: job.items.filter((item) => !item.existing) });
      } else {
        const tree = currentTree();
        const items = job.items.map((item) => {
          if (!item.existing) return item;
          const there = tree.handoutsIn(tree.folder(item.existing.folderId)?.id ?? null);
          const taken = there.map((handout) => handout.title);
          return { ...item, title: freeTitle(item.title, taken), existing: null };
        });
        void run({ ...job, items });
      }
    },
    retry() {
      if (state.phase === "finished" && state.retry) void run(state.retry);
    },
    dismiss: () => setState({ phase: "idle" }),
    moveOn: () =>
      setState((now) =>
        now.phase === "finished" && now.problems.length === 0 ? { phase: "idle" } : now,
      ),
  };
}

const files = (count: number): string => (count === 1 ? "1 file" : `${count} files`);

export function HandoutUploadStatus({ upload }: { upload: HandoutUpload }) {
  const { state } = upload;
  if (state.phase === "idle") return null;

  if (state.phase === "asking") {
    const taken = state.job.items.filter((item) => item.existing);
    const one = taken.length === 1;
    return (
      <Dialog open onOpenChange={(open) => !open && upload.answer("cancel")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {one ? "This name is already in the folder" : `${taken.length} names are already there`}
            </DialogTitle>
            <DialogDescription>
              Replace puts the new file in place of the old one. Patients who already have it will
              see the new file.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-48 list-inside list-disc overflow-y-auto text-sm">
            {taken.map((item, index) => (
              <li key={index} className="break-words">
                {[...item.path, item.title].join(" › ")}
              </li>
            ))}
          </ul>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="ghost" onClick={() => upload.answer("skip")}>
              {one ? "Skip it" : "Skip these"}
            </Button>
            <Button type="button" variant="outline" onClick={() => upload.answer("both")}>
              Keep both
            </Button>
            <Button type="button" onClick={() => upload.answer("replace")}>
              Replace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  if (state.phase === "running") {
    return (
      <div className="rounded-md border border-border px-3 py-2" role="status">
        <p className="text-sm">
          Adding {Math.min(state.done + 1, state.total)} of {state.total}…
          {state.hasVideo ? " A video can take a few minutes. Please keep this page open." : null}
        </p>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className="h-full bg-primary transition-[width]"
            style={{ width: `${(state.done / state.total) * 100}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 rounded-md border border-border px-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <p role="status">
          {state.added > 0 ? `${files(state.added)} added.` : null}{" "}
          {state.problems.length > 0 ? `${files(state.problems.length)} not added:` : null}
        </p>
        {state.problems.length > 0 ? (
          <ul className="mt-1 max-h-32 space-y-0.5 overflow-y-auto text-xs text-muted-foreground">
            {state.problems.map(({ name, problem }, index) => (
              <li key={index} className="break-words">
                <span className="font-medium text-foreground">{name}</span> {problem}
              </li>
            ))}
          </ul>
        ) : null}
        {state.retry ? (
          <Button type="button" size="sm" variant="outline" className="mt-2" onClick={upload.retry}>
            Try again
          </Button>
        ) : null}
      </div>
      <button
        type="button"
        className="rounded p-0.5 text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Close message"
        onClick={upload.dismiss}
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
