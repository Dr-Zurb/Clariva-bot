/**
 * A review frame is a clean JPEG. Marks are fractions of that picture,
 * so a later look draws them again without changing the pixels.
 */

import type {
  SocialMarkColor,
  SocialStillMark,
  SocialStillPoint,
  StillWeight,
} from "./social-cards";

const MAX_EDGE = 1280;
const JPEG_QUALITY = 0.85;
const MIN_MARK = 0.02;
const PEN_LIMIT = 80;
const HANDLE_PX = 14;
const BODY_PX = 12;

export const MARK_LIMIT = 30;
export const TEXT_SIZE = 0.045;
export const TEXT_MIN = 0.01;
export const TEXT_MAX = 0.2;
export const TEXT_STEPS = [0.01, 0.015, 0.022, 0.03, 0.04, 0.07, 0.11, 0.16, 0.2] as const;
export const TEXT_CHARS = 2000;
export const TEXT_BREAKS = 20;

const WEIGHT_FRACTION: Record<StillWeight, number> = {
  thin: 0.003,
  medium: 0.006,
  thick: 0.014,
};

export type ShapeKind = "circle" | "box" | "round" | "triangle" | "highlight";

export function weightOf(value: string | undefined): StillWeight {
  return value === "thin" || value === "thick" ? value : "medium";
}

/** Stroke thickness is a fraction of the shorter side, so the thumbnail matches. */
export function strokePx(
  weight: StillWeight | undefined,
  width: number,
  height: number
): number {
  const shorter = Math.max(1, Math.min(width, height));
  return Math.max(1, shorter * WEIGHT_FRACTION[weightOf(weight)]);
}

export const SWATCHES = [
  { name: "Red", hex: "#ff3b30" },
  { name: "Yellow", hex: "#ffcc00" },
  { name: "White", hex: "#ffffff" },
  { name: "Black", hex: "#1c1c1e" },
] as const;

const NAMED_PAINT: Record<string, string> = {
  red: "#ff3b30",
  yellow: "#ffcc00",
  white: "#ffffff",
  black: "#1c1c1e",
};

export type StillPoint = SocialStillPoint;

export type MarkHandle =
  | "body"
  | "start"
  | "end"
  | "nw"
  | "ne"
  | "sw"
  | "se"
  | "rotate";

export type MarkHit = { index: number; handle: MarkHandle };

export type CapturedFrame = {
  file: File;
  width: number;
  height: number;
};

export function paintOf(color: SocialMarkColor): string {
  const named = NAMED_PAINT[color.toLowerCase()];
  if (named) return named;
  const match = /^#([0-9a-fA-F]{6})$/.exec(color);
  return match ? `#${match[1].toLowerCase()}` : "#ff3b30";
}

function luminance(color: string): number {
  const paint = paintOf(color);
  const red = Number.parseInt(paint.slice(1, 3), 16);
  const green = Number.parseInt(paint.slice(3, 5), 16);
  const blue = Number.parseInt(paint.slice(5, 7), 16);
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return round4(Math.min(1, Math.max(0, value)));
}

export function haloColor(color: SocialMarkColor): string {
  return luminance(color) < 0.35 ? "#ffffff" : "#111111";
}

export function plateColor(color: SocialMarkColor): string {
  return luminance(color) < 0.55
    ? "rgba(255,255,255,0.92)"
    : "rgba(17,17,17,0.78)";
}

/** Letters on a highlight plate. Plain letters keep the chosen color. */
export function textInk(color: SocialMarkColor, highlight: boolean): string {
  if (!highlight) return paintOf(color);
  return luminance(color) < 0.55 ? "#ffffff" : "#111111";
}

/** The drag is the box around the shape. Shift keeps that box square on screen. */
export function spanBox(
  start: StillPoint,
  end: StillPoint,
  shift: boolean,
  width: number,
  height: number
): { x: number; y: number; w: number; h: number } | null {
  if (width <= 0 || height <= 0) return null;
  const x1 = start.x * width;
  const y1 = start.y * height;
  let x2 = end.x * width;
  let y2 = end.y * height;
  if (shift) {
    const side = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
    x2 = x1 + Math.sign(x2 - x1 || 1) * side;
    y2 = y1 + Math.sign(y2 - y1 || 1) * side;
  }
  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  const right = Math.max(x1, x2);
  const bottom = Math.max(y1, y2);
  if (right - left < 4 && bottom - top < 4) return null;
  const x = clampUnit(left / width);
  const y = clampUnit(top / height);
  const w = round4(clampUnit(right / width) - x);
  const h = round4(clampUnit(bottom / height) - y);
  if (w < MIN_MARK && h < MIN_MARK) return null;
  if (w <= 0 || h <= 0) return null;
  return { x, y, w, h };
}

