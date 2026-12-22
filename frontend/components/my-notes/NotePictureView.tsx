"use client";

/** A picture among the lines of a page: small in its place, large when pressed. */

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { ImageOff, Maximize2, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PictureNode } from "@/lib/my-notes/editor";
import type { NotePictures, PictureView } from "@/lib/my-notes/note-pictures";
import { cn } from "@/lib/utils";
import type { NotePicture } from "@/types/own-note";

interface PictureTools {
  pictures: NotePictures;
  /** The tallest a picture is among the lines, in rem. */
  tallest: number;
  onLook: (id: string) => void;
}

export const PictureContext = createContext<PictureTools | null>(null);

function usePicture(pictures: NotePictures, id: string): PictureView {
  const read = () => pictures.view(id);
  return useSyncExternalStore(pictures.subscribe, read, read);
}

const PROBLEMS: Partial<Record<PictureView["state"], string>> = {
  waiting: "Not saved yet",
  refused: "Not saved",
  gone: "Picture not found",
};

const CORNER_BUTTON =
  "inline-flex h-9 w-9 items-center justify-center rounded-md bg-background/90 text-foreground shadow-sm hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7 sm:w-7";

function InPage({ node, selected, deleteNode }: NodeViewProps) {
  const { id, width, height } = node.attrs.picture as NotePicture;
  const { pictures, tallest, onLook } = useContext(PictureContext)!;
  const { url, state, reason } = usePicture(pictures, id);

  useEffect(() => void pictures.load(id), [id, pictures]);

  const problem = PROBLEMS[state];
  return (
    <NodeViewWrapper className="py-1.5" data-drag-handle="">
      <div
        className={cn(
          "group relative min-h-24 min-w-40 max-w-full overflow-hidden rounded-lg border border-border bg-muted",
          selected && "ring-2 ring-primary",
        )}
        // Its place is kept at the right size before it has loaded.
        style={{
          width: `min(${width}px, ${((tallest * width) / height).toFixed(2)}rem)`,
          aspectRatio: `${width} / ${height}`,
        }}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a private link that runs out
          <img
            src={url}
            alt="Picture in your notes"
            draggable={false}
            onClick={() => onLook(id)}
            onError={() => void pictures.didNotShow(id)}
            className="h-full w-full cursor-zoom-in object-contain"
          />
        ) : state === "gone" ? (
          <ImageOff
            className="absolute inset-0 m-auto h-6 w-6 text-muted-foreground"
            aria-hidden
          />
        ) : null}
        <div
          className={cn(
            "absolute right-1.5 top-1.5 flex gap-1 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0",
            selected && "[@media(hover:hover)]:opacity-100",
          )}
        >
          {url ? (
            <button
              type="button"
              aria-label="Open picture"
              title="Open"
              onClick={() => onLook(id)}
              className={CORNER_BUTTON}
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Remove picture"
            title="Remove"
            onClick={() => deleteNode()}
            className={CORNER_BUTTON}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {problem || state === "saving" ? (
          <div
            role={problem ? "alert" : undefined}
            className={cn(
              "absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-x-2 bg-background/90 px-2 py-1 text-xs",
              problem ? "text-destructive" : "text-muted-foreground",
            )}
          >
            <span>{problem ? [problem, reason].filter(Boolean).join(": ") : "Saving…"}</span>
            {state === "waiting" || state === "gone" ? (
              <button
                type="button"
                onClick={() => void pictures.tryAgain(id)}
                className="min-h-8 font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0"
              >
                Try again
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </NodeViewWrapper>
  );
}

export const PictureInPage = PictureNode.extend({
  addNodeView: () => ReactNodeViewRenderer(InPage),
});

interface LargePictureProps {
  pictures: NotePictures;
  id: string;
  onClose: () => void;
}

export function LargePicture({ pictures, id, onClose }: LargePictureProps) {
  const { url } = usePicture(pictures, id);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="w-fit max-w-[96vw] gap-0 rounded-lg p-2 pt-11"
      >
        <DialogTitle className="absolute left-4 top-3 text-sm font-medium">Picture</DialogTitle>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a private link that runs out
          <img
            src={url}
            alt="Picture in your notes"
            onError={() => void pictures.didNotShow(id)}
            className="max-h-[calc(92dvh-3.5rem)] max-w-full rounded object-contain"
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
