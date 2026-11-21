/**
 * The doctor or the editor watches the file and writes what should change.
 * Nothing here trims or replaces the video.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Plus, Send, X } from "lucide-react";
import { formatTime } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import { cutFollow } from "./card-follow";
import {
  packReviewLine,
  readReviewLine,
  REVIEW_MARK_LIMIT,
  type ReviewMark,
} from "./review-line";
import { reviewFrame, reviewPlaceholderRatio } from "./review-frame";
import {
  applyReviewFrameMarks,
  firstUnreadTurnId,
  groupReviewTurns,
  mergeReviewTurns,
  peerArrivalCount,
  replaceReviewTurn,
  reviewDayLabel,
  reviewLatestLabel,
  reviewSendEchoed,
} from "./review-thread";
import { ReviewFrameDialog, ReviewStillThumb } from "./ReviewStill";
import { captureReviewFrame } from "./review-still";
import {
  changeRoundLabel,
  dividerText,
  reviewHeading,
  sinceLabel,
  type SocialCardRound,
} from "./round-status";
import {
  addEditorCardChange,
  addSocialCardChange,
  addSocialCardTurn,
  listEditorCardChanges,
  listSocialCardChanges,
  listSocialCardThread,
  listSocialCardTimeline,
  listEditorCardTimeline,
  sendSocialCardRound,
  markEditorCardRead,
  markSocialCardRead,
  patchEditorCardChange,
  patchSocialCardChange,
  removeEditorCardChange,
  removeSocialCardChange,
  saveSocialCardFrameMarks,
  uploadReviewStill,
  watchSocialCardTurns,
  type ReviewLiveStatus,
  type SocialCard,
  type SocialCardChange,
  type SocialCardReads,
  type SocialCardThread,
  type SocialCardTimelineStep,
  type SocialCardTurn,
  type SocialScrap,
  type SocialStillMark,
} from "./social-cards";

const FRAME_LIMIT = 6;
const READ_GAP_MS = 5_000;
const EMPTY_READS: SocialCardReads = { doctor: null, editor: null };

function openedThread(
  loaded: SocialCardTurn[] | SocialCardThread
): SocialCardThread & { known: boolean } {
  if (Array.isArray(loaded)) return { turns: loaded, reads: EMPTY_READS, known: false };
  return { turns: loaded.turns, reads: loaded.reads ?? EMPTY_READS, known: true };
}
const MESSAGE_LIMIT = 500;
const COUNTER_FROM = 450;

type ReviewDraft = {
  text: string;
  marks: ReviewMark[];
  scrapId: string;
  stills: DraftStill[];
};

const reviewDrafts = new Map<string, ReviewDraft>();

export function reviewCanSend(text: string, sending: boolean): boolean {
  return !sending && text.trim().length > 0 && text.length <= MESSAGE_LIMIT;
}

function oneChangeLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

function sideLabel(side: "doctor" | "editor"): string {
  return side === "doctor" ? "Doctor" : "Editor";
}

function readyQuestion(
  unread: boolean,
  open: number,
  cutting: string | null
): string {
  const base = readyQuestionBody(unread, open);
  return cutting ? `${cutting} ${base}` : base;
}

function readyQuestionBody(unread: boolean, open: number): string {
  const changes =
    open === 1 ? "1 change is still open" : `${open} changes are still open`;
  if (unread && open > 0) {
    return `The editor sent lines you have not read, and ${changes}. Mark ready anyway?`;
  }
  if (open > 0) {
    const named = changes.charAt(0).toUpperCase() + changes.slice(1);
    return `${named}. Mark ready anyway?`;
  }
  return "The editor sent lines you have not read. Mark ready anyway?";
}

/** Drops every unsent draft. A reload does this on its own. */
export function clearReviewDrafts(): void {
  for (const draft of reviewDrafts.values()) {
    for (const still of draft.stills) URL.revokeObjectURL(still.previewUrl);
  }
  reviewDrafts.clear();
}

function scrapLabel(kind: SocialScrap["fileKind"]): string {
  if (kind === "photo") return "Photo";
  if (kind === "video") return "Video";
  if (kind === "audio") return "Audio";
  if (kind === "document") return "Document";
  return "File";
}

function resourceName(kind: SocialScrap["fileKind"], index: number): string {
  return `${kind === "video" ? "Video" : "Photo"} ${index + 1}`;
}

function clipboardHasPicture(data: DataTransfer): boolean {
  const items = data.items;
  if (items) {
    for (let i = 0; i < items.length; i += 1) {
      if ((items[i]?.type ?? "").startsWith("image/")) return true;
    }
  }
  const files = data.files;
  if (files) {
    for (let i = 0; i < files.length; i += 1) {
      if ((files[i]?.type ?? "").startsWith("image/")) return true;
    }
  }
  return false;
}

type DraftStill = {
  id: string;
  atMs: number;
  previewUrl: string;
  file: File;
  marks: SocialStillMark[];
};

type UploadedFrame = {
  stillPath: string;
  stillMs: number;
  stillMarks?: { marks: SocialStillMark[] };
};

type PendingSend = {
  id: string;
  text: string;
  marks: ReviewMark[];
  scrapId: string;
  stills: DraftStill[];
  uploaded: UploadedFrame[] | null;
  error: string | null;
  /** Turn ids already on screen when this send started. */
  seenIds: string[];
};

function framesOf(turn: SocialCardTurn): {
  url: string;
  ms: number;
  marks: SocialStillMark[];
}[] {
  if (turn.stills && turn.stills.length > 0) {
    return turn.stills
      .filter((item) => item.url)
      .map((item) => ({
        url: item.url,
        ms: item.ms,
        marks: item.marks?.marks ?? [],
      }));
  }
  if (!turn.stillUrl) return [];
  return [
    {
      url: turn.stillUrl,
      ms: turn.stillMs ?? turn.atMs ?? 0,
      marks: turn.stillMarks?.marks ?? [],
    },
  ];
}

function withFrameMarks(
  turn: SocialCardTurn,
  index: number,
  marks: readonly SocialStillMark[]
): SocialCardTurn {
  const packed = marks.length > 0 ? { marks: [...marks] } : null;
  if (turn.stills && turn.stills.length > 0) {
    let seen = -1;
    const stills = turn.stills.map((frame) => {
      if (!frame.url) return frame;
      seen += 1;
      return seen === index ? { ...frame, marks: packed } : frame;
    });
    return {
      ...turn,
      stills,
      stillMarks: index === 0 ? packed : turn.stillMarks,
    };
  }
  return { ...turn, stillMarks: packed };
}

function keepFramePictures(current: SocialCardTurn, fresh: SocialCardTurn): SocialCardTurn {
  const stills = fresh.stills?.map((frame, index) => ({
    ...frame,
    url: current.stills?.[index]?.url || (index === 0 ? current.stillUrl : null) || frame.url,
  }));
  return {
    ...fresh,
    stillUrl: current.stillUrl || fresh.stillUrl,
    stills: stills && stills.length > 0 ? stills : current.stills,
  };
}

function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function spanLabel(
  turn: Pick<SocialCardTurn, "atMs" | "endMs">
): string | null {
  if (turn.atMs == null) return null;
  if (turn.endMs == null) return clock(turn.atMs);
  return `${clock(turn.atMs)}–${clock(turn.endMs)}`;
}

function instructionPieces(
  id: string,
  text: string,
  placed: readonly ReviewMark[],
  onSeek: (ms: number) => void
): JSX.Element[] {
  const ordered = [...placed].sort((a, b) => a.atIndex - b.atIndex);
  let cursor = 0;
  const pieces: JSX.Element[] = [];
  ordered.forEach((mark, index) => {
    const at = Math.min(text.length, Math.max(cursor, mark.atIndex));
    if (at > cursor) {
      pieces.push(
        <span key={`w-${id}-${index}`}>{text.slice(cursor, at)}</span>
      );
    }
    const label = spanLabel(mark);
    if (label) {
      pieces.push(
        <TimeChip
          key={`t-${id}-${index}`}
          label={label}
          onSeek={() => onSeek(mark.atMs)}
        />
      );
    }
    cursor = at;
  });
  if (cursor < text.length) {
    pieces.push(<span key={`w-${id}-end`}>{text.slice(cursor)}</span>);
  }
  return pieces;
}

function TimeChip({
  label,
  onSeek,
  onRemove,
}: {
  label: string;
  onSeek: () => void;
  onRemove?: () => void;
}): JSX.Element {
  return (
    <span className="mx-0.5 inline-flex h-6 max-w-full items-center gap-1 rounded-md border border-border bg-background px-1.5 align-middle text-sm text-foreground">
      <button
        type="button"
        onClick={onSeek}
        className="font-medium"
        aria-label={`Jump to ${label}`}
      >
        {label}
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="text-muted-foreground"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </span>
  );
}

type ReviewCard = Pick<
  SocialCard,
  "id" | "title" | "fileKind" | "format" | "words" | "editorName" | "round"
>;