export function arrowMark(
  start: StillPoint,
  end: StillPoint,
  color: SocialMarkColor,
  head: boolean,
  weight: StillWeight = "medium"
): SocialStillMark | null {
  const mark: SocialStillMark = {
    type: "arrow",
    color: paintOf(color),
    head,
    weight,
    x1: clampUnit(start.x),
    y1: clampUnit(start.y),
    x2: clampUnit(end.x),
    y2: clampUnit(end.y),
  };
  return markFits(mark) ? mark : null;
}

export function shapeMark(
  kind: ShapeKind,
  start: StillPoint,
  end: StillPoint,
  color: SocialMarkColor,
  shift: boolean,
  width: number,
  height: number,
  weight: StillWeight = "medium"
): SocialStillMark | null {
  const box = spanBox(start, end, shift, width, height);
  if (!box) return null;
  const mark: SocialStillMark =
    kind === "highlight"
      ? { type: "highlight", color: paintOf(color), ...box }
      : { type: kind, color: paintOf(color), weight, ...box };
  return markFits(mark) ? mark : null;
}

export function penMark(
  points: readonly StillPoint[],
  color: SocialMarkColor,
  weight: StillWeight = "medium"
): SocialStillMark | null {
  const kept: StillPoint[] = [];
  for (const point of points) {
    const next = { x: clampUnit(point.x), y: clampUnit(point.y) };
    const last = kept[kept.length - 1];
    if (last && Math.hypot(next.x - last.x, next.y - last.y) < 0.012) {
      continue;
    }
    kept.push(next);
  }
  const sampled =
    kept.length <= PEN_LIMIT
      ? kept
      : Array.from({ length: PEN_LIMIT }, (_, index) => {
          const at = Math.round((index * (kept.length - 1)) / (PEN_LIMIT - 1));
          return kept[at];
        });
  if (sampled.length < 2) return null;
  const mark: SocialStillMark = {
    type: "pen",
    color: paintOf(color),
    weight,
    points: sampled,
  };
  return markFits(mark) ? mark : null;
}

let measureCanvas: HTMLCanvasElement | null = null;

const TEXT_WRAP = 0.88;
const TEXT_LINE_CAP = 40;
/** Room after the glyphs so the field does not wrap the last word a line early. */
const TEXT_SLACK_EM = 0.35;
/** The drawn font is wider than the measure, so the box and the wrap leave this room. */
const TEXT_MEASURE = 1.35;

export function markAuthor(
  mark: { by?: "doctor" | "editor" },
  lineWriter: "doctor" | "editor"
): "doctor" | "editor" {
  return mark.by === "doctor" || mark.by === "editor" ? mark.by : lineWriter;
}

/** Width of one line in ems. Narrow letters stay narrow, so the line does not grow a tail. */
function lineEms(line: string, bold: boolean): number {
  if (typeof document !== "undefined") {
    measureCanvas ??= document.createElement("canvas");
    const context = measureCanvas.getContext("2d");
    if (context) {
      context.font = `${bold ? 700 : 400} 100px ui-sans-serif, system-ui, sans-serif`;
      const measured = context.measureText(line).width / 100;
      if (measured > 0) return measured;
    }
  }
  let units = 0;
  for (const ch of line) {
    if (" .,'`:;|!".includes(ch)) units += 0.28;
    else if ("iljtfI1".includes(ch)) units += 0.3;
    else if ("mwMW".includes(ch)) units += 0.88;
    else if (ch >= "A" && ch <= "Z") units += 0.66;
    else units += 0.5;
  }
  return units * (bold ? 1.08 : 1);
}

function textSlack(
  mark: Extract<SocialStillMark, { type: "text" }>,
  width: number,
  height: number
): number {
  const aspect = width > 0 && height > 0 ? height / width : 1;
  const em = mark.size * TEXT_SLACK_EM * aspect;
  const px = width > 0 ? 6 / width : 0;
  return Math.max(em, px);
}

