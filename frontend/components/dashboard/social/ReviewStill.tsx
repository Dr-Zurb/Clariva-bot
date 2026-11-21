/**
 * The frame opens on a dark screen. Marks are drawn on top of the picture.
 */

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  Bold,
  Circle,
  Highlighter,
  Minus,
  Pencil,
  Plus,
  Square,
  Squircle,
  Triangle,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  arrowMark,
  fitText,
  haloColor,
  hitTest,
  MARK_LIMIT,
  markAuthor,
  markFits,
  moveMark,
  paintOf,
  penMark,
  reshapeMark,
  seatText,
  shapeMark,
  strokePx,
  SWATCHES,
  TEXT_BREAKS,
  TEXT_CHARS,
  TEXT_MAX,
  TEXT_SIZE,
  TEXT_STEPS,
  textBox,
  textInk,
  type MarkHandle,
  type ShapeKind,
  type StillPoint,
} from "./review-still";
import type {
  SocialStillMark,
  SocialStillMarks,
  StillWeight,
} from "./social-cards";

function useBox(node: HTMLElement | null): { width: number; height: number } {
  const [box, setBox] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!node || typeof ResizeObserver === "undefined") return;
    const read = (): void => {
      setBox({ width: node.offsetWidth, height: node.offsetHeight });
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return box;
}

function arrowHead(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: number
): { tip: string; lineX: number; lineY: number } | null {
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (length < 1) return null;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const size = Math.min(Math.max(8, stroke * 5), length * 0.45);
  const neck = Math.min(size * 0.7, length);
  const left = angle + Math.PI * 0.82;
  const right = angle - Math.PI * 0.82;
  return {
    tip: `M ${x2} ${y2} L ${x2 + Math.cos(left) * size} ${y2 + Math.sin(left) * size} L ${x2 + Math.cos(right) * size} ${y2 + Math.sin(right) * size} Z`,
    lineX: x2 - Math.cos(angle) * neck,
    lineY: y2 - Math.sin(angle) * neck,
  };
}

function labelFaceStyle(
  mark: Extract<SocialStillMark, { type: "text" }>,
  font: number
): CSSProperties {
  const highlighted = mark.highlight === true;
  return {
    margin: 0,
    padding: 0,
    border: "none",
    boxSizing: "border-box",
    overflow: "hidden",
    whiteSpace: "pre-wrap",
    wordBreak: "break-all",
    overflowWrap: "anywhere",
    background: "transparent",
    color: textInk(mark.color, highlighted),
    caretColor: textInk(mark.color, highlighted),
    fontSize: font,
    lineHeight: 1.25,
    fontFamily: "ui-sans-serif, system-ui, sans-serif",
    fontWeight: mark.bold ? 700 : 400,
    textShadow: highlighted
      ? undefined
      : `0 0 2px ${haloColor(mark.color)}, 0 0 2px ${haloColor(mark.color)}`,
  };
}

