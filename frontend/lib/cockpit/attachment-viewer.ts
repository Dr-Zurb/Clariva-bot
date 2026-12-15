/**
 * Pure helpers for the uploaded-file popup: zoom steps, page fit and text
 * search positions. Zoom 1 means "as wide as the popup".
 */

import type { PdfPage, PdfTextItem } from "@/lib/cockpit/report-pdf";

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 5;
const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5];
const MAX_MATCHES = 500;

export type Rotation = 0 | 90 | 180 | 270;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** The next set step above or below the present zoom. */
export function stepZoom(zoom: number, direction: 1 | -1): number {
  if (direction === 1) {
    return ZOOM_STEPS.find((step) => step > zoom + 0.01) ?? MAX_ZOOM;
  }
  return (
    [...ZOOM_STEPS].reverse().find((step) => step < zoom - 0.01) ?? MIN_ZOOM
  );
}

export function turnRight(rotation: Rotation): Rotation {
  return ((rotation + 90) % 360) as Rotation;
}

/** Width over height once the page is turned. */
export function turnedRatio(ratio: number, rotation: Rotation): number {
  return rotation % 180 === 0 ? ratio : 1 / ratio;
}

/** Zoom at which a page of this shape fits the popup whole, never over full width. */
export function fitPageZoom(
  ratio: number,
  box: { width: number; height: number }
): number {
  if (box.width <= 0 || box.height <= 0) return 1;
  return clampZoom(Math.min(1, (box.height * ratio) / box.width));
}

export interface PageText {
  text: string;
  /** Text items with where each starts in `text`. */
  items: { item: PdfTextItem; start: number }[];
}

export async function readPageText(page: PdfPage): Promise<PageText> {
  const content = await page.getTextContent();
  const items: PageText["items"] = [];
  let text = "";
  for (const item of content.items) {
    if (!("str" in item)) continue;
    items.push({ item, start: text.length });
    text += item.str;
    if (item.hasEOL) text += " ";
  }
  return { text, items };
}

export interface TextMatch {
  pageIndex: number;
  start: number;
  end: number;
}

export function findMatches(
  pages: readonly PageText[],
  query: string
): TextMatch[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const matches: TextMatch[] = [];
  pages.forEach((page, pageIndex) => {
    const haystack = page.text.toLowerCase();
    let from = haystack.indexOf(needle);
    while (from !== -1 && matches.length < MAX_MATCHES) {
      matches.push({ pageIndex, start: from, end: from + needle.length });
      from = haystack.indexOf(needle, from + needle.length);
    }
  });
  return matches;
}

/** Percentages of the page as shown, so a box holds at any zoom. */
export interface MatchBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where a match sits on the page. Split over several items, it gets several boxes. */
export function matchBoxes(
  match: TextMatch,
  text: PageText,
  page: PdfPage,
  rotation: Rotation
): MatchBox[] {
  const viewport = page.getViewport({
    scale: 1,
    rotation: (page.rotate + rotation) % 360,
  });
  const boxes: MatchBox[] = [];
  for (const { item, start } of text.items) {
    const length = item.str.length;
    const from = Math.max(match.start, start) - start;
    const to = Math.min(match.end, start + length) - start;
    if (length === 0 || from >= to) continue;
    const [a = 0, b = 0, c = 0, d = 0, x = 0, y = 0] = item.transform;
    const along = Math.hypot(a, b) || 1;
    const up = Math.hypot(c, d) || 1;
    const size = item.height || up;
    const corners = [
      [from, -0.25],
      [to, -0.25],
      [from, 0.95],
      [to, 0.95],
    ].map(([chars, lift]) => {
      const run = (chars! / length) * item.width;
      const rise = lift! * size;
      return viewport.convertToViewportPoint(
        x + (a / along) * run + (c / up) * rise,
        y + (b / along) * run + (d / up) * rise
      );
    });
    const xs = corners.map((point) => point[0]!);
    const ys = corners.map((point) => point[1]!);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    boxes.push({
      left: (left / viewport.width) * 100,
      top: (top / viewport.height) * 100,
      width: ((Math.max(...xs) - left) / viewport.width) * 100,
      height: ((Math.max(...ys) - top) / viewport.height) * 100,
    });
  }
  return boxes;
}

const EXTENSION_BY_TYPE: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** A safe file name for Download, with the right ending. */
export function downloadName(name: string, fileType: string | null): string {
  const clean = name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "file";
  const extension = EXTENSION_BY_TYPE[(fileType ?? "").toLowerCase()];
  if (!extension || /\.(pdf|jpe?g|png|webp)$/i.test(clean)) return clean;
  return `${clean}.${extension}`;
}