/** How many ems fit on one line before the words would leave the picture. */
function textLimit(
  mark: Extract<SocialStillMark, { type: "text" }>,
  width: number,
  height: number
): number {
  const aspect = width > 0 && height > 0 ? height / width : 1;
  if (mark.size <= 0) return 8;
  const room = Math.max(0.01, TEXT_WRAP - textSlack(mark, width, height));
  return Math.max(1, room / (mark.size * aspect * TEXT_MEASURE));
}

/** A word wider than the picture is split. A word that fits stays whole. */
function wordParts(word: string, limit: number, bold: boolean): string[] {
  if (word.length === 0) return [""];
  if (lineEms(word, bold) <= limit) return [word];
  const parts: string[] = [];
  let chunk = "";
  for (const ch of word) {
    const trial = chunk + ch;
    if (chunk && lineEms(trial, bold) > limit) {
      parts.push(chunk);
      chunk = ch;
    } else {
      chunk = trial;
    }
  }
  if (chunk) parts.push(chunk);
  return parts.length > 0 ? parts : [word];
}

/** Hard returns stay. Words break once a line is wider than `limit` ems. */
function wrapMark(
  mark: Extract<SocialStillMark, { type: "text" }>,
  limit: number
): string[] {
  const raw =
    mark.text.length > 0 ? mark.text.split("\n").slice(0, TEXT_BREAKS) : ["Label"];
  const bold = mark.bold === true;
  const wrapped: string[] = [];
  for (const line of raw) {
    const words = line.length > 0 ? line.split(" ") : [""];
    let current = "";
    for (const word of words) {
      const parts = wordParts(word, limit, bold);
      for (let index = 0; index < parts.length; index += 1) {
        const part = parts[index];
        const trial =
          current.length > 0
            ? index === 0
              ? `${current} ${part}`
              : `${current}${part}`
            : part;
        if (current.length > 0 && lineEms(trial, bold) > limit) {
          wrapped.push(current);
          current = part;
        } else {
          current = trial;
        }
        if (wrapped.length >= TEXT_LINE_CAP) break;
      }
      if (wrapped.length >= TEXT_LINE_CAP) break;
    }
    if (wrapped.length < TEXT_LINE_CAP) wrapped.push(current);
    if (wrapped.length >= TEXT_LINE_CAP) break;
  }
  return wrapped.length > 0 ? wrapped.slice(0, TEXT_LINE_CAP) : ["Label"];
}

/** Hard returns stay. A long line wraps before it leaves the picture. */
export function labelLines(
  mark: Extract<SocialStillMark, { type: "text" }>,
  width: number,
  height: number
): string[] {
  return wrapMark(mark, textLimit(mark, width, height));
}

export function textBox(
  mark: Extract<SocialStillMark, { type: "text" }>,
  width: number,
  height: number
): { x: number; y: number; w: number; h: number } {
  const lines = labelLines(mark, width, height);
  const longest = Math.max(
    0.4,
    ...lines.map((line) => lineEms(line, mark.bold === true))
  );
  const aspect = width > 0 && height > 0 ? height / width : 1;
  const slack = textSlack(mark, width, height);
  const glyphs = mark.size * longest * aspect * TEXT_MEASURE;
  const w = round4(Math.min(TEXT_WRAP, glyphs + slack));
  const fit =
    mark.size > 0 && aspect > 0 ? Math.max(1, w / (mark.size * aspect)) : 1;
  const shown = wrapMark(mark, fit);
  const h = round4(Math.min(1, mark.size * Math.max(shown.length, 1) * 1.25));
  return { x: mark.x, y: mark.y, w, h };
}

/** Keep the corner where the line started. Pull it back only when the block would leave the picture. */
export function fitText<T extends Extract<SocialStillMark, { type: "text" }>>(
  mark: T,
  width: number,
  height: number
): T {
  const box = textBox(mark, width, height);
  const x = round4(Math.min(Math.max(0, mark.x), Math.max(0, 1 - box.w)));
  const y = round4(Math.min(Math.max(0, mark.y), Math.max(0, 1 - box.h)));
  if (x === mark.x && y === mark.y) return mark;
  return { ...mark, x, y };
}

/** Keep the words centered on the tap, and inside the picture. */
export function seatText<T extends Extract<SocialStillMark, { type: "text" }>>(
  mark: T,
  width: number,
  height: number,
  anchorX: number,
  anchorY: number
): T {
  const box = textBox({ ...mark, x: 0, y: 0 }, width, height);
  const x = round4(
    Math.min(Math.max(0, anchorX - box.w / 2), Math.max(0, 1 - box.w))
  );
  const y = round4(
    Math.min(Math.max(0, anchorY - box.h / 2), Math.max(0, 1 - box.h))
  );
  return { ...mark, x, y };
}