function MarkShape({
  mark,
  width,
  height,
}: {
  mark: SocialStillMark;
  width: number;
  height: number;
}): JSX.Element | null {
  const paint = paintOf(mark.color);
  const halo = haloColor(mark.color);
  const stroke =
    "weight" in mark
      ? strokePx(mark.weight, width, height)
      : strokePx("medium", width, height);
  const haloWidth = stroke * 2.2;
  if (mark.type === "text") return null;
  if (mark.type === "arrow") {
    const head = mark.head
      ? arrowHead(
          mark.x1 * width,
          mark.y1 * height,
          mark.x2 * width,
          mark.y2 * height,
          stroke
        )
      : null;
    const x2 = head ? head.lineX : mark.x2 * width;
    const y2 = head ? head.lineY : mark.y2 * height;
    return (
      <g>
        <line
          x1={mark.x1 * width}
          y1={mark.y1 * height}
          x2={x2}
          y2={y2}
          stroke={halo}
          strokeWidth={haloWidth}
          strokeLinecap="round"
        />
        <line
          x1={mark.x1 * width}
          y1={mark.y1 * height}
          x2={x2}
          y2={y2}
          stroke={paint}
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        {head ? (
          <>
            <path
              d={head.tip}
              fill={halo}
              stroke={halo}
              strokeWidth={haloWidth}
            />
            <path d={head.tip} fill={paint} />
          </>
        ) : null}
      </g>
    );
  }
  if (mark.type === "pen") {
    const line = mark.points
      .map((point) => `${point.x * width},${point.y * height}`)
      .join(" ");
    return (
      <g>
        <polyline
          points={line}
          fill="none"
          stroke={halo}
          strokeWidth={haloWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <polyline
          points={line}
          fill="none"
          stroke={paint}
          strokeWidth={stroke}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    );
  }
  if (mark.type === "highlight") {
    return (
      <rect
        x={mark.x * width}
        y={mark.y * height}
        width={mark.w * width}
        height={mark.h * height}
        rx={8}
        fill={paint}
        fillOpacity={0.35}
      />
    );
  }
  if (mark.type === "triangle") {
    const x = mark.x * width;
    const y = mark.y * height;
    const w = mark.w * width;
    const h = mark.h * height;
    const points = `${x + w / 2},${y} ${x},${y + h} ${x + w},${y + h}`;
    return (
      <g>
        <polygon
          points={points}
          fill="none"
          stroke={halo}
          strokeLinejoin="round"
          strokeWidth={haloWidth}
        />
        <polygon
          points={points}
          fill="none"
          stroke={paint}
          strokeLinejoin="round"
          strokeWidth={stroke}
        />
      </g>
    );
  }
  if (mark.type === "circle") {
    return (
      <g>
        <ellipse
          cx={(mark.x + mark.w / 2) * width}
          cy={(mark.y + mark.h / 2) * height}
          rx={(mark.w / 2) * width}
          ry={(mark.h / 2) * height}
          fill="none"
          stroke={halo}
          strokeWidth={haloWidth}
        />
        <ellipse
          cx={(mark.x + mark.w / 2) * width}
          cy={(mark.y + mark.h / 2) * height}
          rx={(mark.w / 2) * width}
          ry={(mark.h / 2) * height}
          fill="none"
          stroke={paint}
          strokeWidth={stroke}
        />
      </g>
    );
  }
  const radius =
    mark.type === "round" ? Math.min(mark.w * width, mark.h * height) * 0.2 : 0;
  return (
    <g>
      <rect
        x={mark.x * width}
        y={mark.y * height}
        width={mark.w * width}
        height={mark.h * height}
        rx={radius}
        fill="none"
        stroke={halo}
        strokeWidth={haloWidth}
      />
      <rect
        x={mark.x * width}
        y={mark.y * height}
        width={mark.w * width}
        height={mark.h * height}
        rx={radius}
        fill="none"
        stroke={paint}
        strokeWidth={stroke}
      />
    </g>
  );
}

function Handles({
  mark,
  width,
  height,
  textHeight,
}: {
  mark: SocialStillMark;
  width: number;
  height: number;
  textHeight?: number;
}): JSX.Element | null {
  if (mark.type === "pen") return null;
  if (mark.type === "text") {
    const box = textBox(mark, width, height);
    const font = Math.max(8, mark.size * height);
    const top = box.y * height;
    const left = box.x * width;
    const boxW = Math.max(12, box.w * width);
    const boxH = textHeight && textHeight > 0 ? textHeight : Math.max(font, box.h * height);
    const cx = left + boxW / 2;
    const cy = top + boxH / 2;
    return (
      <g transform={`rotate(${mark.angle ?? 0} ${cx} ${cy})`}>
        <rect
          x={left - 6}
          y={top - 4}
          width={boxW + 12}
          height={boxH + 8}
          fill="none"
          stroke="#111"
          strokeWidth={3}
        />
        <rect
          x={left - 6}
          y={top - 4}
          width={boxW + 12}
          height={boxH + 8}
          fill="none"
          stroke="#fff"
          strokeWidth={1.5}
        />
        <line
          x1={cx}
          y1={top - 4}
          x2={cx}
          y2={top - 20}
          stroke="#fff"
          strokeWidth={2}
        />
        <circle
          cx={cx}
          cy={top - 28}
          r={8}
          fill="#fff"
          stroke="#111"
          strokeWidth={1.5}
        />
        <rect
          x={left + boxW - 8}
          y={top + boxH - 8}
          width={16}
          height={16}
          rx={3}
          fill="#fff"
          stroke="#111"
          strokeWidth={1.5}
        />
      </g>
    );
  }
  const points: StillPoint[] =
    mark.type === "arrow"
      ? [
          { x: mark.x1, y: mark.y1 },
          { x: mark.x2, y: mark.y2 },
        ]
      : [
          { x: mark.x, y: mark.y },
          { x: mark.x + mark.w, y: mark.y },
          { x: mark.x, y: mark.y + mark.h },
          { x: mark.x + mark.w, y: mark.y + mark.h },
        ];
  return (
    <g>
      {points.map((point) => (
        <rect
          key={`${point.x}-${point.y}`}
          x={point.x * width - 5}
          y={point.y * height - 5}
          width={10}
          height={10}
          fill="#fff"
          stroke="#111"
          strokeWidth={1.5}
        />
      ))}
    </g>
  );
}

function TextPlate({
  mark,
  width,
  height,
  nodeRef,
}: {
  mark: Extract<SocialStillMark, { type: "text" }>;
  width: number;
  height: number;
  nodeRef?: Ref<HTMLDivElement>;
}): JSX.Element {
  const box = textBox(mark, width, height);
  const font = mark.size * height;
  const highlighted = mark.highlight === true;
  return (
    <div
      ref={nodeRef}
      className="pointer-events-none absolute overflow-hidden"
      style={{
        left: `${mark.x * 100}%`,
        top: `${mark.y * 100}%`,
        width: Math.max(12, box.w * width),
        transform: mark.angle ? `rotate(${mark.angle}deg)` : undefined,
        transformOrigin: "center center",
        background: highlighted ? paintOf(mark.color) : undefined,
        borderRadius: highlighted ? "0.2em" : undefined,
      }}
    >
      <div style={labelFaceStyle(mark, font)}>{mark.text}</div>
    </div>
  );
}

function FrameMarks({
  marks,
  selected,
  width,
  height,
  draft,
  hidden,
}: {
  marks: readonly SocialStillMark[];
  selected: number | null;
  width: number;
  height: number;
  draft?: SocialStillMark | null;
  hidden?: number | null;
}): JSX.Element | null {
  const markerId = useId();
  const plateRef = useRef<HTMLDivElement | null>(null);
  const [platePx, setPlatePx] = useState(0);
  useLayoutEffect(() => {
    const next = plateRef.current?.offsetHeight ?? 0;
    setPlatePx((current) => (current === next ? current : next));
  }, [marks, selected, width, height, hidden]);
  if (width <= 0 || height <= 0) return null;
  const drawn = draft ? [...marks, draft] : marks;
  if (drawn.length === 0 && selected == null) return null;
  return (
    <>
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        data-marker={markerId}
      >
        {drawn.map((mark, index) =>
          index === hidden ? null : (
            <MarkShape
              key={`${mark.type}-${index}`}
              mark={mark}
              width={width}
              height={height}
            />
          )
        )}
      </svg>
      {drawn.map((mark, index) =>
        index === hidden || mark.type !== "text" || !mark.text ? null : (
          <TextPlate
            key={`label-${index}`}
            mark={mark}
            width={width}
            height={height}
            nodeRef={index === selected ? plateRef : undefined}
          />
        )
      )}
      {selected != null && selected !== hidden && marks[selected] ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
          viewBox={`0 0 ${width} ${height}`}
          aria-hidden="true"
        >
          <Handles
            mark={marks[selected]}
            width={width}
            height={height}
            textHeight={platePx > 0 ? platePx : undefined}
          />
        </svg>
      ) : null}
    </>
  );
}

