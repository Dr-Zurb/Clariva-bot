"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { AttachmentViewerFile } from "@/components/cockpit/rx/media/AttachmentViewerDialog";
import {
  ViewerImagePage,
  ViewerPdfPage,
} from "@/components/cockpit/rx/media/AttachmentViewerPage";
import {
  AttachmentViewerFindBar,
  AttachmentViewerPasswordForm,
  AttachmentViewerToolbar,
} from "@/components/cockpit/rx/media/AttachmentViewerToolbar";
import {
  clampZoom,
  downloadName,
  findMatches,
  fitPageZoom,
  matchBoxes,
  readPageText,
  stepZoom,
  turnRight,
  turnedRatio,
  type PageText,
  type Rotation,
  type TextMatch,
} from "@/lib/cockpit/attachment-viewer";
import { printImage } from "@/lib/cockpit/print-image";
import {
  isPdfPasswordError,
  loadReportPdf,
  type PdfPage,
} from "@/lib/cockpit/report-pdf";

/** The scroll area's own padding (p-2), both sides. */
const SCROLL_PADDING_PX = 16;
const KEY_PAN_PX = 80;
const DOUBLE_CLICK_ZOOM = 2;
const NO_MATCHES: readonly TextMatch[] = [];

export interface AttachmentViewerBodyHandle {
  /** Runs a viewing shortcut. Returns true when the key is used up here. */
  handleKey: (event: KeyboardEvent<HTMLElement>) => boolean;
  /** Closes Find if it is open. Returns false when there was nothing to close. */
  closeFind: () => boolean;
}

export interface AttachmentViewerBodyProps {
  file: AttachmentViewerFile;
  /** The file's address in memory, so print and download need no new fetch. */
  url: string;
  onError: () => void;
}

/** The point to hold still while the zoom changes. */
interface ZoomAnchor {
  pageIndex: number;
  /** Position within that page, 0 to 1. */
  fx: number;
  fy: number;
  /** Position within the scroll area, in pixels. */
  x: number;
  y: number;
}

/**
 * The file and its viewing tools. Mount with a `key` per file address: zoom, turn and
 * find start afresh for each file. Tools change only how the file is shown.
 * The uploaded file, and its light and colours, are never altered.
 */
export const AttachmentViewerBody = forwardRef<
  AttachmentViewerBodyHandle,
  AttachmentViewerBodyProps
