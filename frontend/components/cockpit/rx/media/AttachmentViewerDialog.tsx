"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
} from "lucide-react";
import {
  AttachmentViewerBody,
  ViewerLoading,
  type AttachmentViewerBodyHandle,
} from "@/components/cockpit/rx/media/AttachmentViewerBody";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  LINK_FRESH_MS,
  type AttachmentFileStore,
} from "@/lib/cockpit/attachment-file-store";
import { cn } from "@/lib/utils";

export interface AttachmentViewerFile {
  id: string;
  name: string;
  fileType: string | null;
}

export interface AttachmentViewerDialogProps {
  /** Files the Previous / Next buttons step through. */
  files: readonly AttachmentViewerFile[];
  /** The file on show, or null when the popup is closed. */
  openId: string | null;
  onOpenIdChange: (id: string | null) => void;
  /** Where the files come from. One already in memory shows at once. */
  store: AttachmentFileStore;
}

interface FileLink {
  id: string;
  url: string;
  at: number;
}

/**
 * Shows an uploaded photo or PDF in a popup over the Rx pad. The file is the
 * original upload, drawn in the browser; "Open original" opens it in a new tab.
 * The viewing tools live in `AttachmentViewerBody`.
 * PHI-safe: never logs file names or signed links.
 */
export function AttachmentViewerDialog({
  files,
  openId,
  onOpenIdChange,
  store,
}: AttachmentViewerDialogProps) {
  const index = files.findIndex((item) => item.id === openId);
  const file = index >= 0 ? files[index]! : null;
  const fileId = file?.id ?? null;

  const nextId = index >= 0 ? (files[index + 1]?.id ?? null) : null;

  /** The signed link, for "Open original". */
  const [link, setLink] = useState<FileLink | null>(null);
  /** The file's address in memory. */
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(
    null
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<AttachmentViewerBodyHandle>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setLink(null);
    setFailed(false);
    if (!fileId) return;
    let cancelled = false;
    store
      .load(fileId)
      .then((url) => {
        if (!cancelled) setLoaded({ id: fileId, url });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    // Asked for on every opening, without waiting on it: this request is what
    // puts the opening in the access log.
    store
      .link(fileId, { renew: true })
      .then((url) => {
        if (!cancelled) setLink({ id: fileId, url, at: Date.now() });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [fileId, attempt, store]);

  const currentLink = link && link.id === fileId ? link : null;
  const fileUrl = !fileId
    ? null
    : loaded?.id === fileId
      ? loaded.url
      : store.peek(fileId);

  // While this file is read, fetch the one the next arrow leads to.
  const isShown = fileUrl !== null && !failed;
  useEffect(() => {
    if (isShown && nextId) store.prefetch(nextId);
  }, [isShown, nextId, store]);

  const retry = () => {
    if (fileId) store.drop(fileId);
    setLoaded(null);
    setAttempt((count) => count + 1);
  };
  const hasMany = files.length > 1;

  const step = (by: 1 | -1) => {
    const next = files[index + by];
    if (next) onOpenIdChange(next.id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // React sends keys from this popup up to the card that opened it.
    event.stopPropagation();
    if (bodyRef.current?.handleKey(event)) return;
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  };

  const handleOpenOriginal = (event: MouseEvent<HTMLAnchorElement>) => {
    // A fresh link opens as a plain link, which no browser blocks.
    if (!currentLink || Date.now() - currentLink.at < LINK_FRESH_MS) return;
    event.preventDefault();
    void (async () => {
      try {
        const url = await store.link(currentLink.id);
        window.open(url, "_blank", "noopener,noreferrer");
      } catch {
        setFailed(true);
      }
    })();
  };

  return (
    <Dialog
      open={file !== null}
      onOpenChange={(open) => {
        if (!open) onOpenIdChange(null);
      }}
    >
      <DialogContent
        ref={contentRef}
        className={cn(
          "flex flex-col gap-2 p-4 transition-none",
          expanded
            ? "h-[100dvh] w-screen max-w-none sm:max-w-none sm:rounded-none"
            : "h-[92vh] max-w-5xl sm:max-w-5xl"
        )}
        onKeyDown={handleKeyDown}
        onEscapeKeyDown={(event) => {
          if (bodyRef.current?.closeFind()) event.preventDefault();
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current = document.activeElement as HTMLElement | null;
          contentRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current?.focus({ preventScroll: true });
        }}
        data-testid="attachment-viewer"
      >
        <DialogHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pr-8 text-left">
          <div className="min-w-0 flex-1 basis-40">
            <DialogTitle className="truncate text-base leading-snug">
              {file?.name}
            </DialogTitle>
            <DialogDescription className={hasMany ? "text-xs" : "sr-only"}>
              {hasMany
                ? `File ${index + 1} of ${files.length}`
                : "The file as it was uploaded."}
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {hasMany ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => step(-1)}
                  disabled={index <= 0}
                  aria-label="Previous file"
                >
                  <ChevronLeft aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => step(1)}
                  disabled={index >= files.length - 1}
                  aria-label="Next file"
                >
                  <ChevronRight aria-hidden />
                </Button>
              </>
            ) : null}
            {currentLink ? (
              <a
                href={currentLink.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenOriginal}
                className={buttonVariants({ variant: "outline", size: "sm" })}
                data-testid="attachment-viewer-original"
              >
                <ExternalLink aria-hidden />
                Open original
              </a>
            ) : (
              // Holds its place while the link is on its way, so the arrows
              // beside it never move under the pointer.
              <Button type="button" variant="outline" size="sm" disabled>
                <ExternalLink aria-hidden />
                Open original
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="hidden h-8 w-8 sm:inline-flex"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? "Smaller window" : "Full window"}
              title={expanded ? "Smaller window" : "Full window"}
            >
              {expanded ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
            </Button>
          </div>
        </DialogHeader>

        {failed ? (
          <div
            role="alert"
            className="flex flex-1 flex-col items-center gap-3 rounded-md border border-border/70 bg-muted/30 px-3 py-10 text-center text-sm text-foreground"
          >
            <p>Could not load this file.</p>
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              Try again
            </Button>
          </div>
        ) : file && fileUrl ? (
          <AttachmentViewerBody
            key={fileUrl}
            ref={bodyRef}
            file={file}
            url={fileUrl}
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="flex-1 rounded-md border border-border/70 bg-muted/30">
            <ViewerLoading />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