export function ReviewStillThumb({
  src,
  label,
  marks,
  onOpen,
  onSeek,
  onRemove,
  onBroken,
}: {
  src: string;
  label: string;
  marks: readonly SocialStillMark[];
  onOpen: () => void;
  onSeek: () => void;
  onRemove?: () => void;
  /** A saved picture failed to load. Called once. */
  onBroken?: () => void;
}): JSX.Element {
  const [node, setNode] = useState<HTMLButtonElement | null>(null);
  const box = useBox(node);
  const reported = useRef(false);
  return (
    <div className="relative inline-flex max-w-full">
      <button
        type="button"
        ref={setNode}
        onClick={onOpen}
        aria-label={`Open the frame at ${label}`}
        className="relative block overflow-hidden rounded-md"
      >
        <img
          src={src}
          alt=""
          draggable={false}
          className="block max-h-24 w-auto max-w-full"
          onError={() => {
            if (!onBroken || reported.current) return;
            reported.current = true;
            onBroken();
          }}
        />
        <FrameMarks
          marks={marks}
          selected={null}
          width={box.width}
          height={box.height}
        />
      </button>
      <button
        type="button"
        onClick={onSeek}
        aria-label={`Jump to the frame at ${label}`}
        className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-xs font-medium text-white"
      >
        {label}
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove the frame at ${label}`}
          className="absolute right-1 top-1 rounded bg-black/70 p-0.5 text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

const BAR = [
  { id: "arrow", label: "Arrow", icon: ArrowUpRight },
  { id: "line", label: "Line", icon: Minus },
  { id: "pen", label: "Pen", icon: Pencil },
  { id: "text", label: "Text", icon: Type },
] as const;

const SHAPES: { id: ShapeKind; label: string; icon: typeof Circle }[] = [
  { id: "circle", label: "Circle", icon: Circle },
  { id: "box", label: "Box", icon: Square },
  { id: "round", label: "Rounded box", icon: Squircle },
  { id: "triangle", label: "Triangle", icon: Triangle },
  { id: "highlight", label: "Highlight", icon: Highlighter },
];

const WEIGHTS: { id: StillWeight; label: string }[] = [
  { id: "thin", label: "Thin" },
  { id: "medium", label: "Medium" },
  { id: "thick", label: "Thick" },
];

type ToolId = (typeof BAR)[number]["id"] | ShapeKind;

function isShape(tool: ToolId): tool is ShapeKind {
  return SHAPES.some((item) => item.id === tool);
}

function hasWeight(mark: SocialStillMark): boolean {
  return mark.type !== "text" && mark.type !== "highlight";
}

function clampPan(
  x: number,
  y: number,
  zoom: number,
  width: number,
  height: number
): { x: number; y: number } {
  const minX = width - width * zoom;
  const minY = height - height * zoom;
  return {
    x: Math.min(0, Math.max(minX, x)),
    y: Math.min(0, Math.max(minY, y)),
  };
}

function draftMark(
  tool: ToolId,
  start: StillPoint,
  end: StillPoint,
  points: readonly StillPoint[],
  color: string,
  shift: boolean,
  width: number,
  height: number,
  weight: StillWeight
): SocialStillMark | null {
  if (tool === "arrow" || tool === "line") {
    return arrowMark(start, end, color, tool === "arrow", weight);
  }
  if (tool === "pen") return penMark(points, color, weight);
  if (!isShape(tool)) return null;
  return shapeMark(tool, start, end, color, shift, width, height, weight);
}

export function ReviewFrameDialog({
  src,
  marks,
  editable,
  viewer = "doctor",
  lineWriter = viewer,
  onChange,
  onClose,
}: {
  src: string;
  marks: readonly SocialStillMark[];
  editable: boolean;
  viewer?: "doctor" | "editor";
  lineWriter?: "doctor" | "editor";
  onChange?: (marks: SocialStillMarks["marks"]) => void;
  onClose: () => void;
}): JSX.Element | null {
  const panelRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLTextAreaElement | null>(null);
  const placeLock = useRef(false);
  const spaceRef = useRef(false);
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const box = useBox(stage);
  const [tool, setTool] = useState<ToolId>("arrow");
  const [shape, setShape] = useState<ShapeKind>("circle");
  const [shapesOpen, setShapesOpen] = useState(false);
  const [weight, setWeight] = useState<StillWeight>("medium");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [space, setSpace] = useState(false);
  const [color, setColor] = useState("#ff3b30");
  const [custom, setCustom] = useState("#3366ff");
  const [selected, setSelected] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [foreign, setForeign] = useState<number | null>(null);
  const [past, setPast] = useState<SocialStillMark[][]>([]);
  const [draft, setDraft] = useState<SocialStillMark | null>(null);
  const draftRef = useRef<SocialStillMark | null>(null);
  const viewRef = useRef({ zoom: 1, x: 0, y: 0 });
  viewRef.current = { zoom, x: pan.x, y: pan.y };
  const panDrag = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
  } | null>(null);
  const labelDrag = useRef<{
    x: number;
    y: number;
    moved: boolean;
    snapshot: SocialStillMark[];
    origin: Extract<SocialStillMark, { type: "text" }>;
  } | null>(null);
  const gesture = useRef<{
    mode: "draw" | "move" | "reshape";
    snapshot: SocialStillMark[];
    index: number | null;
    handle: MarkHandle | null;
    start: StillPoint;
    origin: SocialStillMark | null;
    points: StillPoint[];
    editOnClick: boolean;
  } | null>(null);
  const editingRef = useRef<number | null>(null);
  editingRef.current = editing;
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const [fieldPx, setFieldPx] = useState(0);
  useLayoutEffect(() => {
    const node = labelRef.current;
    if (!node) return;
    node.style.height = "auto";
    const next = node.scrollHeight;
    if (next <= 0) return;
    node.style.height = `${next}px`;
    setFieldPx((current) => (current === next ? current : next));
  }, [marks, editing, box.width, box.height]);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!viewport) return;
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const current = viewRef.current;
      const nextZoom = Math.min(
        4,
        Math.max(1, current.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08))
      );
      const ox = event.clientX - rect.left;
      const oy = event.clientY - rect.top;
      const contentX = (ox - current.x) / current.zoom;
      const contentY = (oy - current.y) / current.zoom;
      setZoom(nextZoom);
      setPan(
        clampPan(
          ox - contentX * nextZoom,
          oy - contentY * nextZoom,
          nextZoom,
          rect.width,
          rect.height
        )
      );
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [viewport]);

  function commit(next: SocialStillMark[]): void {
    setPast((current) => [...current, [...marksRef.current]]);
    onChange?.(next);
  }

  function undo(): void {
    setPast((current) => {
      const copy = [...current];
      const previous = copy.pop();
      if (previous) onChange?.(previous);
      return copy;
    });
    setSelected(null);
    setDraft(null);
  }

  function mine(mark: SocialStillMark): boolean {
    return markAuthor(mark, lineWriter) === viewer;
  }

  function removeSelected(): void {
    if (editingRef.current != null) return;
    if (selected == null || !marks[selected] || !mine(marks[selected])) return;
    commit(marks.filter((_, index) => index !== selected));
    setSelected(null);
  }

  function stopEditing(): readonly SocialStillMark[] {
    placeLock.current = false;
    const index = editingRef.current;
    if (index == null) return marksRef.current;
    editingRef.current = null;
    setEditing(null);
    const current = marksRef.current;
    const mark = current[index];
    if (mark?.type !== "text") return current;
    const text = mark.text.trim();
    const next = text
      ? current.map((item, at) =>
          at === index && item.type === "text" ? { ...item, text } : item
        )
      : current.filter((_, at) => at !== index);
    if (!text) setSelected(null);
    if (next !== current && (text === "" || text !== mark.text)) {
      marksRef.current = next;
      onChange?.(next);
    }
    return marksRef.current;
  }

  function closeFrame(): void {
    const current = stopEditing();
    const cleaned = current.filter(
      (mark) => mark.type !== "text" || mark.text.trim().length > 0
    );
    if (cleaned.length !== current.length) onChange?.(cleaned);
    onClose();
  }

  const closeRef = useRef(closeFrame);
  const undoRef = useRef(undo);
  const removeRef = useRef(removeSelected);
  const stopRef = useRef(stopEditing);
  closeRef.current = closeFrame;
  undoRef.current = undo;
  removeRef.current = removeSelected;
  stopRef.current = stopEditing;

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const labeling =
        event.target instanceof HTMLElement &&
        event.target.closest("[data-review-label]") != null;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (labeling) {
          stopRef.current();
          return;
        }
        closeRef.current();
        return;
      }
      if (!editable || labeling) return;
      if (event.key === " ") {
        spaceRef.current = true;
        setSpace(true);
        event.preventDefault();
        return;
      }
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        event.stopPropagation();
        removeRef.current();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        event.stopPropagation();
        undoRef.current();
      }
    };
    const onUp = (event: KeyboardEvent): void => {
      if (event.key !== " ") return;
      spaceRef.current = false;
      setSpace(false);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onUp, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onUp, true);
    };
  }, [editable]);

  if (typeof document === "undefined") return null;

  function pointFrom(event: React.PointerEvent): StillPoint | null {
    if (!stage) return null;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    if (!editable) return;
    if (spaceRef.current && viewRef.current.zoom > 1 && viewport) {
      panDrag.current = {
        x: event.clientX,
        y: event.clientY,
        panX: viewRef.current.x,
        panY: viewRef.current.y,
      };
      event.preventDefault();
      return;
    }
    const point = pointFrom(event);
    if (!point || !stage) return;
    const rect = stage.getBoundingClientRect();
    const live = editingRef.current != null ? stopEditing() : marks;
    const hit = hitTest(live, selected, point, rect.width, rect.height);
    if (hit) {
      const mark = live[hit.index];
      if (!mark || !mine(mark)) {
        setSelected(null);
        setForeign(hit.index);
        return;
      }
      setForeign(null);
      setSelected(hit.index);
      gesture.current = {
        mode: hit.handle === "body" ? "move" : "reshape",
        snapshot: [...live],
        index: hit.index,
        handle: hit.handle,
        start: point,
        origin: mark,
        points: [],
        editOnClick:
          hit.handle === "body" &&
          mark?.type === "text" &&
          selected === hit.index,
      };
    } else if (tool === "text" && live.length < MARK_LIMIT) {
      event.preventDefault();
      setForeign(null);
      placeLock.current = true;
      const placed = seatText(
        {
          type: "text" as const,
          color: paintOf(color),
          x: point.x,
          y: point.y,
          size: TEXT_SIZE,
          text: "",
          angle: 0,
          bold: false,
          by: viewer,
        },
        rect.width,
        rect.height,
        point.x,
        point.y
      );
      const next = [...live, placed];
      commit(next);
      setSelected(next.length - 1);
      setEditing(next.length - 1);
    } else if (live.length < MARK_LIMIT) {
      setSelected(null);
      setForeign(null);
      gesture.current = {
        mode: "draw",
        snapshot: [...live],
        index: null,
        handle: null,
        start: point,
        origin: null,
        points: [point],
        editOnClick: false,
      };
      const next = draftMark(
        tool,
        point,
        point,
        [point],
        color,
        event.shiftKey,
        rect.width,
        rect.height,
        weight
      );
      draftRef.current = next;
      setDraft(next);
    }
    if (typeof event.currentTarget.setPointerCapture === "function") {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // The drag still follows pointer move when capture is unavailable.
      }
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const pan = panDrag.current;
    if (pan && viewport) {
      const frame = viewport.getBoundingClientRect();
      setPan(
        clampPan(
          pan.panX + event.clientX - pan.x,
          pan.panY + event.clientY - pan.y,
          viewRef.current.zoom,
          frame.width,
          frame.height
        )
      );
      return;
    }
    const drag = gesture.current;
    const point = pointFrom(event);
    if (!drag || !point || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (drag.mode === "draw") {
      const points = [...drag.points, point];
      drag.points = points;
      if (Math.hypot(point.x - drag.start.x, point.y - drag.start.y) > 0.01) {
        drag.editOnClick = false;
      }
      const next = draftMark(
        tool,
        drag.start,
        point,
        points,
        color,
        event.shiftKey,
        rect.width,
        rect.height,
        weight
      );
      draftRef.current = next;
      setDraft(next);
      return;
    }
    if (drag.index == null || !drag.origin) return;
    const next =
      drag.mode === "move"
        ? moveMark(
            drag.origin,
            point.x - drag.start.x,
            point.y - drag.start.y,
            rect.width,
            rect.height
          )
        : reshapeMark(
            drag.origin,
            drag.handle ?? "body",
            point,
            event.shiftKey,
            rect.width,
            rect.height
          );
    onChange?.(
      drag.snapshot.map((mark, index) => (index === drag.index ? next : mark))
    );
  }

  function onPointerUp(): void {
    if (panDrag.current) {
      panDrag.current = null;
      return;
    }
    const drag = gesture.current;
    gesture.current = null;
    if (placeLock.current) {
      window.setTimeout(() => {
        placeLock.current = false;
        labelRef.current?.focus();
      }, 0);
    }
    if (!drag) return;
    if (drag.mode === "draw") {
      const mark = draftRef.current;
      draftRef.current = null;
      setDraft(null);
      if (!mark || !markFits(mark)) return;
      commit([...drag.snapshot, { ...mark, by: viewer }]);
      setSelected(drag.snapshot.length);
      return;
    }
    if (
      marksRef.current.some((mark) => mark.type !== "text" && !markFits(mark))
    ) {
      onChange?.([...drag.snapshot]);
      return;
    }
    const changed =
      JSON.stringify(marksRef.current) !== JSON.stringify(drag.snapshot);
    if (changed) setPast((current) => [...current, drag.snapshot]);
    if (drag.editOnClick && drag.index != null && !changed) {
      placeLock.current = true;
      setPast((current) => [...current, [...marksRef.current]]);
      setEditing(drag.index);
      window.setTimeout(() => {
        placeLock.current = false;
        labelRef.current?.focus();
      }, 0);
    }
  }

  function pickColor(next: string): void {
    const paint = paintOf(next);
    setColor(paint);
    if (
      selected == null ||
      !marks[selected] ||
      !mine(marks[selected]) ||
      marks[selected].color === paint
    )
      return;
    commit(
      marks.map((mark, index) =>
        index === selected ? { ...mark, color: paint } : mark
      )
    );
  }

  function pickWeight(next: StillWeight): void {
    setWeight(next);
    if (
      selected == null ||
      !marks[selected] ||
      !mine(marks[selected]) ||
      !hasWeight(marks[selected])
    )
      return;
    if ("weight" in marks[selected] && marks[selected].weight === next) return;
    commit(
      marks.map((mark, index) =>
        index === selected && hasWeight(mark) ? { ...mark, weight: next } : mark
      )
    );
  }

  function stepText(direction: -1 | 1): void {
    if (selected == null || marks[selected]?.type !== "text" || !mine(marks[selected]))
      return;
    const size = marks[selected].size;
    const next =
      direction > 0
        ? (TEXT_STEPS.find((step) => step > size + 0.001) ?? TEXT_MAX)
        : ([...TEXT_STEPS].reverse().find((step) => step < size - 0.001) ??
          TEXT_STEPS[0]);
    commit(
      marks.map((mark, index) =>
        index === selected && mark.type === "text"
          ? { ...mark, size: next }
          : mark
      )
    );
  }

  function toggleHighlight(): void {
    if (selected == null || marks[selected]?.type !== "text" || !mine(marks[selected]))
      return;
    const highlight = marks[selected].highlight !== true;
    commit(
      marks.map((mark, index) =>
        index === selected && mark.type === "text" ? { ...mark, highlight } : mark
      )
    );
  }

  function toggleBold(): void {
    if (selected == null || marks[selected]?.type !== "text" || !mine(marks[selected]))
      return;
    const bold = !marks[selected].bold;
    commit(
      marks.map((mark, index) =>
        index === selected && mark.type === "text" ? { ...mark, bold } : mark
      )
    );
  }

  function fit(): void {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function toggleHead(): void {
    if (selectedMark?.type !== "arrow" || !mine(selectedMark)) return;
    const next = !selectedMark.head;
    commit(
      marks.map((mark, index) =>
        index === selected ? { ...mark, head: next } : mark
      )
    );
  }

  function writeLabel(value: string): void {
    if (editing == null) return;
    const lines = value.replace(/\r\n/g, "\n").split("\n").slice(0, TEXT_BREAKS);
    const text = lines.join("\n").slice(0, TEXT_CHARS);
    const width = stage?.offsetWidth ?? 0;
    const height = stage?.offsetHeight ?? 0;
    onChange?.(
      marks.map((mark, index) => {
        if (index !== editing || mark.type !== "text") return mark;
        const next = { ...mark, text };
        if (width <= 0 || height <= 0) return next;
        return fitText(next, width, height);
      })
    );
  }

  function onLabelPointerDown(
    event: React.PointerEvent<HTMLTextAreaElement>
  ): void {
    event.stopPropagation();
    const index = editingRef.current;
    const current = index == null ? null : marksRef.current[index];
    if (current?.type !== "text" || index == null) return;
    const point = pointFrom(event);
    if (!point) return;
    labelDrag.current = {
      x: point.x,
      y: point.y,
      moved: false,
      snapshot: [...marksRef.current],
      origin: current,
    };
  }

  function onLabelPointerMove(
    event: React.PointerEvent<HTMLTextAreaElement>
  ): void {
    const drag = labelDrag.current;
    if (!drag || editing == null || !stage) return;
    const point = pointFrom(event);
    if (!point) return;
    const rect = stage.getBoundingClientRect();
    const threshold = rect.width > 0 ? 8 / rect.width : 0.04;
    if (
      !drag.moved &&
      Math.hypot(point.x - drag.x, point.y - drag.y) < threshold
    ) {
      return;
    }
    if (!drag.moved && typeof event.currentTarget.setPointerCapture === "function") {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    drag.moved = true;
    const next = moveMark(
      drag.origin,
      point.x - drag.x,
      point.y - drag.y,
      rect.width,
      rect.height
    );
    onChange?.(
      drag.snapshot.map((mark, index) => (index === editing ? next : mark))
    );
  }

  function onLabelPointerUp(): void {
    const drag = labelDrag.current;
    labelDrag.current = null;
    if (!drag?.moved) return;
    setPast((current) => [...current, drag.snapshot]);
  }

  const selectedMark = selected != null ? marks[selected] : null;
  const headOn = selectedMark?.type === "arrow" && selectedMark.head;
  const label = editing != null ? marks[editing] : null;
  const labelLayout =
    label?.type === "text"
      ? {
          box: textBox(label, box.width, box.height),
        }
      : null;
  const customOn = !SWATCHES.some((item) => item.hex === color);
  const textOn = selectedMark?.type === "text";
  const strokeOn =
    !textOn &&
    ((selectedMark != null && hasWeight(selectedMark)) ||
      (tool !== "text" && tool !== "highlight"));
  const shapeTool = SHAPES.find((item) => item.id === shape) ?? SHAPES[0];
  const ShapeIcon = shapeTool.icon;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4"
      onClick={closeFrame}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Frame"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-full max-w-full flex-col items-center gap-3 outline-none"
      >
        <div
          ref={setViewport}
          className="relative overflow-hidden"
          style={{ cursor: space && zoom > 1 ? "grab" : undefined }}
        >
          <div
            ref={setStage}
            className="relative overflow-hidden"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "0 0",
            }}
          >
            <img
              src={src}
              alt=""
              draggable={false}
              className="block max-h-[calc(100vh-8rem)] max-w-[calc(100vw-2rem)]"
            />
            <FrameMarks
              marks={marks}
              selected={editable ? selected : null}
              width={box.width}
              height={box.height}
              draft={draft}
              hidden={editing}
            />
            {editable ? (
              <div
                className="absolute inset-0 touch-none"
                role="application"
                aria-label="Draw on the frame"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
              />
            ) : null}
            {label?.type === "text" && labelLayout ? (
              <div
                className="absolute z-10 overflow-hidden"
                style={{
                  left: `${label.x * 100}%`,
                  top: `${label.y * 100}%`,
                  width:
                    box.width > 0
                      ? `${Math.max(12, labelLayout.box.w * box.width)}px`
                      : "4rem",
                  boxShadow: "0 0 0 1px rgba(255,255,255,0.85)",
                  background: label.highlight ? paintOf(label.color) : undefined,
                  borderRadius: label.highlight ? "0.2em" : undefined,
                }}
              >
                <textarea
                  ref={labelRef}
                  data-review-label="1"
                  aria-label="Label"
                  autoFocus
                  rows={1}
                  value={label.text}
                  spellCheck={false}
                  onChange={(event) => writeLabel(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.shiftKey) return;
                    const lines = label.text.split("\n");
                    if (lines.length >= TEXT_BREAKS) {
                      event.preventDefault();
                      return;
                    }
                    event.preventDefault();
                    const start = event.currentTarget.selectionStart;
                    const end = event.currentTarget.selectionEnd;
                    writeLabel(
                      `${label.text.slice(0, start)}\n${label.text.slice(end)}`
                    );
                    const at = start + 1;
                    window.requestAnimationFrame(() => {
                      const node = labelRef.current;
                      if (!node) return;
                      node.selectionStart = at;
                      node.selectionEnd = at;
                    });
                  }}
                  onPointerDown={onLabelPointerDown}
                  onPointerMove={onLabelPointerMove}
                  onPointerUp={onLabelPointerUp}
                  onBlur={() => {
                    if (placeLock.current || labelDrag.current) {
                      window.setTimeout(() => labelRef.current?.focus(), 0);
                      return;
                    }
                    stopEditing();
                  }}
                  placeholder="Label"
                  className="block w-full min-w-0 resize-none bg-transparent p-0 outline-none placeholder:text-white/75"
                  style={{
                    ...labelFaceStyle(label, label.size * (box.height || 160)),
                    height: fieldPx > 0 ? fieldPx : undefined,
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
        {editable && foreign != null && marks[foreign] ? (
          <p className="text-sm text-white">
            {markAuthor(marks[foreign], lineWriter) === "doctor"
              ? "Doctor's mark"
              : "Editor's mark"}
          </p>
        ) : null}
        {editable ? (
          <div className="flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full bg-zinc-900 px-2 py-1.5 text-white">
            {BAR.map((item) => {
              const Icon = item.icon;
              const on = tool === item.id;
              const button = (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  aria-pressed={on}
                  onClick={() => {
                    setTool(item.id);
                    setShapesOpen(false);
                  }}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full",
                    on && "bg-white text-zinc-900"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              );
              if (item.id !== "pen") return button;
              return (
                <span key="shapes-and-pen" className="contents">
                  <span className="relative">
                    <button
                      type="button"
                      aria-label="Shapes"
                      aria-pressed={isShape(tool)}
                      aria-expanded={shapesOpen}
                      onClick={() => setShapesOpen((open) => !open)}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-full",
                        isShape(tool) && "bg-white text-zinc-900"
                      )}
                    >
                      <ShapeIcon className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {shapesOpen ? (
                      <span className="absolute bottom-full left-1/2 z-20 mb-2 flex -translate-x-1/2 gap-1 rounded-full bg-zinc-800 p-1">
                        {SHAPES.map((entry) => {
                          const Icon = entry.icon;
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              aria-label={entry.label}
                              aria-pressed={tool === entry.id}
                              onClick={() => {
                                setShape(entry.id);
                                setTool(entry.id);
                                setShapesOpen(false);
                              }}
                              className={cn(
                                "flex h-8 w-8 items-center justify-center rounded-full",
                                tool === entry.id && "bg-white text-zinc-900"
                              )}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </button>
                          );
                        })}
                      </span>
                    ) : null}
                  </span>
                  {button}
                </span>
              );
            })}
            {selectedMark?.type === "arrow" ? (
              <button
                type="button"
                aria-label="Arrow head"
                aria-pressed={headOn}
                onClick={toggleHead}
                className={cn(
                  "h-8 rounded-full px-2 text-xs",
                  headOn && "bg-white text-zinc-900"
                )}
              >
                Head
              </button>
            ) : null}
            {textOn ? (
              <>
                <button
                  type="button"
                  aria-label="Smaller"
                  onClick={() => stepText(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Larger"
                  onClick={() => stepText(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Bold"
                  aria-pressed={
                    selectedMark?.type === "text" && selectedMark.bold === true
                  }
                  onClick={toggleBold}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full",
                    selectedMark?.type === "text" &&
                      selectedMark.bold &&
                      "bg-white text-zinc-900"
                  )}
                >
                  <Bold className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Highlight text"
                  aria-pressed={
                    selectedMark?.type === "text" && selectedMark.highlight === true
                  }
                  onClick={toggleHighlight}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full",
                    selectedMark?.type === "text" &&
                      selectedMark.highlight &&
                      "bg-white text-zinc-900"
                  )}
                >
                  <Highlighter className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : null}
            {strokeOn ? (
              <span className="flex items-center gap-1 px-1">
                {WEIGHTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    aria-pressed={weight === item.id}
                    onClick={() => pickWeight(item.id)}
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full",
                      weight === item.id && "bg-white/20"
                    )}
                  >
                    <span
                      className="rounded-full bg-white"
                      style={{
                        width:
                          item.id === "thin"
                            ? 4
                            : item.id === "medium"
                              ? 8
                              : 12,
                        height:
                          item.id === "thin"
                            ? 4
                            : item.id === "medium"
                              ? 8
                              : 12,
                      }}
                    />
                  </button>
                ))}
              </span>
            ) : null}
            <span className="mx-1 h-5 w-px bg-white/20" aria-hidden="true" />
            {SWATCHES.map((item) => (
              <button
                key={item.hex}
                type="button"
                aria-label={item.name}
                aria-pressed={color === item.hex}
                onClick={() => pickColor(item.hex)}
                className={cn(
                  "h-5 w-5 rounded-full border-2",
                  color === item.hex ? "border-white" : "border-transparent"
                )}
                style={{ backgroundColor: item.hex }}
              />
            ))}
            <label
              className={cn(
                "relative h-6 w-6 rounded-full p-0.5",
                customOn && "ring-2 ring-white"
              )}
              style={{
                background:
                  "conic-gradient(#ff3b30, #ffcc00, #34c759, #32ade6, #5856d6, #ff2d55, #ff3b30)",
              }}
            >
              <span
                className="block h-full w-full rounded-full border border-black/30"
                style={{ backgroundColor: customOn ? color : custom }}
              />
              <input
                type="color"
                aria-label="Custom color"
                value={customOn ? color : custom}
                onChange={(event) => {
                  setCustom(paintOf(event.target.value));
                  pickColor(event.target.value);
                }}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
            <span className="mx-1 h-5 w-px bg-white/20" aria-hidden="true" />
            {zoom > 1.02 ? (
              <button
                type="button"
                aria-label="Fit the picture"
                onClick={fit}
                className="h-8 rounded-full px-2 text-xs"
              >
                {Math.round(zoom * 100)}%
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Undo"
              disabled={past.length === 0}
              onClick={undo}
              className="flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={closeFrame}
              className="h-8 rounded-full px-3 text-sm"
            >
              Done
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-full bg-zinc-900 px-3 text-sm text-white"
          >
            Close
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
