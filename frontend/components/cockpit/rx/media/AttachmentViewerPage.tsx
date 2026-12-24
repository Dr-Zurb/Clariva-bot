"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  matchBoxes,
  turnedRatio,
  type PageText,
  type Rotation,
  type TextMatch,
} from "@/lib/cockpit/attachment-viewer";
import type { PdfPage } from "@/lib/cockpit/report-pdf";
import { cn } from "@/lib/utils";

/** iPhones and iPads refuse to draw a canvas larger than about 16.7M pixels. */
const MAX_CANVAS_PIXELS = 16_000_000;
/** Wait for zooming to settle before drawing a page again. */
const REDRAW_DELAY_MS = 150;

export interface ViewerPdfPageProps {
  /** Null for the moment before the page has been read. */
  page: PdfPage | null;
  pageIndex: number;
  /** Width over height, before any turn. */
  ratio: number;
  rotation: Rotation;
  /** Width on screen, or null until the popup has been measured. */
  width: number | null;
  text: PageText | null;
  matches: readonly TextMatch[];
  activeMatch: TextMatch | null;
  /** 2 draws twice as fine as the screen needs, for a page that is zoomed by pinching. */
  oversample?: number;
}

/**
 * One PDF page. It is drawn only while it is near the view, and again at the
 * new size after a zoom, so small print stays sharp.
 */
export function ViewerPdfPage({
  page,
  pageIndex,
  ratio,
  rotation,
  width,
  text,
  matches,
  activeMatch,
  oversample = 1,
}: ViewerPdfPageProps) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setNear(entries[entries.length - 1]!.isIntersecting),
      { root: slot.closest("[data-viewer-scroll]"), rootMargin: "100% 0px" }
    );
    observer.observe(slot);
    return () => observer.disconnect();
  }, []);

  const highlights = useMemo(
    () =>
      text && page
        ? matches.map((match) => ({
            match,
            boxes: matchBoxes(match, text, page, rotation),
          }))
        : [],
    [matches, page, rotation, text]
  );

  return (
    <div
      ref={slotRef}
      className="relative shrink-0 overflow-hidden bg-white shadow-sm"
      style={{
        width: width ?? undefined,
        aspectRatio: turnedRatio(ratio, rotation),
      }}
      data-viewer-page
      data-testid="attachment-viewer-page"
    >
      {near && width && page ? (
        <PdfPageCanvas
          key={rotation}
          page={page}
          pageIndex={pageIndex}
          rotation={rotation}
          width={width}
          oversample={oversample}
        />
      ) : null}
      {highlights.map(({ match, boxes }) =>
        boxes.map((box, i) => (
          <span
            key={`${match.start}-${i}`}
            aria-hidden
            className={cn(
              "pointer-events-none absolute rounded-[2px] mix-blend-multiply",
              match === activeMatch ? "bg-orange-400" : "bg-yellow-200"
            )}
            style={{
              left: `${box.left}%`,
              top: `${box.top}%`,
              width: `${box.width}%`,
              height: `${box.height}%`,
            }}
            data-testid="attachment-viewer-match"
          />
        ))
      )}
    </div>
  );
}

function PdfPageCanvas({
  page,
  pageIndex,
  rotation,
  width,
  oversample,
}: {
  page: PdfPage;
  pageIndex: number;
  rotation: Rotation;
  width: number;
  oversample: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawnRef = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    const draw = async () => {
      const turn = (page.rotate + rotation) % 360;
      const base = page.getViewport({ scale: 1, rotation: turn });
      const scale = Math.min(
        (width * (window.devicePixelRatio || 1) * oversample) / base.width,
        Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height))
      );
      const viewport = page.getViewport({ scale, rotation: turn });
      // Drawn aside first, so the page never blanks while zooming.
      const buffer = document.createElement("canvas");
      buffer.width = Math.max(1, Math.floor(viewport.width));
      buffer.height = Math.max(1, Math.floor(viewport.height));
      const ctx = buffer.getContext("2d");
      if (!ctx) return;
      task = page.render({ canvasContext: ctx, viewport });
      await task.promise;
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      canvas.width = buffer.width;
      canvas.height = buffer.height;
      canvas.getContext("2d")?.drawImage(buffer, 0, 0);
      drawnRef.current = true;
      setFailed(false);
    };
    const timer = window.setTimeout(
      () => {
        draw().catch(() => {
          if (!cancelled) setFailed(true);
        });
      },
      drawnRef.current ? REDRAW_DELAY_MS : 0
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      task?.cancel();
    };
  }, [page, rotation, width, oversample]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={`Page ${pageIndex + 1}`}
      />
      {failed ? (
        <p
          role="alert"
          className="absolute inset-x-0 top-10 px-3 text-center text-sm text-neutral-800"
        >
          This page could not be drawn. Use Open original to view it.
        </p>
      ) : null}
    </>
  );
}

/** A photo, turned in place. The slot takes the turned shape so it scrolls right. */
export function ViewerImagePage({
  url,
  name,
  ratio,
  rotation,
  width,
  onRatio,
  onError,
}: {
  url: string;
  name: string;
  /** Null until the photo has loaded. */
  ratio: number | null;
  rotation: Rotation;
  width: number | null;
  onRatio: (ratio: number) => void;
  onError: () => void;
}) {
  const sideways = rotation % 180 !== 0;
  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{
        width: width ?? undefined,
        aspectRatio: ratio ? turnedRatio(ratio, rotation) : undefined,
      }}
      data-viewer-page
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- in-memory file */}
      <img
        src={url}
        alt={name}
        draggable={false}
        className={cn(
          "h-auto max-w-none select-none",
          ratio ? "absolute left-1/2 top-1/2" : "block w-full"
        )}
        style={
          ratio
            ? {
                width: sideways ? `${ratio * 100}%` : "100%",
                transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
              }
            : undefined
        }
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          onRatio(
            naturalWidth && naturalHeight ? naturalWidth / naturalHeight : 1
          );
        }}
        onError={onError}
      />
    </div>
  );
}