>(function AttachmentViewerBody({ file, url, onError }, ref) {
  const isImage = file.fileType?.startsWith("image/") ?? false;
  const scrollRef = useRef<HTMLDivElement>(null);
  const onErrorRef = useRef(onError);

  /** Page 1 comes first. The rest are null for the moment they take to follow. */
  const [pdfPages, setPdfPages] = useState<(PdfPage | null)[] | null>(null);
  const [ratios, setRatios] = useState<number[]>([]);
  const [password, setPassword] = useState<string | undefined>();
  const [lock, setLock] = useState<"none" | "asked" | "wrong">("none");
  const [opening, setOpening] = useState(false);

  const [box, setBox] = useState({ width: 0, height: 0 });
  const [customZoom, setCustomZoom] = useState(1);
  /** The page that "Fit page" is fitting, or null when it is off. */
  const [fitIndex, setFitIndex] = useState<number | null>(null);
  const [rotation, setRotation] = useState<Rotation>(0);
  const [pageIndex, setPageIndex] = useState(0);

  const [findOpen, setFindOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [texts, setTexts] = useState<PageText[] | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const [busy, setBusy] = useState<"print" | "download" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const ready = isImage ? ratios.length > 0 : pdfPages !== null;
  const zoom =
    fitIndex === null
      ? customZoom
      : fitPageZoom(turnedRatio(ratios[fitIndex] ?? 1, rotation), box);
  const pageWidth = box.width > 0 ? Math.floor(box.width * zoom) : null;

  // --- Opening the file -----------------------------------------------------

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    if (isImage) return;
    let cancelled = false;
    setOpening(true);
    void (async () => {
      try {
        const doc = await loadReportPdf(url, password);
        const show = (pages: (PdfPage | null)[]) => {
          if (cancelled) return;
          const shapes = pages.map((page) => {
            if (!page) return null;
            const { width, height } = page.getViewport({ scale: 1 });
            return width / height;
          });
          setRatios(shapes.map((shape) => shape ?? shapes[0] ?? 1));
          setPdfPages(pages);
          setLock("none");
        };
        const first = await doc.getPage(1);
        const rest = Array.from({ length: doc.numPages - 1 }, (_, i) => i + 2);
        show([first, ...rest.map(() => null)]);
        if (rest.length > 0) {
          show([
            first,
            ...(await Promise.all(rest.map((n) => doc.getPage(n)))),
          ]);
        }
      } catch (err) {
        if (cancelled) return;
        if (isPdfPasswordError(err)) setLock(password ? "wrong" : "asked");
        else onErrorRef.current();
      } finally {
        if (!cancelled) setOpening(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isImage, password, url]);

  // Moving to the next file by key, or unlocking one, leaves focus on the popup
  // itself. Put it on the file so the up and down keys scroll straight away.
  useEffect(() => {
    const active = document.activeElement;
    if (
      !active ||
      active === document.body ||
      active.getAttribute("role") === "dialog"
    ) {
      scrollRef.current?.focus({ preventScroll: true });
    }
  }, [ready]);

  // --- Zoom, turn and pages ---------------------------------------------------

  const slots = useCallback(
    () =>
      Array.from(
        scrollRef.current?.querySelectorAll<HTMLElement>(
          "[data-viewer-page]"
        ) ?? []
      ),
    []
  );

  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  const anchorRef = useRef<ZoomAnchor | null>(null);

  /** Remembers what is under a point (the middle by default) before a zoom. */
  const holdPoint = useCallback(
    (clientX?: number, clientY?: number) => {
      const scroller = scrollRef.current;
      if (!scroller) return;
      const rect = scroller.getBoundingClientRect();
      const x =
        clientX === undefined ? scroller.clientWidth / 2 : clientX - rect.left;
      const y =
        clientY === undefined ? scroller.clientHeight / 2 : clientY - rect.top;
      const top = scroller.scrollTop + y;
      const left = scroller.scrollLeft + x;
      const all = slots();
      let index = all.findIndex(
        (slot) => slot.offsetTop + slot.offsetHeight >= top
      );
      if (index === -1) index = all.length - 1;
      const slot = all[index];
      if (!slot || !slot.offsetWidth || !slot.offsetHeight) return;
      anchorRef.current = {
        pageIndex: index,
        fx: (left - slot.offsetLeft) / slot.offsetWidth,
        fy: (top - slot.offsetTop) / slot.offsetHeight,
        x,
        y,
      };
    },
    [slots]
  );

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    let last = "";
    const measure = () => {
      const width = scroller.clientWidth - SCROLL_PADDING_PX;
      const height = scroller.clientHeight - SCROLL_PADDING_PX;
      if (last === `${width}x${height}`) return;
      last = `${width}x${height}`;
      // Keep the doctor's place when the popup itself changes size.
      holdPoint();
      setBox({ width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [holdPoint]);

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const anchor = anchorRef.current;
    anchorRef.current = null;
    if (!scroller || !anchor) return;
    const slot = slots()[anchor.pageIndex];
    if (!slot) return;
    scroller.scrollLeft =
      slot.offsetLeft + anchor.fx * slot.offsetWidth - anchor.x;
    scroller.scrollTop =
      slot.offsetTop + anchor.fy * slot.offsetHeight - anchor.y;
  }, [box, pageWidth, slots]);

  const zoomTo = useCallback(
    (next: number, clientX?: number, clientY?: number) => {
      const clamped = clampZoom(next);
      if (clamped !== zoomRef.current) holdPoint(clientX, clientY);
      zoomRef.current = clamped;
      setFitIndex(null);
      setCustomZoom(clamped);
    },
    [holdPoint]
  );

  const goToPage = useCallback(
    (index: number) => {
      const scroller = scrollRef.current;
      const slot = slots()[index];
      if (!scroller || !slot) return;
      scroller.scrollTop = slot.offsetTop - SCROLL_PADDING_PX / 2;
      setPageIndex(index);
    },
    [slots]
  );

  // Turning or fitting changes every page's height. Stay on the page in view.
  const stayOnPageRef = useRef<number | null>(null);
  const rotate = () => {
    stayOnPageRef.current = pageIndex;
    setRotation(turnRight);
  };
  const fitPage = () => {
    if (fitIndex === pageIndex) {
      goToPage(pageIndex);
      return;
    }
    stayOnPageRef.current = pageIndex;
    setFitIndex(pageIndex);
  };
  useLayoutEffect(() => {
    if (stayOnPageRef.current === null) return;
    goToPage(stayOnPageRef.current);
    stayOnPageRef.current = null;
  }, [fitIndex, goToPage, rotation]);

  const scrollFrameRef = useRef(0);
  useEffect(() => () => cancelAnimationFrame(scrollFrameRef.current), []);
  const handleScroll = () => {
    cancelAnimationFrame(scrollFrameRef.current);
    scrollFrameRef.current = requestAnimationFrame(() => {
      const scroller = scrollRef.current;
      if (!scroller) return;
      const middle = scroller.scrollTop + scroller.clientHeight / 2;
      const index = slots().findIndex(
        (slot) => slot.offsetTop + slot.offsetHeight >= middle
      );
      if (index !== -1) setPageIndex(index);
    });
  };

  // Trackpad pinch (which browsers send as Ctrl + wheel), Ctrl or ⌘ + wheel,
  // and two fingers on a touch screen. These must be able to stop the browser
  // from zooming the whole app, so they cannot be React handlers.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    let pinch: { distance: number; zoom: number } | null = null;
    const distanceOf = (touches: TouchList) =>
      Math.hypot(
        touches[0]!.clientX - touches[1]!.clientX,
        touches[0]!.clientY - touches[1]!.clientY
      );
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const delta = Math.max(-25, Math.min(25, event.deltaY));
      zoomTo(
        zoomRef.current * Math.exp(-delta * 0.01),
        event.clientX,
        event.clientY
      );
    };
    const onTouchStart = (event: TouchEvent) => {
      pinch =
        event.touches.length === 2
          ? { distance: distanceOf(event.touches), zoom: zoomRef.current }
          : null;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!pinch || event.touches.length !== 2 || !pinch.distance) return;
      event.preventDefault();
      const [a, b] = [event.touches[0]!, event.touches[1]!];
      zoomTo(
        (pinch.zoom * distanceOf(event.touches)) / pinch.distance,
        (a.clientX + b.clientX) / 2,
        (a.clientY + b.clientY) / 2
      );
    };
    scroller.addEventListener("wheel", onWheel, { passive: false });
    scroller.addEventListener("touchstart", onTouchStart, { passive: true });
    scroller.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      scroller.removeEventListener("wheel", onWheel);
      scroller.removeEventListener("touchstart", onTouchStart);
      scroller.removeEventListener("touchmove", onTouchMove);
    };
  }, [zoomTo]);

  // Dragging with the mouse moves the page. Touch screens scroll by themselves.
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!ready || event.pointerType !== "mouse" || event.button !== 0) return;
    const scroller = event.currentTarget;
    const rect = scroller.getBoundingClientRect();
    // A press on the scroll bar is not a drag.
    if (
      event.clientX - rect.left > scroller.clientWidth ||
      event.clientY - rect.top > scroller.clientHeight
    ) {
      return;
    }
    dragRef.current = {
      x: scroller.scrollLeft + event.clientX,
      y: scroller.scrollTop + event.clientY,
    };
    scroller.setPointerCapture?.(event.pointerId);
  };
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    event.currentTarget.scrollLeft = dragRef.current.x - event.clientX;
    event.currentTarget.scrollTop = dragRef.current.y - event.clientY;
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  // --- Find -------------------------------------------------------------------

  const canFind = !isImage;
  useEffect(() => {
    if (!findOpen || texts || !pdfPages?.every((page) => page !== null)) return;
    let cancelled = false;
    void (async () => {
      const next = await Promise.all(
        pdfPages.map((page) =>
          readPageText(page!).catch(() => ({ text: "", items: [] }))
        )
      );
      if (!cancelled) setTexts(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [findOpen, pdfPages, texts]);

  const matches = useMemo(
    () => (findOpen && texts ? findMatches(texts, query) : NO_MATCHES),
    [findOpen, query, texts]
  );
  const matchesByPage = useMemo(() => {
    const byPage = new Map<number, TextMatch[]>();
    for (const match of matches) {
      const list = byPage.get(match.pageIndex) ?? [];
      list.push(match);
      byPage.set(match.pageIndex, list);
    }
    return byPage;
  }, [matches]);
  const activeMatch = matches[activeIndex] ?? null;

  // A new search starts from the page being read, not from page 1.
  const pageIndexRef = useRef(pageIndex);
  useEffect(() => {
    pageIndexRef.current = pageIndex;
  }, [pageIndex]);
  useEffect(() => {
    const from = matches.findIndex(
      (match) => match.pageIndex >= pageIndexRef.current
    );
    setActiveIndex(from === -1 ? 0 : from);
  }, [matches]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || !activeMatch || !texts || !pdfPages) return;
    const page = pdfPages[activeMatch.pageIndex];
    const text = texts[activeMatch.pageIndex];
    const slot = slots()[activeMatch.pageIndex];
    if (!page || !text || !slot) return;
    const spot = matchBoxes(activeMatch, text, page, rotation)[0];
    if (!spot) return;
    const top = slot.offsetTop + (spot.top / 100) * slot.offsetHeight;
    const left = slot.offsetLeft + (spot.left / 100) * slot.offsetWidth;
    const { scrollTop, scrollLeft, clientHeight, clientWidth } = scroller;
    if (top < scrollTop + 24 || top > scrollTop + clientHeight - 48) {
      scroller.scrollTop = top - clientHeight / 3;
    }
    if (left < scrollLeft + 24 || left > scrollLeft + clientWidth - 96) {
      scroller.scrollLeft = left - clientWidth / 3;
    }
  }, [activeMatch, pdfPages, rotation, slots, texts]);

  const closeFind = () => {
    if (!findOpen) return false;
    setFindOpen(false);
    scrollRef.current?.focus({ preventScroll: true });
    return true;
  };

  const stepMatch = (direction: 1 | -1) => {
    if (matches.length === 0) return;
    setActiveIndex(
      (index) => (index + direction + matches.length) % matches.length
    );
  };

  // --- Download and print -----------------------------------------------------

  const run = async (
    kind: "print" | "download",
    failure: string,
    work: () => Promise<void>
  ) => {
    if (busy) return;
    setBusy(kind);
    setNotice(null);
    try {
      await work();
    } catch {
      setNotice(failure);
    } finally {
      setBusy(null);
    }
  };

  const handleDownload = () =>
    void run(
      "download",
      "Could not download this file. Use Open original.",
      async () => {
        const { downloadSignedPdf } =
          await import("@/components/cockpit/rx/useRxCommitActions");
        await downloadSignedPdf(url, downloadName(file.name, file.fileType));
      }
    );

  const handlePrint = () => {
    if (!ready) return;
    if (password) {
      setNotice("This PDF has a password. Use Open original to print it.");
      return;
    }
    void run(
      "print",
      "Could not print this file. Use Open original.",
      async () => {
        if (isImage) {
          await printImage(url, rotation);
          return;
        }
        const { printSignedPdf } =
          await import("@/components/cockpit/rx/useRxCommitActions");
        await printSignedPdf(url);
      }
    );
  };

  // --- Keys -------------------------------------------------------------------

  useImperativeHandle(ref, () => ({
    closeFind,
    handleKey: (event) => {
      const typing =
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea") !== null;
      const key = event.key.toLowerCase();
      if (event.metaKey || event.ctrlKey) {
        if (key === "f" && canFind && ready) {
          event.preventDefault();
          setFindOpen(true);
        }
        if (key === "p") {
          // Otherwise the browser prints the visit behind the popup.
          event.preventDefault();
          handlePrint();
        }
        return true;
      }
      if (typing || event.altKey) return true;
      if (key === "+" || key === "=") zoomTo(stepZoom(zoom, 1));
      else if (key === "-" || key === "_") zoomTo(stepZoom(zoom, -1));
      else if (key === "0") zoomTo(1);
      else if (key === "r") rotate();
      else if (key === "arrowleft" || key === "arrowright") {
        const scroller = scrollRef.current;
        if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 1) {
          return false;
        }
        event.preventDefault();
        scroller.scrollLeft += key === "arrowleft" ? -KEY_PAN_PX : KEY_PAN_PX;
      } else return false;
      return true;
    },
  }));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <AttachmentViewerToolbar
        disabled={!ready}
        zoom={zoom}
        fitsPage={fitIndex !== null}
        pageIndex={pageIndex}
        pageCount={pdfPages?.length ?? 1}
        canFind={canFind}
        findOpen={findOpen}
        busy={busy}
        onZoomStep={(direction) => zoomTo(stepZoom(zoom, direction))}
        onFitWidth={() => zoomTo(1)}
        onFitPage={fitPage}
        onRotate={rotate}
        onGoToPage={goToPage}
        onToggleFind={() => {
          if (!closeFind()) setFindOpen(true);
        }}
        onDownload={handleDownload}
        onPrint={handlePrint}
      />

      {findOpen ? (
        <AttachmentViewerFindBar
          query={query}
          hasText={texts ? texts.some((page) => page.text.trim()) : null}
          activeIndex={activeIndex}
          matchCount={matches.length}
          onQueryChange={setQuery}
          onStep={stepMatch}
          onClose={closeFind}
        />
      ) : null}

      {notice ? (
        <p role="alert" className="text-xs text-destructive">
          {notice}
        </p>
      ) : null}

      <div
        ref={scrollRef}
        tabIndex={0}
        role="region"
        aria-label="File contents"
        className="relative min-h-0 flex-1 overflow-auto rounded-md border border-border/70 bg-muted/30 p-2 [scrollbar-gutter:stable] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ touchAction: "pan-x pan-y" }}
        onScroll={handleScroll}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={(event) => {
          if (!ready) return;
          zoomTo(
            zoom < DOUBLE_CLICK_ZOOM ? DOUBLE_CLICK_ZOOM : 1,
            event.clientX,
            event.clientY
          );
        }}
        data-viewer-scroll
      >
        {lock !== "none" ? (
          <AttachmentViewerPasswordForm
            wrong={lock === "wrong" && !opening}
            busy={opening}
            onSubmit={setPassword}
          />
        ) : (
          <>
            {ready ? null : <ViewerLoading />}
            <div
              className={
                ready
                  ? "flex w-max min-w-full cursor-grab flex-col items-center gap-2 active:cursor-grabbing"
                  : undefined
              }
            >
              {isImage ? (
                <ViewerImagePage
                  url={url}
                  name={file.name}
                  ratio={ratios[0] ?? null}
                  rotation={rotation}
                  width={pageWidth}
                  onRatio={(ratio) => setRatios([ratio])}
                  onError={onError}
                />
              ) : (
                pdfPages?.map((page, index) => (
                  <ViewerPdfPage
                    key={index}
                    page={page}
                    pageIndex={index}
                    ratio={ratios[index]!}
                    rotation={rotation}
                    width={pageWidth}
                    text={texts?.[index] ?? null}
                    matches={matchesByPage.get(index) ?? NO_MATCHES}
                    activeMatch={
                      activeMatch?.pageIndex === index ? activeMatch : null
                    }
                  />
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
});

export function ViewerLoading() {
  return (
    <p
      role="status"
      className="px-3 py-10 text-center text-sm text-muted-foreground"
    >
      Loading file…
    </p>
  );
}
