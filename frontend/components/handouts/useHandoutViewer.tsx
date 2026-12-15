"use client";

/** Opens a guide in the app: files in the same popup as reports, videos in a player. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AttachmentViewerDialog,
  type AttachmentViewerFile,
} from "@/components/cockpit/rx/media/AttachmentViewerDialog";
import { useAttachmentFiles } from "@/components/cockpit/rx/media/useAttachmentFiles";
import { HandoutVideo } from "@/components/handouts/HandoutVideo";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { openInNewTab } from "@/lib/open-in-new-tab";
import type { DoctorHandout, HandoutKind } from "@/types/handout";

type ViewableHandout = Pick<DoctorHandout, "id" | "title" | "kind" | "linkHost" | "youtubeId">;

/** The viewer only needs to know a photo from a PDF. Null for what it cannot show. */
const FILE_TYPE: Record<HandoutKind, string | null> = {
  pdf: "application/pdf",
  image: "image/*",
  video: null,
  link: null,
};

const playsHere = (handout: ViewableHandout): boolean =>
  Boolean(handout.youtubeId) || (handout.kind === "video" && handout.linkHost === null);

export function useHandoutViewer(
  requestUrl: (handoutId: string) => Promise<string>,
  hasPdf: boolean,
): {
  /**
   * `among` is what Previous and Next step through. Any other site opens in a new
   * tab, because other sites do not let themselves be shown in here.
   */
  open: (handoutId: string, among: readonly ViewableHandout[]) => Promise<void>;
  /** Put this on the page. */
  viewer: ReactNode;
} {
  const { store } = useAttachmentFiles(requestUrl, hasPdf);
  // Kept as it was on opening, so a list that refreshes does not close the popup.
  const [files, setFiles] = useState<AttachmentViewerFile[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [video, setVideo] = useState<{ handout: ViewableHandout; url: string | null } | null>(null);
  /** The button to go back to. The popup has none of its own. */
  const opener = useRef<HTMLElement | null>(null);

  // A guide can be replaced under the same id, so nothing is kept for next time.
  useEffect(() => {
    if (openId === null) store.clear();
  }, [openId, store]);

  async function play(handout: ViewableHandout) {
    opener.current = document.activeElement as HTMLElement | null;
    setVideo({ handout, url: null });
    try {
      const url = await requestUrl(handout.id);
      // It may have been closed while the link was on its way.
      setVideo((now) => (now?.handout === handout ? { handout, url } : now));
    } catch (error) {
      setVideo(null);
      throw error;
    }
  }

  return {
    async open(handoutId, among) {
      const handout = among.find(({ id }) => id === handoutId);
      if (handout && playsHere(handout)) return play(handout);
      const viewable = among.filter(({ kind }) => FILE_TYPE[kind] !== null);
      if (!viewable.some(({ id }) => id === handoutId)) {
        await openInNewTab(() => requestUrl(handoutId));
        return;
      }
      setFiles(
        viewable.map(({ id, title, kind }) => ({ id, name: title, fileType: FILE_TYPE[kind] })),
      );
      setOpenId(handoutId);
    },
    viewer: (
      <>
        <AttachmentViewerDialog
          files={files}
          openId={openId}
          onOpenIdChange={setOpenId}
          store={store}
        />
        <Dialog open={video !== null} onOpenChange={(open) => !open && setVideo(null)}>
          <DialogContent
            className="max-w-3xl gap-3"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              opener.current?.focus();
            }}
          >
            <DialogTitle className="break-words pr-6 text-base">{video?.handout.title}</DialogTitle>
            <DialogDescription className="sr-only">Video</DialogDescription>
            {video?.url ? (
              <HandoutVideo
                title={video.handout.title}
                youtubeId={video.handout.youtubeId}
                url={video.url}
              />
            ) : (
              <div
                role="status"
                aria-label="Opening the video"
                className="aspect-video w-full animate-pulse rounded-md bg-muted"
              />
            )}
          </DialogContent>
        </Dialog>
      </>
    ),
  };
}