function textCenter(
  mark: Extract<SocialStillMark, { type: "text" }>,
  width: number,
  height: number
): {
  cx: number;
  cy: number;
  box: { x: number; y: number; w: number; h: number };
} {
  const box = textBox(mark, width, height);
  return {
    box,
    cx: (box.x + box.w / 2) * width,
    cy: (box.y + box.h / 2) * height,
  };
}

/** Undo the label's turn so a hit can use the upright box. */
function localPoint(
  mark: Extract<SocialStillMark, { type: "text" }>,
  px: number,
  py: number,
  width: number,
  height: number
): { x: number; y: number } {
  const angle = mark.angle ?? 0;
  if (!angle) return { x: px, y: py };
  const { cx, cy } = textCenter(mark, width, height);
  const rad = (-angle * Math.PI) / 180;
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * Math.cos(rad) - dy * Math.sin(rad),
    y: cy + dx * Math.sin(rad) + dy * Math.cos(rad),
  };
}

export function textAngle(
  mark: Extract<SocialStillMark, { type: "text" }>,
  point: StillPoint,
  shift: boolean,
  width: number,
  height: number
): number {
  const { cx, cy } = textCenter(mark, width, height);
  let deg =
    (Math.atan2(point.x * width - cx, cy - point.y * height) * 180) / Math.PI;
  if (shift) deg = Math.round(deg / 15) * 15;
  if (deg > 180) deg -= 360;
  if (deg <= -180) deg += 360;
  return Math.round(deg * 10) / 10;
}

export function markFits(mark: SocialStillMark): boolean {
  if (mark.type === "arrow") {
    return Math.hypot(mark.x2 - mark.x1, mark.y2 - mark.y1) >= MIN_MARK;
  }
  if (mark.type === "text") {
    return (
      mark.text.trim().length > 0 && mark.size >= TEXT_MIN && mark.size <= TEXT_MAX
    );
  }
  if (mark.type === "pen") {
    const first = mark.points[0];
    if (!first) return false;
    return mark.points.some(
      (point) => Math.hypot(point.x - first.x, point.y - first.y) >= MIN_MARK
    );
  }
  return mark.w >= MIN_MARK && mark.h >= MIN_MARK;
}

