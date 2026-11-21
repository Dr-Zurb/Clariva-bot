import { formatDate } from "@/lib/format-date";

/**
 * Merge a fresh review list into the lines already on screen.
 * A slow reply must not wipe a line the sheet already has.
 */

const GROUP_GAP_MS = 5 * 60 * 1000;

type ThreadTurn = {
  id: string;
  createdAt: string;
  text: string;
  writer?: "doctor" | "editor";
};

function compareTurns(left: ThreadTurn, right: ThreadTurn): number {
  const byTime = left.createdAt.localeCompare(right.createdAt);
  if (byTime !== 0) return byTime;
  return left.id.localeCompare(right.id);
}

export function mergeReviewTurns<T extends ThreadTurn>(
  current: readonly T[],
  incoming: readonly T[]
): T[] {
  const known = new Set(current.map((turn) => turn.id));
  const added = incoming.filter((turn) => !known.has(turn.id));
  const merged = [...current, ...added];
  merged.sort(compareTurns);
  return merged;
}

type MarkedThreadTurn = ThreadTurn & {
  stillMarks?: { marks: readonly unknown[] } | null;
  stills?: readonly { marks?: { marks: readonly unknown[] } | null }[];
};

function marksStamp(turn: MarkedThreadTurn): string {
  return JSON.stringify({
    lead: turn.stillMarks ?? null,
    frames: (turn.stills ?? []).map((frame) => frame.marks ?? null),
  });
}

/**
 * Copy drawings onto the lines already on screen.
 * The picture address stays, so a fresh signature does not reload the photo.
 */
export function applyReviewFrameMarks<T extends MarkedThreadTurn>(
  current: readonly T[],
  incoming: readonly T[]
): T[] {
  const byId = new Map(incoming.map((turn) => [turn.id, turn]));
  let changed = false;
  const next = current.map((turn) => {
    const fresh = byId.get(turn.id);
    if (!fresh || marksStamp(turn) === marksStamp(fresh)) return turn;
    changed = true;
    const stills = turn.stills?.map((frame, index) => ({
      ...frame,
      marks: fresh.stills?.[index]?.marks ?? frame.marks ?? null,
    }));
    return {
      ...turn,
      stillMarks: fresh.stillMarks ?? null,
      stills,
    };
  });
  return changed ? next : (current as T[]);
}

/** Swap one line for the server copy, so a stale picture can be signed again. */
export function replaceReviewTurn<T extends ThreadTurn>(
  current: readonly T[],
  incoming: readonly T[],
  id: string
): T[] {
  const fresh = incoming.find((turn) => turn.id === id);
  if (!fresh) return [...current];
  const has = current.some((turn) => turn.id === id);
  const next = has
    ? current.map((turn) => (turn.id === id ? fresh : turn))
    : [...current, fresh];
  const merged = [...next];
  merged.sort(compareTurns);
  return merged;
}

function localDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export type ReviewGroup<T extends ThreadTurn> = {
  writer: "doctor" | "editor";
  turns: T[];
};

/** Lines one person sent within 5 minutes, on the same local day. */
export function groupReviewTurns<T extends ThreadTurn>(
  turns: readonly T[]
): ReviewGroup<T>[] {
  const groups: ReviewGroup<T>[] = [];
  for (const turn of turns) {
    const writer = turn.writer ?? "doctor";
    const last = groups[groups.length - 1];
    const previous = last?.turns[last.turns.length - 1];
    const gap =
      previous == null
        ? Number.POSITIVE_INFINITY
        : new Date(turn.createdAt).getTime() - new Date(previous.createdAt).getTime();
    const sameDay = previous != null && localDay(turn.createdAt) === localDay(previous.createdAt);
    if (last && last.writer === writer && sameDay && gap < GROUP_GAP_MS) {
      last.turns.push(turn);
    } else {
      groups.push({ writer, turns: [turn] });
    }
  }
  return groups;
}

/** Today, Yesterday, or a weekday and date. The year shows only in another year. */
export function reviewDayLabel(iso: string, now: Date): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const start = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const day = start(date);
  const today = start(now);
  if (day === today) return "Today";
  if (day === today - 86_400_000) return "Yesterday";
  const label = formatDate(date, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
  return label.replace(/,/g, "");
}

/** Lines from the other person that were not on screen yet. */
export function peerArrivalCount(
  previous: readonly ThreadTurn[],
  next: readonly ThreadTurn[],
  viewer: "doctor" | "editor"
): number {
  const known = new Set(previous.map((turn) => turn.id));
  return next.filter(
    (turn) => !known.has(turn.id) && (turn.writer ?? "doctor") !== viewer
  ).length;
}

function fromOtherSide(
  writer: string | null | undefined,
  viewer: "doctor" | "editor"
): boolean {
  const side = writer === "editor" ? "editor" : "doctor";
  return side !== viewer;
}

function afterRead(createdAt: string, readAt: string | null): boolean {
  if (!readAt) return true;
  const cutoff = new Date(readAt).getTime();
  if (Number.isNaN(cutoff)) return true;
  return new Date(createdAt).getTime() > cutoff;
}

/** The first line from the other side after this side’s read time. No time counts from the start. */
export function firstUnreadTurnId(
  turns: readonly { id: string; createdAt: string; writer?: string | null }[],
  viewer: "doctor" | "editor",
  readAt: string | null
): string | null {
  const hit = turns.find(
    (turn) => fromOtherSide(turn.writer, viewer) && afterRead(turn.createdAt, readAt)
  );
  return hit?.id ?? null;
}

export function reviewLatestLabel(count: number): string {
  if (count === 1) return "1 new message";
  if (count > 1) return `${count} new messages`;
  return "Latest";
}

/**
 * The sender's pending bubble matches a line that arrived while the
 * save was still in flight. Older lines with the same words stay put.
 */
export function reviewSendEchoed(
  pending: { text: string; error: string | null; seenIds: readonly string[] },
  turns: readonly ThreadTurn[],
  viewer: "doctor" | "editor"
): boolean {
  if (pending.error) return false;
  const seen = new Set(pending.seenIds);
  return turns.some(
    (turn) =>
      !seen.has(turn.id) &&
      turn.text === pending.text &&
      (turn.writer ?? "doctor") === viewer
  );
}