function ChangeRows({
  rows,
  viewer,
  editable,
  rewordId,
  onReword,
  onCommit,
  onTick,
  onRemove,
  onSeek,
  onFrame,
  round,
}: {
  rows: readonly SocialCardChange[];
  viewer: "doctor" | "editor";
  editable: boolean;
  rewordId: string | null;
  onReword: (id: string | null) => void;
  onCommit: (item: SocialCardChange, value: string) => void;
  onTick: (item: SocialCardChange) => void;
  onRemove: (item: SocialCardChange) => void;
  onSeek: (item: SocialCardChange) => void;
  onFrame: (id: string, index: number) => void;
  round: SocialCardRound | null;
}): JSX.Element {
  return (
    <ul className="space-y-2">
      {rows.map((item) => {
        const when = item.atMs == null ? null : (spanLabel(item) ?? clock(item.atMs));
        const label = changeRoundLabel(item, round);
        return (
          <li key={item.id} className="flex items-start gap-2 text-sm">
            {editable && item.cut == null ? (
              <button
                type="button"
                aria-pressed={Boolean(item.doneBy)}
                onClick={() => onTick(item)}
                className="h-8 shrink-0 rounded-md border border-border px-2 text-xs"
              >
                {item.doneBy ? "Done" : "Open"}
              </button>
            ) : null}
            <div className="min-w-0 flex-1">
              {rewordId === item.id ? (
                <input
                  aria-label="Reword"
                  defaultValue={item.text}
                  maxLength={200}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    onCommit(item, event.currentTarget.value);
                    onReword(null);
                  }}
                  className="h-8 w-full rounded-md border border-border px-2 text-sm"
                />
              ) : (
                <p>{item.text}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {sideLabel(item.by)}
                {item.doneBy ? ` · Done by ${sideLabel(item.doneBy)}` : ""}
                {label ? ` · ${label}` : ""}
              </p>
              {when ? (
                <button type="button" className="text-xs text-muted-foreground" onClick={() => onSeek(item)}>
                  {when}
                </button>
              ) : null}
              {item.turnId && item.stillIndex != null ? (
                <button
                  type="button"
                  className="ml-2 text-xs text-muted-foreground"
                  onClick={() => item.turnId && item.stillIndex != null && onFrame(item.turnId, item.stillIndex)}
                >
                  Open this frame
                </button>
              ) : null}
            </div>
            {editable && item.cut == null && item.round == null && item.by === viewer ? (
              <div className="flex shrink-0 gap-1">
                <button type="button" className="text-xs text-muted-foreground" onClick={() => onReword(item.id)}>
                  Reword
                </button>
                <button type="button" className="text-xs text-muted-foreground" onClick={() => onRemove(item)}>
                  Remove
                </button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function SocialCardReview({
  token,
  card,
  fileUrl,
  fileNotice = null,
  scraps,
  busy,
  viewer = "doctor",
  loadTurns = listSocialCardThread,
  markRead = viewer === "editor" ? markEditorCardRead : markSocialCardRead,
  sendTurn = addSocialCardTurn,
  watchTurns = watchSocialCardTurns,
  uploadStill = uploadReviewStill,
  saveFrameMarks = saveSocialCardFrameMarks,
  loadChanges = viewer === "editor" ? listEditorCardChanges : listSocialCardChanges,
  addChange = viewer === "editor" ? addEditorCardChange : addSocialCardChange,
  patchChange = viewer === "editor" ? patchEditorCardChange : patchSocialCardChange,
  removeChange = viewer === "editor" ? removeEditorCardChange : removeSocialCardChange,
  sendRound = sendSocialCardRound,
  loadTimeline = viewer === "editor" ? listEditorCardTimeline : listSocialCardTimeline,
  onShowDraft,
  onMarkReady,
  readyAsk = false,
  onConfirmReady,
  onCancelReady,
  onOpenScrap,
  onUnplayable,
  onPickCut,
  cutting = false,
  notice = null,
  locked = false,
  pendingCutId = null,
  onTakeCut,
  returned = false,
  onLeave,
  onMissing,
}: {
  token: string;
  card: ReviewCard;
  fileUrl: string | null;
  fileNotice?: string | null;
  scraps: readonly SocialScrap[];
  busy: boolean;
  viewer?: "doctor" | "editor";
  loadTurns?: (
    token: string,
    id: string,
    after?: string
  ) => Promise<SocialCardTurn[] | SocialCardThread>;
  markRead?: (token: string, id: string, at: string) => Promise<void>;
  sendTurn?: typeof addSocialCardTurn;
  /** Called when a line is saved, and again when the socket connects. */
  watchTurns?: (
    cardId: string,
    onWake: (reason?: "marks" | "changes" | "rounds") => void,
    options?: {
      token?: string;
      onStatus?: (status: ReviewLiveStatus) => void;
    }
  ) => () => void;
  uploadStill?: typeof uploadReviewStill;
  /** Writes the drawing back onto a frame already in the thread. */
  saveFrameMarks?: typeof saveSocialCardFrameMarks;
  loadChanges?: (token: string, id: string) => Promise<SocialCardChange[]>;
  addChange?: typeof addSocialCardChange;
  patchChange?: typeof patchSocialCardChange;
  removeChange?: typeof removeSocialCardChange;
  sendRound?: typeof sendSocialCardRound;
  loadTimeline?: typeof listSocialCardTimeline;
  onShowDraft?: () => void;
  onMarkReady?: () => void;
  /** The editor wrote lines this doctor has not read. */
  readyAsk?: boolean;
  onConfirmReady?: () => void;
  onCancelReady?: () => void;
  onOpenScrap?: (scrapId: string) => void;
  onUnplayable?: () => void;
  onPickCut?: () => void;
  cutting?: boolean;
  notice?: string | null;
  /** The thread stays on the sheet and does not load. */
  locked?: boolean;
  /** A new file is waiting. Empty means the box can load it. */
  pendingCutId?: string | null;
  onTakeCut?: () => void;
  /** The handoff ended. Send is off and the draft stays. */
  returned?: boolean;
  onLeave?: () => void;
  onMissing?: () => void;
}): JSX.Element {
  const videoRef = useRef<HTMLVideoElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<HTMLElement | null>(null);
  const [stretching, setStretching] = useState(false);
  const [turns, setTurns] = useState<SocialCardTurn[]>([]);
  const [reads, setReads] = useState<SocialCardReads>(EMPTY_READS);
  const turnsRef = useRef<SocialCardTurn[]>([]);
  const noteReadRef = useRef<() => void>(() => undefined);
  const frameSaveRef = useRef<{
    id: string;
    index: number;
    marks: SocialStillMark[];
    stamp: string;
  } | null>(null);
  const frameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frameFlight = useRef(false);
  const frameAgain = useRef(false);
  const marksEpoch = useRef(0);
  const aliveRef = useRef(true);
  const saveFrameRef = useRef(saveFrameMarks);
  const reviewTokenRef = useRef(token);
  const reviewCardRef = useRef(card.id);
  saveFrameRef.current = saveFrameMarks;
  reviewTokenRef.current = token;
  reviewCardRef.current = card.id;
  const flushFrameRef = useRef<() => void>(() => undefined);
  const [awaiting, setAwaiting] = useState(0);
  const [live, setLive] = useState<ReviewLiveStatus>("live");
  const liveRef = useRef<ReviewLiveStatus>("live");
  const [offline, setOffline] = useState(false);
  const [reconnect, setReconnect] = useState(false);
  const [heard, setHeard] = useState("");
  const refreshedStills = useRef(new Set<string>());
  const peerNameRef = useRef("the editor");
  peerNameRef.current =
    viewer === "editor" ? "the doctor" : card.editorName?.trim() || "the editor";
  const [text, setText] = useState("");
  const [marks, setMarks] = useState<ReviewMark[]>([]);
  const [scrapId, setScrapId] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [pasteNote, setPasteNote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changes, setChanges] = useState<SocialCardChange[]>([]);
  const [round, setRound] = useState<SocialCardRound | null>(card.round ?? null);
  const [steps, setSteps] = useState<SocialCardTimelineStep[]>([]);
  const [extraAsk, setExtraAsk] = useState(false);
  const [oldCut, setOldCut] = useState<string | null>(null);
  const [sendingRound, setSendingRound] = useState(false);
  const [openOlder, setOpenOlder] = useState(false);
  const [changesOpen, setChangesOpen] = useState(false);
  const [changeDraft, setChangeDraft] = useState("");
  const [rewordId, setRewordId] = useState<string | null>(null);
  const [changeNote, setChangeNote] = useState<string | null>(null);
  const [holdReady, setHoldReady] = useState(false);
  const changeFlight = useRef(0);
  const canEditChanges = !locked && !returned;

  async function flushFrame(): Promise<void> {
    const pending = frameSaveRef.current;
    if (!pending) return;
    if (frameFlight.current) {
      frameAgain.current = true;
      return;
    }
    frameFlight.current = true;
    marksEpoch.current += 1;
    const stamp = pending.stamp;
    try {
      const packed = pending.marks.length > 0 ? { marks: pending.marks } : null;
      const turn = await saveFrameRef.current(
        reviewTokenRef.current,
        reviewCardRef.current,
        pending.id,
        pending.index,
        packed
      );
      if (!aliveRef.current) return;
      const latest = frameSaveRef.current;
      if (!latest || latest.id !== pending.id || latest.stamp !== stamp) return;
      frameSaveRef.current = null;
      setTurns((current) => {
        const next = current.map((item) =>
          item.id === turn.id ? keepFramePictures(item, turn) : item
        );
        turnsRef.current = next;
        return next;
      });
    } catch {
      if (aliveRef.current) setError("Could not save the drawing");
    } finally {
      frameFlight.current = false;
      if (frameAgain.current) {
        frameAgain.current = false;
        void flushFrame();
      }
    }
  }
  flushFrameRef.current = () => {
    void flushFrame();
  };

  function rememberFrame(id: string, index: number, marks: SocialStillMark[]): void {
    frameSaveRef.current = { id, index, marks, stamp: JSON.stringify(marks) };
    setTurns((current) => {
      const next = current.map((turn) =>
        turn.id === id ? withFrameMarks(turn, index, marks) : turn
      );
      turnsRef.current = next;
      return next;
    });
    if (frameTimer.current) clearTimeout(frameTimer.current);
    frameTimer.current = setTimeout(() => {
      frameTimer.current = null;
      flushFrameRef.current();
    }, 400);
  }

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (frameTimer.current) {
        clearTimeout(frameTimer.current);
        frameTimer.current = null;
      }
      const pending = frameSaveRef.current;
      if (!pending) return;
      const packed = pending.marks.length > 0 ? { marks: pending.marks } : null;
      void saveFrameRef.current(
        reviewTokenRef.current,
        reviewCardRef.current,
        pending.id,
        pending.index,
        packed
      ).catch(() => undefined);
    };
  }, []);
  const [sending, setSending] = useState(false);
  const [taking, setTaking] = useState(false);
  const [stills, setStills] = useState<DraftStill[]>([]);
  const textRef = useRef(text);
  const marksRef = useRef(marks);
  const scrapRef = useRef(scrapId);
  const boxStillsRef = useRef(stills);
  textRef.current = text;
  marksRef.current = marks;
  const [cutBanner, setCutBanner] = useState<"new" | "load" | null>(null);
  const takenCut = useRef<string | null>(null);
  const takeCutRef = useRef(onTakeCut);
  const missingRef = useRef(onMissing);
  takeCutRef.current = onTakeCut;
  missingRef.current = onMissing;
  useEffect(() => {
    if (!pendingCutId || takenCut.current === pendingCutId) return;
    if (cutFollow(marksRef.current.length > 0) === "wait") {
      setCutBanner("load");
      return;
    }
    takenCut.current = pendingCutId;
    setCutBanner("new");
    takeCutRef.current?.();
  }, [pendingCutId]);
  useEffect(() => {
    if (!addOpen) return;
    function close(event: MouseEvent): void {
      const target = event.target;
      if (!(target instanceof Node) || addRef.current?.contains(target)) return;
      setAddOpen(false);
    }
    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") setAddOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [addOpen]);
  scrapRef.current = scrapId;
  boxStillsRef.current = stills;
  const [unsent, setUnsent] = useState<PendingSend[]>([]);
  const [atBottom, setAtBottom] = useState(true);
  const listRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const holdNewRef = useRef(false);
  const pinning = useRef(false);
  const placeThreadRef = useRef<() => void>(() => undefined);
  const newLocked = useRef(false);
  const [newFrom, setNewFrom] = useState<string | null>(null);
  const newMarkRef = useRef<HTMLParagraphElement>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<{ id: string; index: number } | null>(
    null
  );
  const [stage, setStage] = useState<{ width: number; height: number } | null>(
    null
  );
  const [shot, setShot] = useState<{ url: string; ratio: number } | null>(null);

  function closeSentFrame(): void {
    if (frameTimer.current) {
      clearTimeout(frameTimer.current);
      frameTimer.current = null;
    }
    setSentAt(null);
    flushFrameRef.current();
  }

  const video = card.fileKind === "video";
  const ratio =
    fileUrl && shot?.url === fileUrl
      ? shot.ratio
      : reviewPlaceholderRatio(card.format, card.words.crop);
  const laid =
    stage && stage.width > 0 && stage.height > 0
      ? reviewFrame(stage.width, stage.height, ratio, Boolean(video && fileUrl))
      : null;

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const read = () => {
      const box = row.getBoundingClientRect();
      const next = {
        width: Math.round(box.width),
        height: Math.round(box.height),
      };
      setStage((prev) =>
        prev && prev.width === next.width && prev.height === next.height
          ? prev
          : next
      );
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  function rememberRatio(url: string, width: number, height: number): void {
    if (width > 0 && height > 0) setShot({ url, ratio: width / height });
  }

  const stillsRef = useRef<DraftStill[]>([]);
  stillsRef.current = [
    ...stills,
    ...unsent.flatMap((item) => item.stills),
  ];
  useLayoutEffect(() => {
    const id = card.id;
    const saved = reviewDrafts.get(id);
    if (saved) {
      textRef.current = saved.text;
      marksRef.current = saved.marks;
      scrapRef.current = saved.scrapId;
      boxStillsRef.current = saved.stills;
      setText(saved.text);
      setMarks(saved.marks);
      setScrapId(saved.scrapId);
      setStills(saved.stills);
      writeInstruction(saved.text, saved.marks);
    }
    return () => {
      const draft = {
        text: textRef.current,
        marks: marksRef.current,
        scrapId: scrapRef.current,
        stills: boxStillsRef.current,
      };
      const empty =
        draft.text.trim().length === 0 &&
        draft.marks.length === 0 &&
        draft.scrapId.length === 0 &&
        draft.stills.length === 0;
      if (empty) reviewDrafts.delete(id);
      else reviewDrafts.set(id, draft);
      const kept = new Set(
        (reviewDrafts.get(id)?.stills ?? []).map((item) => item.previewUrl)
      );
      for (const item of stillsRef.current) {
        if (!kept.has(item.previewUrl)) URL.revokeObjectURL(item.previewUrl);
      }
    };
    // Restores the draft for this card once. The latest words live in the refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);

  useEffect(() => {
    if (live === "live" || offline) {
      setReconnect(false);
      return;
    }
    const timer = window.setTimeout(() => setReconnect(true), 2_000);
    return () => window.clearTimeout(timer);
  }, [live, offline]);

  useEffect(() => {
    if (locked) return;
    let gone = false;
    let running = false;
    let pending = false;
    let seeded = false;
    let poll: ReturnType<typeof setInterval> | null = null;
    const seenCard = card.id;
    turnsRef.current = [];
    newLocked.current = false;
    stickRef.current = true;
    holdNewRef.current = false;
    setNewFrom(null);
    setAtBottom(true);
    setTurns([]);
    setReads(EMPTY_READS);
    setChangeDraft("");
    setChangeNote(null);
    setAwaiting(0);
    liveRef.current = "live";
    setLive("live");
    setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    refreshedStills.current = new Set();

    let sentReadAt = 0;
    let readTimer: ReturnType<typeof setTimeout> | null = null;
    let queuedRead: string | null = null;
    const noteRead = () => {
      if (gone || document.visibilityState === "hidden" || !stickRef.current) return;
      const at = turnsRef.current[turnsRef.current.length - 1]?.createdAt;
      if (!at) return;
      queuedRead = at;
      if (readTimer != null) return;
      const wait = sentReadAt === 0 ? 0 : Math.max(0, READ_GAP_MS - (Date.now() - sentReadAt));
      readTimer = setTimeout(() => {
        readTimer = null;
        const next = queuedRead;
        queuedRead = null;
        if (!next || gone || document.visibilityState === "hidden" || !stickRef.current) return;
        sentReadAt = Date.now();
        void markRead(token, seenCard, next).catch(() => undefined);
      }, wait);
    };
    noteReadRef.current = noteRead;

    const apply = (
      loaded: SocialCardTurn[] | SocialCardThread,
      withMarks = false,
      startedEpoch = marksEpoch.current
    ) => {
      const opened = openedThread(loaded);
      const previous = turnsRef.current;
      let next = mergeReviewTurns(previous, opened.turns);
      if (withMarks && marksEpoch.current === startedEpoch) {
        next = applyReviewFrameMarks(next, opened.turns);
      }
      const pending = frameSaveRef.current;
      if (pending) {
        next = next.map((turn) =>
          turn.id === pending.id ? withFrameMarks(turn, pending.index, pending.marks) : turn
        );
      }
      if (!newLocked.current && opened.known) {
        newLocked.current = true;
        const mine = viewer === "doctor" ? opened.reads.doctor : opened.reads.editor;
        const id = firstUnreadTurnId(next, viewer, mine);
        if (id) {
          setNewFrom(id);
          stickRef.current = false;
          holdNewRef.current = true;
          setAtBottom(false);
        }
      }
      const fresh = seeded ? peerArrivalCount(previous, next, viewer) : 0;
      const arrivals = stickRef.current ? 0 : fresh;
      seeded = true;
      turnsRef.current = next;
      setTurns(next);
      setReads(opened.reads);
      if (fresh > 0) setHeard(`New message from ${peerNameRef.current}`);
      if (stickRef.current) setAwaiting(0);
      else if (arrivals > 0) setAwaiting((count) => count + arrivals);
      noteRead();
    };

    const pull = (after?: string) => {
      if (gone) return;
      if (running) {
        pending = true;
        return;
      }
      running = true;
      const request = after
        ? loadTurns(token, seenCard, after)
        : loadTurns(token, seenCard);
      void Promise.resolve()
        .then(() => request)
        .then((rows) => {
          if (gone) return;
          apply(rows);
          setError((current) =>
            current === "Could not load the messages" ? null : current
          );
        })
        .catch((err: unknown) => {
          if (gone) return;
          const message = err instanceof Error ? err.message : "";
          if (/not found/i.test(message)) {
            missingRef.current?.();
            return;
          }
          if (turnsRef.current.length > 0) return;
          setError("Could not load the messages");
        })
        .finally(() => {
          running = false;
          if (gone || !pending) return;
          pending = false;
          const newest = turnsRef.current[turnsRef.current.length - 1]?.createdAt;
          pull(seeded ? newest : undefined);
        });
    };

    const pullMarks = () => {
      if (gone) return;
      const started = marksEpoch.current;
      void loadTurns(token, seenCard)
        .then((rows) => {
          if (gone) return;
          apply(rows, true, started);
        })
        .catch(() => undefined);
    };

    const pullChanges = () => {
      if (gone || changeFlight.current > 0) return;
      const seen = changeFlight.current;
      void loadChanges(token, seenCard)
        .then((rows) => {
          if (gone || changeFlight.current !== seen) return;
          setChanges(rows);
        })
        .catch(() => undefined);
    };

    const pullRound = () => {
      if (gone) return;
      void loadTimeline(token, seenCard)
        .then((rows) => {
          if (!gone) setSteps(rows);
        })
        .catch(() => undefined);
    };

    const catchUp = (reason?: "marks" | "changes" | "rounds") => {
      if (reason === "rounds") {
        pullChanges();
        pullRound();
        return;
      }
      if (reason === "changes") {
        pullChanges();
        return;
      }
      if (reason === "marks") {
        pullMarks();
        return;
      }
      const newest = turnsRef.current[turnsRef.current.length - 1]?.createdAt;
      pull(newest);
    };

    function armPoll(): void {
      if (poll) {
        clearInterval(poll);
        poll = null;
      }
      if (gone || document.visibilityState === "hidden") return;
      const wait = liveRef.current === "live" ? 120_000 : 30_000;
      poll = setInterval(() => {
        if (gone || document.visibilityState === "hidden") return;
        pullMarks();
      }, wait);
    }

    pull();
    pullRound();
    const stop = watchTurns?.(seenCard, catchUp, {
      token,
      onStatus: (status) => {
        if (gone) return;
        liveRef.current = status;
        setLive(status);
        armPoll();
      },
    });
    const onVisible = () => {
      if (document.visibilityState !== "visible") {
        armPoll();
        return;
      }
      catchUp();
      armPoll();
    };
    const onFocus = () => catchUp();
    const onOnline = () => {
      setOffline(false);
      catchUp();
    };
    const onOffline = () => setOffline(true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    armPoll();
    return () => {
      gone = true;
      if (poll) clearInterval(poll);
      stop?.();
      if (readTimer) clearTimeout(readTimer);
      noteReadRef.current = () => undefined;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [token, card.id, loadTurns, loadChanges, loadTimeline, markRead, locked, watchTurns, viewer]);

  useEffect(() => {
    let gone = false;
    setChanges([]);
    void loadChanges(token, card.id)
      .then((rows) => {
        if (!gone && changeFlight.current === 0) setChanges(rows);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [token, card.id, loadChanges]);

  placeThreadRef.current = () => {
    const el = listRef.current;
    if (!el) return;
    pinning.current = true;
    try {
      if (stickRef.current) {
        el.scrollTop = el.scrollHeight;
        return;
      }
      const node = newMarkRef.current;
      if (!holdNewRef.current || !node) return;
      const delta =
        node.getBoundingClientRect().top - el.getBoundingClientRect().top;
      el.scrollTop += delta - 12;
    } finally {
      pinning.current = false;
    }
  };

  useLayoutEffect(() => {
    placeThreadRef.current();
  }, [turns, unsent, newFrom]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const inner = el.firstElementChild;
    const observer = new ResizeObserver(() => placeThreadRef.current());
    observer.observe(el);
    if (inner instanceof Element) observer.observe(inner);
    return () => observer.disconnect();
  }, [locked]);

  function onListScroll(): void {
    if (pinning.current) return;
    const el = listRef.current;
    if (!el) return;
    holdNewRef.current = false;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    stickRef.current = near;
    setAtBottom(near);
    if (near) {
      setAwaiting(0);
      noteReadRef.current();
    }
  }

  function refreshStill(turnId: string): void {
    if (refreshedStills.current.has(turnId)) return;
    refreshedStills.current.add(turnId);
    void loadTurns(token, card.id)
      .then((loaded) => {
        const next = replaceReviewTurn(turnsRef.current, openedThread(loaded).turns, turnId);
        turnsRef.current = next;
        setTurns(next);
      })
      .catch(() => undefined);
  }

  function jumpLatest(): void {
    stickRef.current = true;
    holdNewRef.current = false;
    setAtBottom(true);
    setAwaiting(0);
    placeThreadRef.current();
  }

  function moment(): number | null {
    const node = videoRef.current;
    if (!node) return null;
    return Math.round(node.currentTime * 1000);
  }

  function openTime(turnId: string | null, ms: number): void {
    const turn = turns.find((item) => item.id === turnId) ?? null;
    const latest = round?.cut ?? null;
    const stored = turn?.cut ?? null;
    if (stored != null && latest != null && stored < latest) {
      const frames = turn ? framesOf(turn) : [];
      if (turn && frames.length > 0) setSentAt({ id: turn.id, index: 0 });
      else setOldCut(`This was Cut ${stored}. Only the latest cut is kept.`);
      return;
    }
    setOldCut(null);
    seek(ms);
  }

  function seek(ms: number): void {
    const node = videoRef.current;
    if (!node) return;
    node.pause();
    node.currentTime = ms / 1000;
  }

  function trimOverflow(root: HTMLElement, max: number): void {
    const texts: Text[] = [];
    let count = 0;
    const walk = (node: Node): void => {
      if (node instanceof HTMLElement && node.dataset.reviewTime === "1")
        return;
      if (node.nodeType === Node.TEXT_NODE) {
        texts.push(node as Text);
        count += node.textContent?.length ?? 0;
        return;
      }
      node.childNodes.forEach(walk);
    };
    walk(root);
    let extra = count - max;
    for (let index = texts.length - 1; index >= 0 && extra > 0; index -= 1) {
      const value = texts[index].textContent ?? "";
      const cut = Math.min(value.length, extra);
      texts[index].textContent = value.slice(0, value.length - cut);
      extra -= cut;
    }
  }

  function syncFromDom(): void {
    const box = boxRef.current;
    if (!box) return;
    let read = readReviewLine(box);
    if (read.text.length > MESSAGE_LIMIT) {
      trimOverflow(box, MESSAGE_LIMIT);
      read = readReviewLine(box);
      caretAfter(box.lastChild ?? box);
    }
    setText(read.text);
    setMarks(read.marks);
  }

  function caretAfter(node: Node): void {
    const box = boxRef.current;
    const sel = window.getSelection();
    if (!box || !sel) return;
    box.focus();
    const range = document.createRange();
    range.setStartAfter(node);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function paintChip(chip: HTMLElement, at: number, end: number | null): void {
    chip.dataset.atMs = String(at);
    if (end == null) delete chip.dataset.endMs;
    else chip.dataset.endMs = String(end);
    const label = spanLabel({ atMs: at, endMs: end }) ?? clock(at);
    const [jump, remove] = chip.querySelectorAll("button");
    if (jump) {
      jump.textContent = label;
      jump.setAttribute("aria-label", `Jump to ${label}`);
    }
    remove?.setAttribute("aria-label", `Remove ${label}`);
  }

  function buildChip(at: number, end: number | null): HTMLSpanElement {
    const chip = document.createElement("span");
    chip.contentEditable = "false";
    chip.dataset.reviewTime = "1";
    chip.className =
      "mx-0.5 inline-flex h-6 items-center gap-1 rounded-md border border-border bg-background px-1.5 align-middle text-sm text-foreground";
    const jump = document.createElement("button");
    jump.type = "button";
    jump.className = "font-medium";
    jump.addEventListener("mousedown", (event) => event.preventDefault());
    jump.addEventListener("click", () => {
      const start = Number(chip.dataset.atMs);
      if (Number.isFinite(start)) seek(start);
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "text-muted-foreground";
    remove.textContent = "×";
    remove.addEventListener("mousedown", (event) => event.preventDefault());
    remove.addEventListener("click", () => {
      const box = boxRef.current;
      const point = chip.nextSibling;
      if (openRef.current === chip) {
        openRef.current = null;
        setStretching(false);
      }
      chip.remove();
      if (box) {
        const range = document.createRange();
        if (point) range.setStartBefore(point);
        else range.selectNodeContents(box);
        range.collapse(Boolean(point));
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        box.focus();
      }
      syncFromDom();
    });
    chip.append(jump, remove);
    paintChip(chip, at, end);
    return chip;
  }

  function releaseStretch(): void {
    openRef.current = null;
    setStretching(false);
  }

  function writeInstruction(nextText: string, nextMarks: ReviewMark[]): void {
    const box = boxRef.current;
    if (!box) return;
    box.replaceChildren();
    const ordered = [...nextMarks].sort((a, b) => a.atIndex - b.atIndex);
    let cursor = 0;
    for (const mark of ordered) {
      const at = Math.min(nextText.length, Math.max(cursor, mark.atIndex));
      if (at > cursor) box.append(document.createTextNode(nextText.slice(cursor, at)));
      box.append(buildChip(mark.atMs, mark.endMs));
      cursor = at;
    }
    if (cursor < nextText.length) {
      box.append(document.createTextNode(nextText.slice(cursor)));
    }
    setText(nextText);
    setMarks(nextMarks);
  }

  function placeChip(at: number, end: number | null): HTMLElement | null {
    const box = boxRef.current;
    if (!box) return null;
    if (box.querySelectorAll("[data-review-time]").length >= REVIEW_MARK_LIMIT)
      return null;
    const sel = window.getSelection();
    let range: Range | null = null;
    if (
      sel &&
      sel.rangeCount > 0 &&
      box.contains(sel.getRangeAt(0).startContainer)
    ) {
      range = sel.getRangeAt(0).cloneRange();
      const host =
        range.startContainer instanceof Element
          ? range.startContainer
          : range.startContainer.parentElement;
      const inside = host?.closest("[data-review-time]");
      if (inside && box.contains(inside)) {
        range.setStartBefore(inside);
        range.collapse(true);
      }
    }
    const chip = buildChip(at, end);
    if (range) {
      range.collapse(true);
      range.insertNode(chip);
    } else {
      box.appendChild(chip);
    }
    caretAfter(chip);
    syncFromDom();
    return chip;
  }

  function takeMoment(): void {
    const at = moment();
    if (at == null) return;
    releaseStretch();
    placeChip(at, null);
  }

  function takeStart(): void {
    const at = moment();
    if (at == null) return;
    const chip = placeChip(at, null);
    if (!chip) return;
    openRef.current = chip;
    setStretching(true);
  }

  async function takeFrame(): Promise<void> {
    const node = videoRef.current;
    if (!node || node.videoWidth <= 0 || node.videoHeight <= 0) {
      setError("The frame is not ready");
      return;
    }
    if (stills.length >= FRAME_LIMIT) {
      setError("Six frames is the limit");
      return;
    }
    const atMs = moment() ?? 0;
    node.pause();
    setTaking(true);
    setError(null);
    try {
      const shot = await captureReviewFrame(node, fileUrl);
      if (!shot) {
        setError("Could not take the frame");
        return;
      }
      const previewUrl = URL.createObjectURL(shot.file);
      const id = crypto.randomUUID();
      setStills((current) => {
        if (current.length >= FRAME_LIMIT) {
          URL.revokeObjectURL(previewUrl);
          return current;
        }
        return [
          ...current,
          {
            id,
            atMs,
            previewUrl,
            file: shot.file,
            marks: [],
          },
        ];
      });
      setOpenId(id);
    } finally {
      setTaking(false);
    }
  }

  function dropStill(id: string): void {
    setStills((current) => {
      const gone = current.find((item) => item.id === id);
      if (gone) URL.revokeObjectURL(gone.previewUrl);
      return current.filter((item) => item.id !== id);
    });
    setOpenId((current) => (current === id ? null : current));
  }

  function takeEnd(): void {
    const chip = openRef.current;
    const end = moment();
    if (!chip || !chip.isConnected || end == null) {
      releaseStretch();
      return;
    }
    const start = Number(chip.dataset.atMs);
    if (!Number.isFinite(start) || end === start) return;
    paintChip(chip, Math.min(start, end), Math.max(start, end));
    releaseStretch();
    syncFromDom();
  }

  function onBoxKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (
      event.key === "Backspace" ||
      event.key === "Delete" ||
      (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey)
    ) {
      setPasteNote((current) => (current ? false : current));
    }
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      if (event.shiftKey) {
        event.preventDefault();
        const box = boxRef.current;
        const sel = window.getSelection();
        if (!box || !sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (!box.contains(range.startContainer)) return;
        range.deleteContents();
        const line = document.createTextNode("\n");
        range.insertNode(line);
        range.setStartAfter(line);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        syncFromDom();
        return;
      }
      event.preventDefault();
      if (reviewCanSend(text, sending)) void send();
      return;
    }
    if (event.key !== "Backspace") return;
    const box = boxRef.current;
    const sel = window.getSelection();
    if (!box || !sel || !sel.isCollapsed || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const node = range.startContainer;
    const previous =
      node.nodeType === Node.TEXT_NODE && range.startOffset === 0
        ? node.previousSibling
        : node === box && range.startOffset > 0
          ? box.childNodes[range.startOffset - 1]
          : null;
    if (
      !(previous instanceof HTMLElement) ||
      previous.dataset.reviewTime !== "1"
    )
      return;
    event.preventDefault();
    if (openRef.current === previous) releaseStretch();
    previous.remove();
    syncFromDom();
  }

  function onBoxPaste(event: React.ClipboardEvent<HTMLDivElement>): void {
    event.preventDefault();
    const picture = clipboardHasPicture(event.clipboardData);
    const incoming = event.clipboardData.getData("text/plain");
    if (incoming) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const node = document.createTextNode(incoming);
        range.insertNode(node);
        range.setStartAfter(node);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        syncFromDom();
      }
    }
    if (picture) setPasteNote(true);
  }

  async function deliver(pending: PendingSend): Promise<void> {
    setSending(true);
    setError(null);
    let uploaded = pending.uploaded;
    let uploadsReady = uploaded != null;
    try {
      if (!uploaded) {
        const next: UploadedFrame[] = [];
        for (const draft of pending.stills) {
          next.push({
            stillPath: await uploadStill(token, card.id, draft.file),
            stillMs: draft.atMs,
            ...(draft.marks.length > 0
              ? { stillMarks: { marks: draft.marks } }
              : {}),
          });
        }
        uploaded = next;
        uploadsReady = true;
      }
      const turn = await sendTurn(token, card.id, {
        text: pending.text,
        ...(pending.marks.length > 0 ? { marks: pending.marks } : {}),
        scrapId: pending.scrapId || null,
        ...(uploaded.length === 1
          ? {
              stillPath: uploaded[0].stillPath,
              stillMs: uploaded[0].stillMs,
              ...(uploaded[0].stillMarks
                ? { stillMarks: uploaded[0].stillMarks }
                : {}),
            }
          : uploaded.length > 1
            ? { stills: uploaded }
            : {}),
      });
      const next = mergeReviewTurns(turnsRef.current, [turn]);
      turnsRef.current = next;
      setTurns(next);
      setUnsent((current) => current.filter((item) => item.id !== pending.id));
      for (const item of pending.stills) URL.revokeObjectURL(item.previewUrl);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not send";
      const kept = uploadsReady ? uploaded : null;
      setUnsent((current) =>
        current.map((item) =>
          item.id === pending.id
            ? { ...item, uploaded: kept, error: message }
            : item
        )
      );
    } finally {
      setSending(false);
    }
  }

  function loadPendingCut(): void {
    if (!pendingCutId || takenCut.current === pendingCutId) return;
    takenCut.current = pendingCutId;
    setCutBanner("new");
    takeCutRef.current?.();
  }

  async function send(): Promise<void> {
    if (returned) return;
    const packed = packReviewLine(text, marks);
    if (!packed.text || sending) return;
    setPasteNote(false);
    const pending: PendingSend = {
      id: crypto.randomUUID(),
      text: packed.text,
      marks: packed.marks,
      scrapId,
      stills,
      uploaded: null,
      error: null,
      seenIds: turnsRef.current.map((turn) => turn.id),
    };
    boxRef.current?.replaceChildren();
    releaseStretch();
    textRef.current = "";
    marksRef.current = [];
    scrapRef.current = "";
    boxStillsRef.current = [];
    reviewDrafts.delete(card.id);
    setText("");
    setMarks([]);
    setScrapId("");
    setOpenId(null);
    setStills([]);
    stickRef.current = true;
    holdNewRef.current = false;
    setAtBottom(true);
    setAwaiting(0);
    setUnsent((current) => [...current, pending]);
    boxRef.current?.focus();
    await deliver(pending);
  }

  function discard(pending: PendingSend): void {
    setUnsent((current) => current.filter((item) => item.id !== pending.id));
    for (const draft of stills) {
      if (!pending.stills.some((kept) => kept.id === draft.id)) {
        URL.revokeObjectURL(draft.previewUrl);
      }
    }
    setStills(pending.stills);
    setScrapId(pending.scrapId);
    setOpenId(null);
    writeInstruction(pending.text, pending.marks);
  }

  const sentTurn = sentAt
    ? (turns.find((turn) => turn.id === sentAt.id) ?? null)
    : null;
  const sentFrame = sentTurn ? framesOf(sentTurn)[sentAt?.index ?? -1] : null;
  const openStill =
    stills.find((item) => item.id === openId) ??
    unsent.flatMap((item) => item.stills).find((item) => item.id === openId) ??
    null;
  const resources = scraps.filter(
    (item) => item.fileKind === "photo" || item.fileKind === "video"
  );
  const chosenIndex = resources.findIndex((item) => item.id === scrapId);
  const chosen = chosenIndex >= 0 ? resources[chosenIndex] : null;
  const canAdd = resources.length > 0;
  const latestCut = round?.cut ?? null;
  const readAt = viewer === "doctor" ? reads.doctor : reads.editor;
  const olderUnread =
    steps.length > 0 &&
    latestCut != null &&
    turns.some((turn) => {
      if (turn.cut == null || turn.cut >= latestCut) return false;
      if ((turn.writer ?? "doctor") === viewer) return false;
      return readAt == null || new Date(turn.createdAt).getTime() > new Date(readAt).getTime();
    });
  const showOlder = openOlder || olderUnread;
  const visibleTurns =
    steps.length === 0 || latestCut == null || showOlder
      ? turns
      : turns.filter((turn) => turn.cut == null || turn.cut >= latestCut);
  const hiddenCount = turns.length - visibleTurns.length;
  const groups = groupReviewTurns(visibleTurns);
  const newestOwn = [...turns]
    .reverse()
    .find((turn) => (turn.writer ?? "doctor") === viewer);
  const peerRead = viewer === "doctor" ? reads.editor : reads.doctor;
  const seen =
    newestOwn != null &&
    peerRead != null &&
    new Date(peerRead).getTime() >= new Date(newestOwn.createdAt).getTime();
  let shownDay = "";
  const todayLabel = reviewDayLabel(new Date().toISOString(), new Date());
  const otherName =
    viewer === "editor" ? "Doctor" : card.editorName?.trim() || "Editor";

  const openChanges = changes.filter((item) => item.cut == null && !item.doneBy).length;
  const currentChanges = changes.filter((item) => item.cut == null);
  const unreadReady =
    readyAsk ||
    (holdReady && Boolean(firstUnreadTurnId(turns, "doctor", reads.doctor)));
  const askingReady = viewer === "doctor" && (readyAsk || holdReady);
  const heading = reviewHeading(viewer, card.editorName, round);
  const draftCount = changes.filter((item) => item.cut == null && item.round == null).length;
  const canSendRound = viewer === "doctor" && round?.holder === "doctor";
  const cuttingNote =
    round?.holder === "editor"
      ? `${card.editorName?.trim() || "The editor"} is still on ${
          round.sent === 0 && round.cut == null ? "the first cut" : `Round ${Math.max(round.sent, 1)}`
        }.`
      : null;

  async function sendChanges(extra = false): Promise<void> {
    setSendingRound(true);
    setError(null);
    try {
      const next = await sendRound(token, card.id, extra);
      setRound(next.round ?? null);
      setExtraAsk(false);
      setChanges(await loadChanges(token, card.id));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not send the changes";
      if (message.toLowerCase().includes("past the rounds")) setExtraAsk(true);
      else setError(message);
    } finally {
      setSendingRound(false);
    }
  }

  function placeChange(saved: SocialCardChange): void {
    setChanges((current) => {
      const next = current.filter((item) => item.id !== saved.id);
      const foldedAt = next.findIndex((item) => item.cut != null);
      if (foldedAt < 0) return [...next, saved];
      return [...next.slice(0, foldedAt), saved, ...next.slice(foldedAt)];
    });
  }

  async function commitChange(text: string, turnId?: string): Promise<void> {
    const line = oneChangeLine(text);
    if (!line || !canEditChanges) return;
    changeFlight.current += 1;
    setChangeNote(null);
    try {
      const saved = await addChange(token, card.id, turnId ? { text: line, turnId } : { text: line });
      placeChange(saved);
      setChangeDraft("");
    } catch (err: unknown) {
      setChangeNote(err instanceof Error ? err.message : "That change was not saved");
    } finally {
      changeFlight.current -= 1;
    }
  }

  async function tickChange(item: SocialCardChange): Promise<void> {
    if (!canEditChanges || item.cut != null) return;
    changeFlight.current += 1;
    setChangeNote(null);
    try {
      const saved = await patchChange(token, card.id, item.id, { done: !item.doneBy });
      setChanges((current) => current.map((row) => (row.id === saved.id ? saved : row)));
    } catch (err: unknown) {
      setChangeNote(err instanceof Error ? err.message : "That change was not saved");
    } finally {
      changeFlight.current -= 1;
    }
  }

  async function rewordChange(item: SocialCardChange, text: string): Promise<void> {
    const line = oneChangeLine(text);
    if (!line || item.by !== viewer || item.cut != null) return;
    changeFlight.current += 1;
    setChangeNote(null);
    try {
      const saved = await patchChange(token, card.id, item.id, { text: line });
      setChanges((current) => current.map((row) => (row.id === saved.id ? saved : row)));
    } catch (err: unknown) {
      setChangeNote(err instanceof Error ? err.message : "That change was not saved");
    } finally {
      changeFlight.current -= 1;
    }
  }

  async function deleteChange(item: SocialCardChange): Promise<void> {
    if (item.by !== viewer || item.cut != null) return;
    changeFlight.current += 1;
    setChangeNote(null);
    try {
      await removeChange(token, card.id, item.id);
      setChanges((current) => current.filter((row) => row.id !== item.id));
    } catch (err: unknown) {
      setChangeNote(err instanceof Error ? err.message : "That change was not saved");
    } finally {
      changeFlight.current -= 1;
    }
  }

  function requestReady(): void {
    const unread = Boolean(firstUnreadTurnId(turns, "doctor", reads.doctor));
    if (openChanges > 0 || unread) {
      setHoldReady(true);
      return;
    }
    onMarkReady?.();
  }

  function confirmReady(): void {
    setHoldReady(false);
    onConfirmReady?.();
  }

  function cancelReady(): void {
    if (extraAsk) {
      setExtraAsk(false);
      return;
    }
    setHoldReady(false);
    onCancelReady?.();
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {onShowDraft ? (
        <div
          className="flex items-center gap-1 border-b border-border px-4 py-2"
          role="group"
          aria-label="Card screen"
        >
          <button
            type="button"
            onClick={onShowDraft}
            className="h-8 rounded-md px-2 text-sm text-muted-foreground"
          >
            Draft
          </button>
          <button
            type="button"
            aria-pressed="true"
            className="h-8 rounded-md bg-primary px-2 text-sm text-primary-foreground"
          >
            Review
          </button>
          {onPickCut ? (
            <button
              type="button"
              disabled={cutting}
              onClick={onPickCut}
              className="ml-auto h-8 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
            >
              {cutting ? "Uploading…" : "Next cut"}
            </button>
          ) : viewer === "doctor" && !askingReady ? (
            <button
              type="button"
              disabled={busy}
              onClick={requestReady}
              className="ml-auto h-8 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
            >
              Mark ready
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex items-center gap-3 border-b border-border px-4 py-2">
          <h1 className="text-sm font-medium text-foreground">{card.title}</h1>
          {viewer === "doctor" && !askingReady ? (
            <button
              type="button"
              disabled={busy}
              onClick={requestReady}
              className="ml-auto h-8 shrink-0 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
            >
              Mark ready
            </button>
          ) : null}
        </div>
      )}
      {askingReady || extraAsk ? (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-b border-border px-4 py-2">
          <p className="mr-auto text-sm text-foreground">
            {extraAsk
              ? `This is past the ${round?.included ?? ""} rounds ${card.editorName?.trim() || "the editor"} includes. Send anyway?`
              : readyQuestion(unreadReady, openChanges, cuttingNote)}
          </p>
          <button
            type="button"
            disabled={busy || sendingRound}
            onClick={() => (extraAsk ? void sendChanges(true) : confirmReady())}
            className="h-8 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
          >
            {extraAsk ? "Send anyway" : "Mark ready"}
          </button>
          <button
            type="button"
            onClick={cancelReady}
            className="h-8 rounded-md border border-border px-3 text-sm"
          >
            Cancel
          </button>
        </div>
      ) : null}
      {locked ? (
        <p role="status" className="px-4 py-6 text-sm text-muted-foreground">
          Locked
        </p>
      ) : (
      <>
      {notice ? <p className="shrink-0 px-4 py-2 text-sm text-destructive">{notice}</p> : null}
      <div
        ref={rowRef}
        className={cn(
          "flex min-h-0 min-w-0 flex-1 overflow-hidden",
          laid?.stacked ? "flex-col" : "flex-row"
        )}
      >
        <div
          className={cn(
            "flex min-h-0 flex-col gap-3 border-border p-4",
            laid?.stacked
              ? "w-full shrink-0 items-center border-b"
              : "shrink-0 items-start border-r",
            !laid && "flex-1"
          )}
          style={laid?.column != null ? { width: laid.column } : undefined}
        >
          <div
            className="relative overflow-hidden rounded-md bg-black"
            style={
              laid
                ? { width: laid.width, height: laid.height }
                : { width: "100%", aspectRatio: ratio }
            }
          >
            {fileUrl && video ? (
              <video
                key={fileUrl}
                ref={videoRef}
                src={fileUrl}
                crossOrigin="anonymous"
                controls
                playsInline
                onLoadedMetadata={(event) => {
                  rememberRatio(
                    fileUrl,
                    event.currentTarget.videoWidth,
                    event.currentTarget.videoHeight
                  );
                }}
                onError={() => onUnplayable?.()}
                className="h-full w-full object-contain"
              />
            ) : fileUrl ? (
              <img
                key={fileUrl}
                src={fileUrl}
                alt=""
                onLoad={(event) => {
                  rememberRatio(
                    fileUrl,
                    event.currentTarget.naturalWidth,
                    event.currentTarget.naturalHeight
                  );
                }}
                className="h-full w-full object-contain"
              />
            ) : (
              <p className="flex h-full items-center justify-center px-4 text-center text-sm text-white/80">
                {fileNotice ?? "No file on this card yet."}
              </p>
            )}
            {cutBanner === "new" ? (
              <p className="pointer-events-none absolute left-2 top-2 rounded-md bg-background px-2 py-1 text-xs font-medium text-foreground">
                New cut
              </p>
            ) : null}
            {cutBanner === "load" ? (
              <button
                type="button"
                onClick={loadPendingCut}
                className="absolute left-2 top-2 rounded-md bg-background px-2 py-1 text-xs font-medium text-foreground"
              >
                New cut · Load
              </button>
            ) : null}
          </div>
          {video && fileUrl ? (
            <div
              className="flex h-8 flex-nowrap items-center gap-2 overflow-x-auto"
              style={laid ? { width: laid.width } : undefined}
            >
              <button
                type="button"
                className="h-8 rounded-md border border-border px-2 text-sm"
                onMouseDown={(event) => event.preventDefault()}
                onClick={takeMoment}
              >
                This moment
              </button>
              <button
                type="button"
                className="h-8 rounded-md border border-border px-2 text-sm"
                onMouseDown={(event) => event.preventDefault()}
                onClick={stretching ? takeEnd : takeStart}
              >
                {stretching ? "To here" : "From here"}
              </button>
              <button
                type="button"
                disabled={taking}
                className="h-8 rounded-md border border-border px-2 text-sm disabled:opacity-50"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void takeFrame()}
              >
                This frame
              </button>
            </div>
          ) : null}
        </div>
        <div
          className={cn(
            "flex min-h-0 w-full min-w-0 flex-col gap-3 overflow-hidden p-4",
            laid?.thread == null ? "flex-1" : "shrink-0"
          )}
          style={laid?.thread != null ? { width: laid.thread } : undefined}
        >
          <div className="flex min-h-5 shrink-0 items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{heading.title}</p>
              {heading.used ? <p className="text-xs text-muted-foreground">{heading.used}</p> : null}
              {round ? <p className="text-xs text-muted-foreground">{sinceLabel(round.since)}</p> : null}
              {oldCut ? <p className="text-xs text-muted-foreground">{oldCut}</p> : null}
            </div>
            {changes.length === 0 && canEditChanges ? (
              <button
                type="button"
                onClick={() => setChangesOpen((open) => !open)}
                className="h-8 shrink-0 rounded-md border border-border px-2 text-sm"
              >
                Add a change
              </button>
            ) : null}
            {offline ? (
              <p role="status" className="text-xs text-muted-foreground">
                You&apos;re offline. New lines will load when you&apos;re back.
              </p>
            ) : reconnect ? (
              <p role="status" className="text-xs text-muted-foreground">
                Reconnecting…
              </p>
            ) : null}
          </div>
          {returned ? (
            <div role="status" className="flex shrink-0 items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm">
              <p>This card is back with the doctor.</p>
              {onLeave ? (
                <button type="button" onClick={onLeave} className="h-8 shrink-0 rounded-md border border-border px-2">
                  Cards
                </button>
              ) : null}
            </div>
          ) : null}
          {changes.length === 0 && canEditChanges && changesOpen ? (
            <input
              aria-label="Change"
              value={changeDraft}
              maxLength={200}
              onChange={(event) => setChangeDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                void commitChange(changeDraft);
              }}
              className="h-8 shrink-0 rounded-md border border-border px-2 text-sm"
            />
          ) : null}
          {changes.length > 0 ? (
            <div className="shrink-0">
              <button
                type="button"
                aria-expanded={changesOpen}
                onClick={() => setChangesOpen((open) => !open)}
                className="flex h-8 w-full items-center rounded-md border border-border px-2 text-left text-sm"
              >
                {currentChanges.length > 0
                  ? `Changes · ${currentChanges.filter((item) => item.doneBy).length} of ${currentChanges.length} done`
                  : "Changes"}
              </button>
              {changesOpen ? (
                <div className="max-h-40 space-y-2 overflow-y-auto py-2">
                  {canSendRound ? (
                    <button
                      type="button"
                      disabled={draftCount === 0 || sendingRound}
                      onClick={() => void sendChanges(false)}
                      className="h-8 rounded-md border border-border px-2 text-sm disabled:opacity-50"
                    >
                      {`Send changes · ${draftCount}`}
                    </button>
                  ) : null}
                  {steps
                    .filter((step) => dividerText(step, changes.filter((item) => item.round === step.number).length, viewer))
                    .map((step) => (
                      <p key={`${step.step}-${step.number}-${step.when}`} className="text-xs text-muted-foreground">
                        {dividerText(
                          step,
                          changes.filter((item) => item.round === step.number).length,
                          viewer
                        )}
                      </p>
                    ))}
                  <ChangeRows
                    rows={currentChanges}
                    viewer={viewer}
                    editable={canEditChanges}
                    rewordId={rewordId}
                    onReword={setRewordId}
                    onCommit={(item, value) => void rewordChange(item, value)}
                    onTick={(item) => void tickChange(item)}
                    onRemove={(item) => void deleteChange(item)}
                    onSeek={(item) => item.atMs != null && openTime(item.turnId, item.atMs)}
                    onFrame={(id, index) => setSentAt({ id, index })}
                    round={round}
                  />
                  {changes
                    .reduce<number[]>((cuts, item) => {
                      if (item.cut != null && !cuts.includes(item.cut)) cuts.push(item.cut);
                      return cuts;
                    }, [])
                    .sort((left, right) => left - right)
                    .map((cut) => (
                      <div key={cut}>
                        <p className="text-xs text-muted-foreground">Cut {cut}</p>
                        <ChangeRows
                          rows={changes.filter((item) => item.cut === cut)}
                          viewer={viewer}
                          editable={false}
                          rewordId={null}
                          onReword={() => undefined}
                          onCommit={() => undefined}
                          onTick={() => undefined}
                          onRemove={() => undefined}
                          onSeek={(item) => item.atMs != null && openTime(item.turnId, item.atMs)}
                          onFrame={(id, index) => setSentAt({ id, index })}
                          round={null}
                        />
                      </div>
                    ))}
                  {canEditChanges ? (
                    <input
                      aria-label="Change"
                      value={changeDraft}
                      maxLength={200}
                      onChange={(event) => setChangeDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter") return;
                        event.preventDefault();
                        void commitChange(changeDraft);
                      }}
                      className="h-8 w-full rounded-md border border-border px-2 text-sm"
                    />
                  ) : null}
                  {changeNote ? (
                    <p role="status" className="text-xs text-destructive">
                      {changeNote}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : changeNote ? (
            <p role="status" className="text-xs text-destructive">
              {changeNote}
            </p>
          ) : null}
          <div className="relative flex min-h-0 flex-1 flex-col">
            <p className="sr-only" aria-live="polite">
              {heard}
            </p>
            <div
              ref={listRef}
              onScroll={onListScroll}
              className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
              aria-label="Review messages"
            >
              <div className="mt-auto flex flex-col gap-3">
              {turns.length === 0 && unsent.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No instructions yet
                </p>
              ) : null}
              {hiddenCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setOpenOlder(true)}
                  className="text-xs text-muted-foreground"
                >
                  {`Earlier cuts · ${hiddenCount} messages`}
                </button>
              ) : null}
              {steps.length > 0
                ? steps.map((step) => {
                    const text = dividerText(
                      step,
                      changes.filter((item) => item.round === step.number).length,
                      viewer
                    );
                    return text ? (
                      <p key={`${step.step}-${step.number}-${step.when}`} className="text-xs text-muted-foreground">
                        {text}
                      </p>
                    ) : null;
                  })
                : null}
              {groups.map((group) => {
                const day = reviewDayLabel(group.turns[0].createdAt, new Date());
                const showDay = day !== shownDay;
                if (showDay) shownDay = day;
                const mine = group.writer === viewer;
                const lastId = group.turns[group.turns.length - 1]?.id;
                return (
                  <div key={group.turns[0].id} className="space-y-0.5">
                    {showDay ? (
                      <p className="text-center text-xs text-muted-foreground">{day}</p>
                    ) : null}
                    {mine ? null : (
                      <p className="text-xs text-muted-foreground">{otherName}</p>
                    )}
                    {group.turns.map((turn) => {
                      const resource = turn.scrapId
                        ? resources.find((item) => item.id === turn.scrapId)
                        : null;
                      const placed =
                        turn.marks && turn.marks.length > 0
                          ? turn.marks
                          : turn.atMs == null
                            ? []
                            : [
                                {
                                  atMs: turn.atMs,
                                  endMs: turn.endMs,
                                  atIndex: turn.atIndex ?? 0,
                                },
                              ];
                      const pieces = instructionPieces(turn.id, turn.text, placed, (ms) =>
                        openTime(turn.id, ms)
                      );
                      const frames = framesOf(turn);
                      const side = turn.writer === "editor" ? "editor" : "doctor";
                      return (
                        <div key={turn.id} className="space-y-1">
                          {turn.id === newFrom ? (
                            <p
                              ref={newMarkRef}
                              className="text-center text-xs text-muted-foreground"
                            >
                              New
                            </p>
                          ) : null}
                        <div
                          className={side === viewer ? "flex justify-end" : "flex justify-start"}
                        >
                          <div
                            data-review-side={side}
                            className={
                              mine
                                ? "max-w-[85%] rounded-2xl rounded-br-md bg-primary/10 px-3 py-2 text-sm text-foreground"
                                : "max-w-[85%] rounded-2xl rounded-bl-md bg-muted px-3 py-2 text-sm text-foreground"
                            }
                          >
                            {frames.length > 0 ? (
                              <div className="mb-2 flex flex-wrap gap-2">
                                {frames.map((frame, index) => (
                                  <ReviewStillThumb
                                    key={`${turn.id}-${index}`}
                                    src={frame.url}
                                    label={clock(frame.ms)}
                                    marks={frame.marks}
                                    onOpen={() => setSentAt({ id: turn.id, index })}
                                    onSeek={() => openTime(turn.id, frame.ms)}
                                    onBroken={() => refreshStill(turn.id)}
                                  />
                                ))}
                              </div>
                            ) : null}
                            <p className="whitespace-pre-wrap">
                              {pieces.length > 0 ? pieces : turn.text}
                            </p>
                            {canEditChanges && oneChangeLine(turn.text) ? (
                              <button
                                type="button"
                                className="mt-1 text-xs text-muted-foreground"
                                onClick={() => void commitChange(turn.text, turn.id)}
                              >
                                Add to changes
                              </button>
                            ) : null}
                            {resource ? (
                              <span className="mt-1 block text-xs text-muted-foreground">
                                From Resources
                              </span>
                            ) : null}
                            {turn.id === lastId ? (
                              <time
                                dateTime={turn.createdAt}
                                className="mt-1 block text-xs text-muted-foreground"
                              >
                                {formatTime(turn.createdAt)}
                              </time>
                            ) : null}
                            {turn.id === newestOwn?.id ? (
                              <span className="mt-1 block text-xs text-muted-foreground">
                                {seen && peerRead ? `Seen ${formatTime(peerRead)}` : "Sent"}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
              {unsent.some((item) => !reviewSendEchoed(item, turns, viewer)) &&
              shownDay !== todayLabel ? (
                <p className="text-center text-xs text-muted-foreground">{todayLabel}</p>
              ) : null}
              {unsent.map((item) => {
                if (reviewSendEchoed(item, turns, viewer)) return null;
                const pieces = instructionPieces(
                  item.id,
                  item.text,
                  item.marks,
                  seek
                );
                return (
                  <div key={item.id} className="flex justify-end">
                    <div
                      data-review-side={viewer}
                      className="max-w-[85%] rounded-2xl rounded-br-md border border-destructive bg-muted px-3 py-2 text-sm text-foreground"
                    >
                      {item.stills.length > 0 ? (
                        <div className="mb-2 flex flex-wrap gap-2">
                          {item.stills.map((frame) => (
                            <ReviewStillThumb
                              key={frame.id}
                              src={frame.previewUrl}
                              label={clock(frame.atMs)}
                              marks={frame.marks}
                              onOpen={() => setOpenId(frame.id)}
                              onSeek={() => seek(frame.atMs)}
                            />
                          ))}
                        </div>
                      ) : null}
                      <p className="whitespace-pre-wrap">
                        {pieces.length > 0 ? pieces : item.text}
                      </p>
                      {item.scrapId ? (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          From Resources
                        </span>
                      ) : null}
                      {item.error ? (
                        <p className="mt-1 text-xs text-destructive">{item.error}</p>
                      ) : (
                        <p className="mt-1 text-xs text-muted-foreground">Sending</p>
                      )}
                      {item.error ? (
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => void deliver(item)}
                            className="h-8 rounded-md border border-border px-2 text-sm disabled:opacity-50"
                          >
                            Retry
                          </button>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => discard(item)}
                            className="h-8 rounded-md border border-border px-2 text-sm disabled:opacity-50"
                          >
                            Discard
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
            {atBottom ? null : (
              <button
                type="button"
                onClick={jumpLatest}
                className="absolute bottom-2 left-1/2 h-8 -translate-x-1/2 rounded-md border border-border bg-background px-3 text-sm"
              >
                {reviewLatestLabel(awaiting)}
              </button>
            )}
          </div>
          {onOpenScrap && scraps.length > 0 ? (
            <ul className="max-h-24 shrink-0 space-y-2 overflow-y-auto">
              {scraps.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="text-sm underline"
                    onClick={() => onOpenScrap(item.id)}
                  >
                    {`Open ${scrapLabel(item.fileKind)} ${index + 1}`}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div
            role="group"
            aria-label="Message"
            className="flex shrink-0 items-end gap-1 rounded-3xl border border-border bg-background px-1.5 py-1.5 focus-within:ring-1 focus-within:ring-primary"
          >
            {canAdd ? (
              <div ref={addRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Add to the instruction"
                  aria-haspopup="menu"
                  aria-expanded={addOpen}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setAddOpen((open) => !open)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-foreground hover:bg-muted"
                >
                  <Plus className="h-5 w-5" aria-hidden />
                </button>
                {addOpen ? (
                  <div
                    role="menu"
                    aria-label="Add to the instruction"
                    className="absolute bottom-11 left-0 z-10 max-h-48 w-48 overflow-y-auto rounded-lg border border-border bg-background p-1 shadow-lg"
                  >
                    <p className="px-2 py-1 text-xs text-muted-foreground">From Resources</p>
                    {resources.map((item, index) => {
                      const name = resourceName(item.fileKind, index);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            setAddOpen(false);
                            setScrapId((current) => (current === item.id ? "" : item.id));
                          }}
                          className="block w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="min-w-0 flex-1">
              {stills.length > 0 || chosen ? (
                <div className="flex flex-wrap items-center gap-2 px-2 pt-1">
                  {stills.map((item) => (
                    <ReviewStillThumb
                      key={item.id}
                      src={item.previewUrl}
                      label={clock(item.atMs)}
                      marks={item.marks}
                      onOpen={() => setOpenId(item.id)}
                      onSeek={() => seek(item.atMs)}
                      onRemove={() => dropStill(item.id)}
                    />
                  ))}
                  {chosen ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-1 text-xs text-foreground">
                      {resourceName(chosen.fileKind, chosenIndex)}
                      <button
                        type="button"
                        aria-label={`Remove ${resourceName(chosen.fileKind, chosenIndex)}`}
                        onClick={() => setScrapId("")}
                        className="text-muted-foreground"
                      >
                        <X className="h-3 w-3" aria-hidden />
                      </button>
                    </span>
                  ) : null}
                </div>
              ) : null}
              {pasteNote ? (
                <p className="px-2 pt-1 text-xs text-muted-foreground">
                  A frame comes from the video.
                </p>
              ) : null}
              <div className="relative">
                {text.length === 0 && marks.length === 0 ? (
                  <span className="pointer-events-none absolute left-2 top-1.5 text-sm text-muted-foreground">
                    Shorten this, or add a clip
                  </span>
                ) : null}
                <div
                  ref={boxRef}
                  role="textbox"
                  aria-multiline="true"
                  aria-label="Instruction"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={syncFromDom}
                  onKeyDown={onBoxKeyDown}
                  onPaste={onBoxPaste}
                  className="max-h-[7.5rem] min-h-6 overflow-y-auto whitespace-pre-wrap px-2 py-1.5 text-sm outline-none"
                />
              </div>
              {text.length >= COUNTER_FROM ? (
                <p className="px-2 pb-0.5 text-right text-xs text-muted-foreground">
                  {MESSAGE_LIMIT - text.length}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Send"
              disabled={!reviewCanSend(text, sending) || returned}
              onClick={() => void send()}
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full disabled:opacity-50",
                reviewCanSend(text, sending) && !returned
                  ? "bg-primary text-primary-foreground"
                  : "border border-border text-muted-foreground"
              )}
            >
              <Send className="h-4 w-4" aria-hidden />
            </button>
          </div>
          {error ? <p className="shrink-0 text-sm text-destructive">{error}</p> : null}
        </div>
      </div>
      </>
      )}
      {openStill ? (
        <ReviewFrameDialog
          src={openStill.previewUrl}
          marks={openStill.marks}
          editable
          viewer={viewer}
          lineWriter={viewer}
          onChange={(next) => {
            setStills((current) =>
              current.map((item) =>
                item.id === openStill.id ? { ...item, marks: next } : item
              )
            );
            setUnsent((current) =>
              current.map((item) => ({
                ...item,
                stills: item.stills.map((frame) =>
                  frame.id === openStill.id ? { ...frame, marks: next } : frame
                ),
              }))
            );
          }}
          onClose={() => setOpenId(null)}
        />
      ) : null}
      {sentFrame && sentAt ? (
        <ReviewFrameDialog
          src={sentFrame.url}
          marks={sentFrame.marks}
          editable={!returned && !locked}
          viewer={viewer}
          lineWriter={sentTurn?.writer === "editor" ? "editor" : "doctor"}
          onChange={
            !returned && !locked
              ? (next) => rememberFrame(sentAt.id, sentAt.index, next)
              : undefined
          }
          onClose={closeSentFrame}
        />
      ) : null}
    </div>
  );
}