function bounds(
  mark: SocialStillMark,
  width = 0,
  height = 0
): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  if (mark.type === "text") {
    const box = textBox(mark, width, height);
    const angle = mark.angle ?? 0;
    if (!angle || width <= 0 || height <= 0) return box;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const rad = (angle * Math.PI) / 180;
    const corners = [
      [box.x, box.y],
      [box.x + box.w, box.y],
      [box.x, box.y + box.h],
      [box.x + box.w, box.y + box.h],
    ];
    const xs = corners.map(([x, y]) => {
      const dx = (x - cx) * width;
      const dy = (y - cy) * height;
      return cx + (dx * Math.cos(rad) - dy * Math.sin(rad)) / width;
    });
    const ys = corners.map(([x, y]) => {
      const dx = (x - cx) * width;
      const dy = (y - cy) * height;
      return cy + (dx * Math.sin(rad) + dy * Math.cos(rad)) / height;
    });
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  if (mark.type === "arrow") {
    const x = Math.min(mark.x1, mark.x2);
    const y = Math.min(mark.y1, mark.y2);
    return {
      x,
      y,
      w: Math.abs(mark.x2 - mark.x1),
      h: Math.abs(mark.y2 - mark.y1),
    };
  }
  if (mark.type === "pen") {
    const xs = mark.points.map((point) => point.x);
    const ys = mark.points.map((point) => point.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  return { x: mark.x, y: mark.y, w: mark.w, h: mark.h };
}

export function moveMark(
  mark: SocialStillMark,
  dx: number,
  dy: number,
  width = 0,
  height = 0
): SocialStillMark {
  const box = bounds(mark, width, height);
  let shiftX = dx;
  let shiftY = dy;
  if (box.x + shiftX < 0) shiftX = -box.x;
  if (box.x + box.w + shiftX > 1) shiftX = 1 - (box.x + box.w);
  if (box.y + shiftY < 0) shiftY = -box.y;
  if (box.y + box.h + shiftY > 1) shiftY = 1 - (box.y + box.h);
  shiftX = round4(shiftX);
  shiftY = round4(shiftY);
  if (mark.type === "arrow") {
    return {
      ...mark,
      x1: round4(mark.x1 + shiftX),
      y1: round4(mark.y1 + shiftY),
      x2: round4(mark.x2 + shiftX),
      y2: round4(mark.y2 + shiftY),
    };
  }
  if (mark.type === "pen") {
    return {
      ...mark,
      points: mark.points.map((point) => ({
        x: round4(point.x + shiftX),
        y: round4(point.y + shiftY),
      })),
    };
  }
  if (mark.type === "text") {
    return {
      ...mark,
      x: round4(mark.x + shiftX),
      y: round4(mark.y + shiftY),
    };
  }
  return { ...mark, x: round4(mark.x + shiftX), y: round4(mark.y + shiftY) };
}

export function reshapeMark(
  mark: SocialStillMark,
  handle: MarkHandle,
  point: StillPoint,
  shift: boolean,
  width: number,
  height: number
): SocialStillMark {
  if (mark.type === "arrow") {
    if (handle === "start") {
      return { ...mark, x1: clampUnit(point.x), y1: clampUnit(point.y) };
    }
    if (handle === "end") {
      return { ...mark, x2: clampUnit(point.x), y2: clampUnit(point.y) };
    }
    return mark;
  }
  if (mark.type === "text") {
    if (handle === "rotate") {
      return { ...mark, angle: textAngle(mark, point, shift, width, height) };
    }
    if (handle !== "se" || height <= 0) return mark;
    const lines = Math.max(1, labelLines(mark, width, height).length);
    const size = round4(
      Math.min(TEXT_MAX, Math.max(TEXT_MIN, (point.y - mark.y) / (lines * 1.25)))
    );
    return { ...mark, size };
  }
  if (
    mark.type === "pen" ||
    handle === "body" ||
    handle === "start" ||
    handle === "end"
  ) {
    return mark;
  }
  const anchor = {
    nw: { x: mark.x + mark.w, y: mark.y + mark.h },
    ne: { x: mark.x, y: mark.y + mark.h },
    sw: { x: mark.x + mark.w, y: mark.y },
    se: { x: mark.x, y: mark.y },
  }[handle];
  const next = spanBox(anchor, point, shift, width, height);
  if (!next) return mark;
  return { ...mark, ...next };
}

function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = dx * dx + dy * dy;
  if (length === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(
    0,
    Math.min(1, ((px - x1) * dx + (py - y1) * dy) / length)
  );
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function near(px: number, py: number, x: number, y: number): boolean {
  return Math.hypot(px - x, py - y) <= HANDLE_PX;
}

function hitHandle(
  mark: SocialStillMark,
  px: number,
  py: number,
  width: number,
  height: number
): MarkHandle | null {
  if (mark.type === "arrow") {
    if (near(px, py, mark.x1 * width, mark.y1 * height)) return "start";
    if (near(px, py, mark.x2 * width, mark.y2 * height)) return "end";
    return null;
  }
  if (mark.type === "pen") return null;
  if (mark.type === "text") {
    const box = textBox(mark, width, height);
    const local = localPoint(mark, px, py, width, height);
    const turnX = (box.x + box.w / 2) * width;
    const turnY = box.y * height - 28;
    if (near(local.x, local.y, turnX, turnY)) return "rotate";
    return near(
      local.x,
      local.y,
      (box.x + box.w) * width,
      (box.y + box.h) * height
    )
      ? "se"
      : null;
  }
  const corners: { handle: MarkHandle; x: number; y: number }[] = [
    { handle: "nw", x: mark.x * width, y: mark.y * height },
    { handle: "ne", x: (mark.x + mark.w) * width, y: mark.y * height },
    { handle: "sw", x: mark.x * width, y: (mark.y + mark.h) * height },
    {
      handle: "se",
      x: (mark.x + mark.w) * width,
      y: (mark.y + mark.h) * height,
    },
  ];
  return (
    corners.find((corner) => near(px, py, corner.x, corner.y))?.handle ?? null
  );
}

function hitBody(
  mark: SocialStillMark,
  px: number,
  py: number,
  width: number,
  height: number
): boolean {
  if (mark.type === "arrow") {
    return (
      distanceToSegment(
        px,
        py,
        mark.x1 * width,
        mark.y1 * height,
        mark.x2 * width,
        mark.y2 * height
      ) <= BODY_PX
    );
  }
  if (mark.type === "text") {
    const box = textBox(mark, width, height);
    const local = localPoint(mark, px, py, width, height);
    const left = box.x * width - BODY_PX;
    const top = box.y * height - BODY_PX;
    const right = (box.x + box.w) * width + BODY_PX;
    const bottom = (box.y + box.h) * height + BODY_PX;
    return (
      local.x >= left && local.x <= right && local.y >= top && local.y <= bottom
    );
  }
  if (mark.type === "pen") {
    return mark.points.slice(1).some((point, index) => {
      const previous = mark.points[index];
      return (
        distanceToSegment(
          px,
          py,
          previous.x * width,
          previous.y * height,
          point.x * width,
          point.y * height
        ) <= BODY_PX
      );
    });
  }
  if (mark.type === "circle") {
    const rx = (mark.w * width) / 2;
    const ry = (mark.h * height) / 2;
    if (rx <= 0 || ry <= 0) return false;
    const dx = px - (mark.x + mark.w / 2) * width;
    const dy = py - (mark.y + mark.h / 2) * height;
    return (dx / (rx + BODY_PX)) ** 2 + (dy / (ry + BODY_PX)) ** 2 <= 1;
  }
  const left = mark.x * width - BODY_PX;
  const top = mark.y * height - BODY_PX;
  const right = (mark.x + mark.w) * width + BODY_PX;
  const bottom = (mark.y + mark.h) * height + BODY_PX;
  return px >= left && px <= right && py >= top && py <= bottom;
}

/** Later marks sit on top. Handles of the selected mark win over a body. */
export function hitTest(
  marks: readonly SocialStillMark[],
  selected: number | null,
  point: StillPoint,
  width: number,
  height: number
): MarkHit | null {
  if (width <= 0 || height <= 0) return null;
  const px = point.x * width;
  const py = point.y * height;
  if (selected != null && marks[selected]) {
    const handle = hitHandle(marks[selected], px, py, width, height);
    if (handle) return { index: selected, handle };
  }
  for (let index = marks.length - 1; index >= 0; index -= 1) {
    if (hitBody(marks[index], px, py, width, height)) {
      return { index, handle: "body" };
    }
  }
  return null;
}

function drawFrame(node: HTMLVideoElement): Promise<CapturedFrame | null> {
  const sourceWidth = node.videoWidth;
  const sourceHeight = node.videoHeight;
  if (sourceWidth <= 0 || sourceHeight <= 0) return Promise.resolve(null);
  const scale = Math.min(1, MAX_EDGE / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return Promise.resolve(null);
  try {
    context.drawImage(node, 0, 0, width, height);
  } catch {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          resolve({
            file: new File([blob], "frame.jpg", { type: "image/jpeg" }),
            width,
            height,
          });
        },
        "image/jpeg",
        JPEG_QUALITY
      );
    } catch {
      resolve(null);
    }
  });
}

