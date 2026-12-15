"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createAttachmentFileStore,
  savesData,
  type AttachmentFileStore,
} from "@/lib/cockpit/attachment-file-store";
import { preloadPdfReader } from "@/lib/cockpit/report-pdf";

/** A mouse passing over a file on its way elsewhere should not fetch it. */
const HOVER_DELAY_MS = 100;
const READER_DELAY_MS = 1500;

/** Spread on a file's thumbnail button to start fetching before the click. */
export interface FetchAheadProps {
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onPointerDown: () => void;
}

/**
 * The files of one strip, kept in memory while the strip is on the page. A
 * folded section stays on the page, so this lasts until the visit is left.
 */
export function useAttachmentFiles(
  requestLink: (id: string) => Promise<string>,
  hasPdf: boolean
): {
  store: AttachmentFileStore;
  fetchAhead: (id: string) => FetchAheadProps;
} {
  const requestLinkRef = useRef(requestLink);
  useEffect(() => {
    requestLinkRef.current = requestLink;
  }, [requestLink]);

  const [store] = useState(() =>
    createAttachmentFileStore((id) => requestLinkRef.current(id))
  );
  const hoverRef = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearTimeout(hoverRef.current);
      store.clear();
    },
    [store]
  );

  // Get the PDF reader ready once the page has settled.
  useEffect(() => {
    if (!hasPdf || savesData()) return;
    const timer = window.setTimeout(() => {
      preloadPdfReader().catch(() => undefined);
    }, READER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [hasPdf]);

  const fetchAhead = useCallback(
    (id: string): FetchAheadProps => ({
      onPointerEnter: () => {
        window.clearTimeout(hoverRef.current);
        hoverRef.current = window.setTimeout(
          () => store.prefetch(id),
          HOVER_DELAY_MS
        );
      },
      onPointerLeave: () => window.clearTimeout(hoverRef.current),
      onPointerDown: () => store.prefetch(id),
    }),
    [store]
  );

  return { store, fetchAhead };
}