function loadCopy(url: string, seconds: number): Promise<HTMLVideoElement> {
  const copy = document.createElement("video");
  copy.crossOrigin = "anonymous";
  copy.muted = true;
  copy.playsInline = true;
  copy.preload = "auto";
  return new Promise((resolve, reject) => {
    const fail = (): void => reject(new Error("frame"));
    copy.onerror = fail;
    copy.onloadeddata = () => {
      if (
        !Number.isFinite(seconds) ||
        Math.abs(copy.currentTime - seconds) <= 0.04
      ) {
        resolve(copy);
        return;
      }
      copy.onseeked = () => resolve(copy);
      copy.onerror = fail;
      try {
        copy.currentTime = seconds;
      } catch {
        fail();
      }
    };
    copy.src = url;
  });
}

/**
 * Reads the paused frame. A remote file that blocks the canvas is loaded
 * again with CORS so the picture can be saved. The playing element stays as it is.
 */
export async function captureReviewFrame(
  node: HTMLVideoElement,
  fileUrl: string | null
): Promise<CapturedFrame | null> {
  const direct = await drawFrame(node);
  if (direct || !fileUrl || node.videoWidth <= 0) return direct;
  try {
    const copy = await loadCopy(fileUrl, node.currentTime);
    return await drawFrame(copy);
  } catch {
    return null;
  }
}
