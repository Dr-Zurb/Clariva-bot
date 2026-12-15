/**
 * Joint and spine lines in a typed examination.
 *
 *   "Rt knee: swelling, warm, no effusion, ROM painful 0-90. Lt knee: crepitus"
 *
 * A joint is named once and everything after it is about that joint, so these
 * lines are read as one block, before the rest of the reader sees them. One block
 * makes one row on the card for each joint and side.
 *
 * The same rules hold as elsewhere: nothing is ticked unless the words plainly say
 * it is there, and what does not fit a button stays on that joint's row as typed.
 * With nothing to tick, the whole line stays as typed.
 */

import { WordBook, type Meaning } from "@/lib/cockpit/exam-text-book";
import {
  ANY_JOINT_WORDS,
  JOINT_CHANGE_WORDS,
  JOINT_FINE_WORDS,
  JOINT_KEPT_WORDS,
  JOINT_PLACES,
  JOINT_SIDE_WORDS,
  JOINT_TICKS,
  JOINT_TOPIC_WORDS,
  MOVEMENT_AMOUNTS,
  MOVEMENT_DIRECTIONS,
  MOVEMENT_WORDS,
  NOT_ABOUT_A_JOINT,
  TENDER_WHERE,
  type JointPlace,
  type JointTick,
} from "@/lib/cockpit/exam-text-joint-words";
import type { Token } from "@/lib/cockpit/exam-text-tokens";
import { CHIP_WORDS, EXAM_SMALL_WORDS, NEEDS_ITS_SYSTEM } from "@/lib/cockpit/exam-text-words";
import { OTHER_PLACE_ID, resolveExtraExamFinding } from "@/lib/cockpit/extra-exam-cards";
import type { Item } from "@/lib/cockpit/read-exam-text";
import type { ExamFindingEntry } from "@/types/prescription";

const DETAIL_MAX_LENGTH = 200;
const SIZE = /^\d[\d.\sx×*cm]*[cm]m$/i;
const LEVEL = /^[ctdls]\d{1,2}$/;

type Side = "Left" | "Right" | "Both sides";

// ---------------------------------------------------------------------------
// What each word means beside a joint
// ---------------------------------------------------------------------------

type Meant =
  | { kind: "place"; place: JointPlace }
  | { kind: "tick"; tick: JointTick }
  | { kind: "where"; value: string }
  | { kind: "amount"; value: string }
  | { kind: "direction"; worse?: string }
  | { kind: "side"; side: Side }
  | {
      kind:
        | "anyJoint"
        | "movement"
        | "kept"
        | "fine"
        | "notAJoint"
        | keyof typeof EXAM_SMALL_WORDS
        | "plus"
        | "manyPlus"
        | "minus"
        | "dash"
        | "colon"
        | "range"
        | "level"
        | "size"
        | "unknown";
    };

type Mark = Meant & { from: number; to: number };

let book: WordBook<Meant> | null = null;
function jointBook(): WordBook<Meant> {
  if (book) return book;
  const next = new WordBook<Meant>();
  const add = (words: readonly string[], meant: Meant) => {
    for (const word of words) next.add(word, meant);
  };
  add(NOT_ABOUT_A_JOINT, { kind: "notAJoint" });
  for (const { words, ...place } of JOINT_PLACES) add(words, { kind: "place", place });
  add(ANY_JOINT_WORDS, { kind: "anyJoint" });
  for (const { words, ...tick } of JOINT_TICKS) add(words, { kind: "tick", tick });
  for (const [value, words] of Object.entries(TENDER_WHERE)) add(words, { kind: "where", value });
  add(MOVEMENT_WORDS, { kind: "movement" });
  for (const [value, words] of Object.entries(MOVEMENT_AMOUNTS)) add(words, { kind: "amount", value });
  for (const { worse, words } of MOVEMENT_DIRECTIONS) add(words, { kind: "direction", worse });
  add(JOINT_FINE_WORDS, { kind: "fine" });
  add(JOINT_KEPT_WORDS, { kind: "kept" });
  for (const side of ["Left", "Right", "Both sides"] as const) {
    add(CHIP_WORDS[side] ?? [], { kind: "side", side });
  }
  // "Look: swelling. Feel: warm. Move: ROM full."
  add(["look", "feel", "move", "inspection", "palpation"], { kind: "filler" });
  for (const [kind, words] of Object.entries(EXAM_SMALL_WORDS)) {
    add(words, { kind: kind as keyof typeof EXAM_SMALL_WORDS });
  }
  book = next;
  return next;
}

let topics: WordBook<true> | null = null;
function topicBook(): WordBook<true> {
  if (!topics) {
    topics = new WordBook<true>();
    for (const word of JOINT_TOPIC_WORDS) topics.add(word, true);
  }
  return topics;
}

const is = (mark: Mark | undefined, ...kinds: Mark["kind"][]): boolean =>
  mark !== undefined && kinds.includes(mark.kind);

function marksOf(tokens: readonly Token[], text: string, from: number, to: number): Mark[] {
  const words = jointBook();
  const within = tokens.slice(0, to);
  const slice = (a: number, b: number) => text.slice(tokens[a]!.start, tokens[b - 1]!.end);
  const marks: Mark[] = [];
  let at = from;
  const push = (meant: Meant, length: number) => {
    marks.push({ ...meant, from: at, to: at + length });
    at += length;
  };
  while (at < to) {
    const token = tokens[at]!;
    // "L4-5", "L5/S1"
    if (LEVEL.test(token.key)) {
      let end = at + 1;
      while (
        end < to &&
        (LEVEL.test(tokens[end]!.key) || /^\d{1,2}$/.test(tokens[end]!.key)) &&
        /^\s?[-–—/]\s?$/.test(text.slice(tokens[end - 1]!.end, tokens[end]!.start))
      ) {
        end += 1;
      }
      // The slash is a word of its own: "L5", "/", "S1".
      if (tokens[end]?.kind === "slash" && end + 1 < to && LEVEL.test(tokens[end + 1]!.key)) end += 2;
      push({ kind: "level" }, end - at);
      continue;
    }
    let size = 0;
    for (let end = Math.min(to, at + 6); end > at && size === 0; end -= 1) {
      if (SIZE.test(slice(at, end))) size = end - at;
    }
    if (size > 0) {
      push({ kind: "size" }, size);
      continue;
    }
    const range = rangeAt(at);
    if (range > 0) {
      push({ kind: "range" }, range);
      continue;
    }
    const found = words.find(within, at);
    if (found) {
      push(found.value, found.length);
      continue;
    }
    const one: Meant =
      token.key === JOINT_SIDE_WORDS.Left
        ? { kind: "side", side: "Left" }
        : token.key === JOINT_SIDE_WORDS.Right
          ? { kind: "side", side: "Right" }
          : token.kind === "slash"
            ? { kind: "and" }
            : /^\+{2,}$/.test(token.key)
              ? { kind: "manyPlus" }
              : token.kind === "plus" ||
                  token.kind === "minus" ||
                  token.kind === "dash" ||
                  token.kind === "colon" ||
                  token.kind === "unsure"
                ? { kind: token.kind }
                : { kind: "unknown" };
    push(one, 1);
  }
  return marks;

  /** "0-90", "0 to 120 degrees", "upto 90": how many words it takes. */
  function rangeAt(start: number): number {
    let end = start;
    let numbers = 0;
    while (end < to) {
      const { key } = tokens[end]!;
      if (/^\d{1,3}$/.test(key)) numbers += 1;
      else if (!(["upto", "up", "till", "from"].includes(key) && numbers === 0) &&
               !(["to", "deg", "degree", "°"].includes(key) && end > start) &&
               !(tokens[end]!.kind === "dash" && numbers === 1 && /^\d/.test(tokens[end + 1]?.key ?? ""))) {
        break;
      }
      end += 1;
    }
    while (end > start && tokens[end - 1]!.key === "to") end -= 1;
    return numbers > 0 && numbers <= 2 ? end - start : 0;
  }
}

// ---------------------------------------------------------------------------
// One phrase
// ---------------------------------------------------------------------------

interface Ref {
  /** Null for "joints", which is on the card but has no button. */
  place: JointPlace | null;
  side: Side | null;
  /** "Left lower back": that row has no side, so the word stays with it. */
  sideWord?: string;
  /** "Knees" are both knees, though nobody typed "both". */
  isBothImplied?: boolean;
  /** "calf", as typed. */
  typed: string;
  isPlural: boolean;
}

type Chunk =
  | { kind: "places"; refs: Ref[]; from: number; to: number }
  | { kind: "details"; marks: Mark[] };

interface Segment {
  marks: Mark[];
  from: number;
  to: number;
  side: Side | null;
  /** The words mean nothing to us. They stay as typed. */
  isUnknown: boolean;
  /** Set once the words after "no …" are known to go on with it. */
  isDenied?: boolean;
  isUnclear?: boolean;
  /** Something of another card in that list: "no warmth, pallor". */
  isOtherDenied?: boolean;
}

const isOfSpine = (place: JointPlace | null): boolean =>
  place !== null && (place.isWholeSpine || ["neck", "upper_back", "lower_back"].includes(place.id));

const takesSides = (place: JointPlace | null): boolean =>
  place !== null &&
  (resolveExtraExamFinding("joints", place.id)?.fields.some((field) => field.key === "side") ?? false);

/** The places and the words about them, in the order they were typed. */
function chunksOf(marks: readonly Mark[], tokens: readonly Token[], text: string): Chunk[] {
  const chunks: Chunk[] = [];
  const skip = (at: number, ...kinds: Mark["kind"][]) => {
    let next = at;
    while (is(marks[next], ...kinds)) next += 1;
    return next;
  };
  const sideAt = (at: number): Side | null => {
    const mark = marks[at];
    return mark?.kind === "side" ? mark.side : null;
  };
  let held: Mark[] = [];
  let at = 0;
  while (at < marks.length) {
    const leading = sideAt(at);
    const placeAt = leading ? skip(at + 1, "filler") : at;
    const mark = marks[placeAt];
    if (mark && is(mark, "place", "anyJoint")) {
      let end = placeAt + 1;
      let side = leading;
      let sideMark = marks[at]!;
      const after = sideAt(end);
      if (!side && after && !is(marks[skip(end + 1, "filler")], "place")) {
        side = after;
        sideMark = marks[end]!;
        end += 1;
      }
      const last = tokens[mark.to - 1]!;
      const raw = text.slice(last.start, last.end).toLowerCase();
      const ref: Ref = {
        place: mark.kind === "place" ? mark.place : null,
        side,
        typed: text.slice(tokens[mark.from]!.start, last.end),
        isPlural: raw === "feet" || raw === "calves" || (raw.endsWith("s") && raw !== last.key),
      };
      if (side && mark.kind === "place" && !takesSides(mark.place)) {
        ref.side = null;
        ref.sideWord = text.slice(tokens[sideMark.from]!.start, tokens[sideMark.to - 1]!.end);
      }
      const before = chunks[chunks.length - 1];
      if (before?.kind === "places") {
        const same = held.length === 0 ? before.refs[before.refs.length - 1]! : null;
        // "Rt hand index finger", "rt elbow lateral epicondyle": one place.
        const isSameSide = !same?.side || !ref.side || same.side === ref.side;
        if (
          same?.place &&
          ref.place &&
          same.place.id === ref.place.id &&
          same.place.id !== OTHER_PLACE_ID &&
          isSameSide &&
          !ref.sideWord
        ) {
          const isCloser = Boolean(ref.place.part ?? ref.place.tenderAt ?? ref.place.keepsWords);
          same.place = { ...same.place, ...ref.place, isWeak: same.place.isWeak && ref.place.isWeak };
          if (isCloser) same.typed = ref.typed;
          same.side ??= ref.side;
          same.isPlural ||= ref.isPlural;
        } else before.refs.push(ref);
        before.to = marks[end - 1]!.to;
      } else {
        if (before && held.length > 0) before.marks.push(...held);
        chunks.push({ kind: "places", refs: [ref], from: marks[at]!.from, to: marks[end - 1]!.to });
      }
      held = [];
      at = end;
      continue;
    }
    if (is(marks[at], "and", "filler")) held.push(marks[at]!);
    else {
      const before = chunks[chunks.length - 1];
      if (before?.kind === "details") before.marks.push(...held, marks[at]!);
      else chunks.push({ kind: "details", marks: [marks[at]!] });
      held = [];
    }
    at += 1;
  }
  for (const chunk of chunks) if (chunk.kind === "places") shareSides(chunk.refs);
  return chunks;
}

/** "Rt knee and ankle" is the right one of both. "Knees" are both knees. */
function shareSides(refs: Ref[]): void {
  const last = refs[refs.length - 1]!;
  if (refs.length > 1 && last.side && refs.slice(0, -1).every((ref) => !ref.side && !ref.isPlural)) {
    for (const ref of refs) if (takesSides(ref.place)) ref.side = last.side;
  }
  let carried: Side | null = null;
  for (const ref of refs) {
    const isPair = ref.isPlural && ref.place !== null && !ref.place.keepsWords;
    if (!takesSides(ref.place)) continue;
    if (ref.side) carried = ref.side;
    else if (isPair && ref.place!.id !== OTHER_PLACE_ID) {
      ref.side = "Both sides";
      ref.isBothImplied = true;
    } else ref.side = carried;
  }
}

const RESULT: Mark["kind"][] = ["plus", "manyPlus", "minus", "noAfter", "present"];
const THING: Mark["kind"][] = ["tick", "movement", "direction", "fine", "level", "normal"];

/** "Swelling + tenderness - ROM full" says three things. */
function segmentsOf(marks: readonly Mark[]): Segment[] {
  const groups: Mark[][] = [];
  let current: Mark[] = [];
  const cut = (carry: Mark[] = []) => {
    if (current.some((mark) => !is(mark, "and", "filler", "colon"))) groups.push(current);
    current = carry;
  };
  const has = (...kinds: Mark["kind"][]) => current.some((mark) => is(mark, ...kinds));
  for (const mark of marks) {
    const isAfterResult = has(...RESULT) && is(mark, ...THING, "amount", "unsure", "noBefore", "not", "kept");
    const isNewNo =
      (is(mark, "noBefore") || (is(mark, "not") && !has("movement", "direction"))) &&
      has(...THING, "kept");
    if (isAfterResult || isNewNo) cut();
    else if (is(mark, "movement", "direction") && has("tick", "fine")) {
      // "swelling, painful ROM": the pain goes with the movement.
      const carry: Mark[] = [];
      while (is(current[current.length - 1], "amount", "and", "filler")) carry.unshift(current.pop()!);
      cut(carry);
    } else if (is(mark, "tick", "fine") && has("movement", "direction", "fine")) cut();
    current.push(mark);
  }
  cut();
  return groups.map((group) => {
    let [first, last] = [0, group.length];
    while (is(group[first], "and", "filler", "colon")) first += 1;
    while (is(group[last - 1], "and", "filler", "colon")) last -= 1;
    const kept = group.slice(first, last);
    const sides = kept.flatMap((mark) => (mark.kind === "side" ? [mark.side] : []));
    return {
      marks: kept,
      from: kept[0]!.from,
      to: kept[kept.length - 1]!.to,
      side: sides[0] ?? null,
      isUnknown: kept.some((mark) => is(mark, "unknown", "notAJoint")) || sides.length > 1,
    };
  });
}

/** A "-" after a word is a no at the end of the phrase, and else a pause. */
function withDashes(marks: readonly Mark[]): Mark[] {
  const dashes = marks.filter((mark) => is(mark, "dash"));
  return marks.map((mark, i): Mark => {
    if (mark.kind !== "dash") return mark;
    const { from, to } = mark;
    if (i === marks.length - 1) return { kind: dashes.length === 1 ? "minus" : "unknown", from, to };
    const isBetween = is(marks[i - 1], "tick", "minus") && is(marks[i + 1], "tick", "movement");
    return { kind: isBetween ? "unknown" : "filler", from, to };
  });
}

// ---------------------------------------------------------------------------
// What a segment says about one joint
// ---------------------------------------------------------------------------

interface Said {
  ticks: Record<string, string[]>;
  level: string | null;
  range: string | null;
  note: string | null;
  /** Only says that something is as it should be, or not there. */
  isNormal: boolean;
  denies: string[];
}

const ticksIn = (segment: Segment): JointTick[] =>
  segment.marks.flatMap((mark) => (mark.kind === "tick" ? [mark.tick] : []));

/** "Swelling, warmth": names that say neither yes nor no by themselves. */
const isBareName = (segment: Segment): boolean =>
  !segment.isUnknown &&
  ticksIn(segment).length > 0 &&
  ticksIn(segment).every((tick) => tick.isName) &&
  segment.marks.every((mark) => is(mark, "tick", "and", "filler", "where", "side"));

const saysNo = (segment: Segment): boolean =>
  segment.marks.some((mark) => is(mark, "noBefore", "not", "noAfter", "minus"));

function saidOf(
  segment: Segment,
  place: JointPlace,
  typed: string,
  textOf: (mark: Mark) => string,
  afterMovement: boolean,
): Said {
  const def = resolveExtraExamFinding("joints", place.id)!;
  const { marks } = segment;
  const has = (...kinds: Mark["kind"][]) => marks.some((mark) => is(mark, ...kinds));
  const chipsOf = (key: string) => def.fields.find((field) => field.key === key)?.chips ?? [];
  const asNote = (isNormal = false, denies: string[] = []): Said => ({
    ticks: {},
    level: null,
    range: null,
    note: typed,
    isNormal,
    denies,
  });

  if (segment.isOtherDenied) return asNote(true);
  if (segment.isUnknown || segment.isUnclear || has("unsure")) return asNote();
  const ticks = ticksIn(segment);
  const amounts = marks.flatMap((mark) => (mark.kind === "amount" ? [mark.value] : []));
  const directions = marks.flatMap((mark) => (mark.kind === "direction" ? [mark.worse] : []));
  const isMovement = has("movement") || (afterMovement && amounts.length > 0);
  const values = [...ticks.map((tick) => tick.value), ...(isMovement || directions.length > 0 ? amounts : [])];

  if (saysNo(segment) || segment.isDenied) {
    // "No movement" is not normal. "No restriction of movement" is.
    const isNormal =
      (segment.isDenied || !has("plus", "manyPlus", "present")) &&
      values.length > 0 &&
      !values.includes("Full");
    return asNote(isNormal, isNormal ? values : []);
  }
  if (has("fine", "normal") && !has("tick", "amount", "direction", "range", "kept")) {
    if (!has("movement")) return asNote(true, has("normal") ? ["*"] : []);
    return { ...asNote(), note: null, ticks: { movement: ["Full"] } };
  }
  if (has("normal", "fine")) return asNote();

  const result: Said = { ticks: {}, level: null, range: null, note: null, isNormal: false, denies: [] };
  const put = (field: string, value: string): boolean => {
    if (!chipsOf(field).includes(value)) return false;
    result.ticks[field] = Array.from(new Set([...(result.ticks[field] ?? []), value]));
    return true;
  };
  const isPositive = has("plus", "manyPlus", "present");
  for (const tick of ticks) {
    if ((tick.needsPlus && !isPositive) || !put(tick.field, tick.value)) return asNote();
  }

  const levels = marks.filter((mark) => is(mark, "level")).map(textOf);
  if (levels.length > 0) {
    if (!def.fields.some((field) => field.key === "level")) return asNote();
    result.level = levels.join(", ");
  }
  // "Tender medially" is a button. "Swelling medially" is not.
  for (const mark of marks) {
    if (mark.kind !== "where") continue;
    const isTender = ticks.length > 0 && ticks.every((tick) => tick.value === "Tender");
    if (!isTender || !put("tenderAt", mark.value)) return asNote();
  }

  const numbers = marks.filter((mark) => is(mark, "range")).map(textOf);
  if (directions.length > 0) {
    if (ticks.length > 0) return asNote();
    const isPain = amounts.length > 0 && amounts.every((value) => value === "Painful");
    const isOnCard = directions.every((worse) => worse !== undefined && chipsOf("worse").includes(worse));
    if (isPain && isOnCard && numbers.length === 0 && !has("kept", "movement", "manyPlus")) {
      put("movement", "Painful");
      for (const worse of directions) put("worse", worse!);
      return result;
    }
    // "Abduction restricted": the card has no button for it, the range box has room.
    if (amounts.length + numbers.length === 0) return asNote();
    result.range = typed;
    return result;
  }
  if (isMovement) {
    if (ticks.length > 0) return asNote();
    if (has("kept", "manyPlus")) {
      result.range = typed;
      return result;
    }
    for (const amount of amounts) put("movement", amount);
    if (amounts.includes("Full") && amounts.includes("Reduced")) return asNote();
    if (numbers.length > 0) result.range = numbers.join(", ");
    return amounts.length + numbers.length > 0 ? result : asNote();
  }
  if (numbers.length > 0 || amounts.some((value) => value !== "Painful")) return asNote();

  // "Mild swelling": the button, and how much as typed.
  const isDescribed = has("kept", "manyPlus", "size") || amounts.length > 0;
  if (isDescribed && ticks.length !== 1) return asNote();
  if (isDescribed) result.note = typed;
  return ticks.length > 0 || result.level ? result : asNote();
}

// ---------------------------------------------------------------------------
// A block: one or more joints, and everything said about them
// ---------------------------------------------------------------------------

export interface JointPhrase {
  items: readonly Item[];
  joined: "comma" | "space" | "stop";
  afterSemicolon: boolean;
}

export interface JointWords {
  from: number;
  to: number;
  /** "Knees:", when the words alone do not say which joint they are about. */
  label: string | null;
  isNormal: boolean;
  denies: string[];
}

export interface JointBlock {
  /** The phrases it is made of. The rest of the reader leaves these alone. */
  phrases: number[];
  /** "Rt hand:", when that was typed before "PIP tender". */
  label: string | null;
  from: number;
  to: number;
  entries: ExamFindingEntry[];
  words: JointWords[];
  /** The first words say that it is there, so a "no" before them does not count. */
  isPlain: boolean;
  /** "No swelling rt knee" may still go on: ", pallor". */
  endsInNo: boolean;
}

export interface JointReading {
  blocks: JointBlock[];
  /** "Rt shoulder:" for a phrase that goes to another card: "power 4/5". */
  labels: Map<number, string>;
}

interface OpenBlock {
  refs: Ref[];
  label: string | null;
  headFrom: number;
  headText: string;
  /** One of two joints in a phrase, so it must say something. */
  isPair: boolean;
  /** The last "Rt hand:", for the rows that come after it. */
  name: string;
  hasColon: boolean;
  /** "Swelling both knees, ankles": the joints come after what is said. */
  isPlaceLast: boolean;
  isList: boolean;
  phrases: number[];
  segments: { segment: Segment; phrase: number }[];
  no: "no" | "not" | null;
  isBroken: boolean;
  /** "Rt", typed after something was said. */
  isSideLate?: boolean;
}

const isKind = (item: Item, ...kinds: string[]): boolean => kinds.includes(item.meaning.kind);

const HEADINGS_ALLOWED: ReadonlySet<string> = new Set(["joints", "exam", "systemic", "general"]);

type Heading = Extract<Meaning, { kind: "heading" }>;

export function readJoints(
  phrases: readonly JointPhrase[],
  tokens: readonly Token[],
  text: string,
  inside?: string,
): JointReading {
  const blocks: JointBlock[] = [];
  const labels = new Map<number, string>();
  /** Phrases with a joint in them that is not for this card after all. */
  const dropped = new Set<number>();
  let open: OpenBlock | null = null;
  /** "Both knees," with nothing said yet. */
  let waiting: OpenBlock | null = null;
  let under: string | null = inside ?? null;
  let isUnderColon = inside !== undefined;

  const slice = (from: number, to: number) => text.slice(tokens[from]!.start, tokens[to - 1]!.end);

  phrases.forEach((phrase, index) => {
    if (phrase.joined === "stop") {
      waiting = null;
      isUnderColon = inside !== undefined;
      if (open) open.no = null;
    }
    const { items } = phrase;
    let first = 0;
    while (first < items.length && isKind(items[first]!, "heading", "colon", "dash")) first += 1;
    const headings = items
      .filter((item): item is Item & { meaning: Heading } => item.meaning.kind === "heading")
      .map((item) => item.meaning);
    const heading = headings[0];
    if (heading) {
      close();
      waiting = null;
      under = heading.isLocal ? "joints" : heading.system;
      isUnderColon = items.slice(0, first).some((item) => isKind(item, "colon"));
      if (
        headings.length > 1 ||
        !isKind(items[0]!, "heading") ||
        (!heading.isLocal && !HEADINGS_ALLOWED.has(heading.system))
      ) {
        return;
      }
    }
    if (first >= items.length) return;
    // "Skin: rt knee red", "P/R: …" and "CNS: …" say what the whole line is about.
    if (["skin", "cns", "other"].includes(under ?? "") && isUnderColon) return close();

    const start = items[first]!.from;
    const end = items[items.length - 1]!.to;
    const marks = marksOf(tokens, text, start, end);
    let chunks = chunksOf(marks, tokens, text);
    const isForeign = items.some((item) => isOfOtherCard(item, marks));

    // --- "Rt knee:" --------------------------------------------------------------
    let head: Extract<Chunk, { kind: "places" }> | null = null;
    const [firstChunk, secondChunk] = chunks;
    if (firstChunk?.kind === "places" && secondChunk?.kind === "details" && is(secondChunk.marks[0], "colon", "dash")) {
      const isOnlyDash = secondChunk.marks.length === 1 && is(secondChunk.marks[0], "dash") && chunks.length === 2;
      // "Rt knee -" may say that there is nothing, unless a new line goes on with it.
      if (!isOnlyDash || (phrases[index + 1]?.joined === "stop" && !phrases[index + 1]?.afterSemicolon)) {
        head = firstChunk;
        const rest = secondChunk.marks.slice(1);
        chunks = [
          ...(rest.length > 0 ? [{ kind: "details" as const, marks: rest }] : []),
          ...chunks.slice(2),
        ];
      }
    }

    const places = chunks.filter((chunk) => chunk.kind === "places");
    const isWeakHere = (refs: readonly Ref[]) => refs.every((ref) => ref.place?.isWeak);
    const isInOtherSystem = isUnderColon && ["cvs", "resp", "abd", "ent"].includes(under ?? "");

    if (head) {
      close();
      const block = begin(head.refs, head.from, `${slice(head.from, head.to)}:`, true, index);
      if (waiting && phrase.joined === "comma") takeWaiting(block);
      waiting = null;
      if (isInOtherSystem && isWeakHere(block.refs)) return;
      open = block;
      if (places.length === 0) {
        if (chunks.length > 0) say(block, chunks.flatMap((c) => (c.kind === "details" ? c.marks : [])), index, phrase);
        return;
      }
      // "Joints: swelling both knees", "Rt hand: MCP tender": the joint is named after.
      const isWider = block.refs.every(
        (ref) =>
          ref.place === null ||
          places.every((chunk) =>
            chunk.refs.every((own) =>
              ref.place!.isWholeSpine ? isOfSpine(own.place) : own.place?.id === ref.place!.id,
            ),
          ),
      );
      if (!isWider) {
        block.isBroken = true;
        return;
      }
      openPairs(chunks, index, phrase, block);
      // "Rt hand: MCP, PIP swelling +": nothing is said of the knuckles yet.
      if (places.length === chunks.length) [waiting, open] = [open, null];
      return;
    }

    if (places.length === 0) {
      const details = chunks.flatMap((chunk) => (chunk.kind === "details" ? chunk.marks : []));
      if (!open && waiting && phrase.joined === "comma") open = waiting;
      waiting = null;
      const own = placeSaidBy(details);
      const isOwnElsewhere = own && open && !open.refs.some((ref) => ref.place?.id === own.place!.id || ref.place?.isWholeSpine);
      if (own && (!open || isOwnElsewhere)) {
        close();
        if (isForeign || segmentsOf(withDashes(details)).some((segment) => segment.isUnknown)) return;
        open = begin([own], start, "", false, index);
        say(open, details, index, phrase);
        return;
      }
      const isOfChest = details.some((mark) => mark.kind === "tick" && mark.tick.isOnlyWithPlace);
      if (open) goOn(open, details, index, phrase, isForeign || (isOfChest && !open.hasColon));
      return;
    }

    // --- A joint is named in this phrase ---------------------------------------------
    const isBare = chunks.length === 1;
    const details = chunks.flatMap((chunk) => (chunk.kind === "details" ? chunk.marks : []));
    const isKnown = !isForeign && segmentsOf(withDashes(details)).every((segment) => !segment.isUnknown);
    const inherited: OpenBlock | null = open ?? waiting;
    if (isBare && open?.isPlaceLast && open.phrases.length === 1 && phrase.joined === "comma") {
      // "Swelling both knees, ankles, wrists"
      open.refs.push(...places[0]!.refs);
      shareSides(open.refs);
      open.phrases.push(index);
      open.isList = true;
      return;
    }
    if (isBare && open?.isList && phrase.joined === "comma") {
      open.refs.push(...places[0]!.refs);
      shareSides(open.refs);
      open.phrases.push(index);
      return;
    }
    const isDeniedList = open?.no && phrase.joined === "comma";
    if (isDeniedList && (isBare || !isKnown)) open!.isBroken = true;
    close();
    if (!isKnown || (isInOtherSystem && places.every((chunk) => isWeakHere(chunk.refs)))) {
      waiting = null;
      return;
    }
    if (isBare) {
      const block = begin(places[0]!.refs, places[0]!.from, "", false, index);
      if (waiting && phrase.joined === "comma") takeWaiting(block);
      waiting = block;
      return;
    }
    const before: OpenBlock | null = phrase.joined === "comma" ? waiting : null;
    waiting = null;
    openPairs(chunks, index, phrase, inherited?.hasColon && !inherited.isBroken ? inherited : null, before);

    function takeWaiting(block: OpenBlock) {
      block.refs.unshift(...waiting!.refs);
      shareSides(block.refs);
      block.headFrom = waiting!.headFrom;
      block.headText = `${slice(block.headFrom, head?.to ?? end)}:`;
      block.phrases.unshift(...waiting!.phrases);
    }
  });
  close();
  return { blocks: wholePhrases(), labels };

  /** Two joints in one phrase: both are read here, or the phrase stays in one piece. */
  function wholePhrases(): JointBlock[] {
    let kept = blocks;
    for (;;) {
      const next = kept.filter((block) => !block.phrases.some((at) => dropped.has(at)));
      if (next.length === kept.length) return kept;
      for (const block of kept) {
        if (!next.includes(block)) block.phrases.forEach((at) => dropped.add(at));
      }
      kept = next;
    }
  }

  // -------------------------------------------------------------------------------------

  /** "McMurray + rt" is the knee. "Tender L4-5" is the lower back. */
  function placeSaidBy(details: readonly Mark[]): Ref | null {
    const ticks = details.flatMap((mark) => (mark.kind === "tick" ? [mark.tick] : []));
    const side = details.find((mark) => mark.kind === "side");
    const own = ticks.find((tick) => tick.place)?.place;
    const place = own ?? (ticks.some((tick) => tick.value === "Tender" || tick.value === "Muscle spasm") ? placeOfLevel(details) : null);
    return place
      ? { place, side: side?.kind === "side" ? side.side : null, typed: "", isPlural: false }
      : null;
  }

  function placeOfLevel(marks: readonly Mark[]): JointPlace | null {
    const level = marks.find((mark) => is(mark, "level"));
    const letter = level ? tokens[level.from]!.key.charAt(0) : "";
    if (letter === "l" || letter === "s") return { id: "lower_back" };
    if (letter === "c") return { id: "neck" };
    return letter ? { id: "upper_back" } : null;
  }

  function begin(refs: Ref[], from: number, headText: string, hasColon: boolean, index: number): OpenBlock {
    return {
      refs: refs.map((ref) => ({ ...ref })),
      label: null,
      headFrom: from,
      headText,
      name: headText,
      isPair: false,
      hasColon,
      isPlaceLast: false,
      isList: false,
      phrases: [index],
      segments: [],
      no: null,
      isBroken: false,
    };
  }

  /** "Rt knee swollen and lt ankle tender" are two blocks in one phrase. */
  function openPairs(
    given: readonly Chunk[],
    index: number,
    phrase: JointPhrase,
    outer: OpenBlock | null,
    before: OpenBlock | null = null,
  ) {
    // "Lt: hip tender, …": the side is for the joints after it.
    const [opening, ...others] = given;
    const isSideFirst =
      opening?.kind === "details" &&
      others.length > 1 &&
      opening.marks.every((mark) => is(mark, "side", "colon", "dash", "filler", "and"));
    const chunks = isSideFirst ? others : given;
    const sidesBefore = isSideFirst ? opening.marks.filter((mark) => mark.kind === "side") : [];
    const isPlaceFirst = chunks[0]?.kind === "places";
    const placeChunks = chunks.filter((chunk) => chunk.kind === "places");
    const detailChunks = chunks.filter((chunk) => chunk.kind === "details");
    const pairs: { refs: Ref[]; marks: Mark[]; from: number }[] = [];
    if (placeChunks.length === 1) {
      pairs.push({
        refs: placeChunks[0]!.refs,
        marks: detailChunks.flatMap((chunk) => chunk.marks),
        from: placeChunks[0]!.from,
      });
    } else if (placeChunks.length === detailChunks.length) {
      placeChunks.forEach((chunk, i) =>
        pairs.push({ refs: chunk.refs, marks: detailChunks[i]!.marks, from: chunk.from }),
      );
    }
    open = null;
    if (pairs.length === 0) return;
    pairs.forEach(({ refs, marks, from }, i) => {
      close();
      const block = begin(refs, from, "", outer?.hasColon ?? false, index);
      if (outer) {
        // "Rt hand: MCP tender": still the right one.
        for (const ref of block.refs) {
          const same = outer.refs.find((item) => item.place?.id === ref.place?.id || !item.place);
          if (!ref.side && same?.side && takesSides(ref.place)) ref.side = same.side;
        }
        if (outer.segments.length === 0 && i === 0) {
          // Nothing was said of the joint itself, so its name goes with this one.
          block.headFrom = outer.headFrom;
          // "Toe - foot tender": the row would only say the foot.
          const isCloser = ({ place }: Ref) => Boolean(place?.part ?? place?.tenderAt ?? place?.keepsWords);
          if (outer.refs.some(isCloser) && !refs.every(isCloser)) block.isBroken = true;
          if (outer.phrases[0] !== index) block.phrases.unshift(...outer.phrases);
        } else block.label = outer.name;
        block.name = outer.name;
      }
      if (before && i === 0 && isPlaceFirst) {
        block.refs.unshift(...before.refs);
        shareSides(block.refs);
        block.headFrom = before.headFrom;
        block.phrases.unshift(...before.phrases);
      }
      const isSame = (a: Ref, b: Ref) =>
        a.place?.id === b.place?.id &&
        (a.place?.id !== OTHER_PLACE_ID || a.typed === b.typed) &&
        (!a.place?.part || a.place.part === b.place?.part) &&
        (!a.side || a.isBothImplied || a.side === b.side);
      const isNamed = (named: Ref) =>
        (!named.place ||
          block.refs.some((ref) => (named.place!.isWholeSpine ? isOfSpine(ref.place) : isSame(named, ref)))) &&
        (!named.sideWord || block.refs.some((ref) => ref.sideWord === named.sideWord));
      if (outer?.segments.length === 0 && i === 0 && !outer.refs.every(isNamed)) block.isBroken = true;
      // "Knee tender rt": the side belongs to the joint.
      const sides = marks.filter((mark) => mark.kind === "side");
      let own = marks;
      if (sidesBefore.length > 0) {
        const [only] = sidesBefore;
        if (sidesBefore.length > 1 || block.refs.some((ref) => ref.side || !takesSides(ref.place))) {
          block.isBroken = true;
        } else if (only?.kind === "side") for (const ref of block.refs) ref.side = only.side;
      }
      if (sides.length > 0) {
        const [only] = sides;
        if (sides.length > 1 || block.refs.some((ref) => ref.side || !takesSides(ref.place))) {
          block.isBroken = true;
        } else if (only?.kind === "side") {
          for (const ref of block.refs) ref.side = only.side;
          own = marks.filter((mark) => mark !== only);
        }
      }
      block.isPair = true;
      const opens = isPlaceFirst ? undefined : marks.find((mark) => !is(mark, "colon", "dash", "and", "filler"));
      if (opens) block.headFrom = Math.min(block.headFrom, opens.from);
      block.isPlaceLast = !isPlaceFirst && pairs.length === 1;
      open = block;
      say(block, own, index, phrase);
    });
  }

  /** A phrase that names no joint, after one that did. */
  function goOn(block: OpenBlock, details: Mark[], index: number, phrase: JointPhrase, isForeign: boolean) {
    const segments = segmentsOf(withDashes(details));
    const isKnown = !isForeign && segments.length > 0 && segments.every((segment) => !segment.isUnknown);
    const isNext = phrase.joined !== "stop" || phrase.afterSemicolon;
    if (isKnown) {
      const saysThing = segments.some((segment) => segment.marks.some((mark) => is(mark, ...THING, "amount", "where", "kept")));
      if (!saysThing && !isNext) return close();
      if (block.isList) block.isBroken = true;
      block.phrases.push(index);
      say(block, details, index, phrase);
      return;
    }
    if (!isNext) return close();
    const things = phrase.items.filter((item) => isKind(item, "finding", "topic"));
    // "no warmth, pallor": the "no" may be about the pallor too.
    const goesOnWithNo =
      block.no !== null &&
      things.length > 0 &&
      phrase.items.every(
        (item) =>
          (item.meaning.kind === "finding" && !item.meaning.finding.says) ||
          (item.meaning.kind === "topic" && item.meaning.topic.absentIsNormal) ||
          isKind(item, "and"),
      );
    if (goesOnWithNo) return keep(block, index, phrase, true);
    const systems = new Set(
      things.map(({ meaning }) =>
        meaning.kind === "finding" ? meaning.finding.system : meaning.kind === "topic" ? meaning.topic.systems[0] : null,
      ),
    );
    // "LS spine: tender L4-5, SLR +ve rt, ROM restricted": the SLR is on its own card.
    if (systems.size === 1 && systems.has("cns")) {
      if (block.hasColon && things.every((item) => isKind(item, "topic"))) labels.set(index, block.headText);
      block.no = null;
      return;
    }
    const fitsOnRow = things.every(
      ({ meaning }) =>
        meaning.kind === "finding" &&
        (meaning.finding.system === "skin" ||
          meaning.finding.findings.every((found) => NEEDS_ITS_SYSTEM.has(found.findingId))),
    );
    const isAboutChange = phrase.items.some((item) =>
      tokens.slice(item.from, item.to).some((token) => JOINT_CHANGE_WORDS.has(token.key)),
    );
    const isUnsure = details.some((mark) => is(mark, "unsure"));
    if (fitsOnRow && (block.hasColon || isAboutChange || (isUnsure && things.length === 0))) {
      return keep(block, index, phrase);
    }
    // "Rt knee: swelling +, pallor +, tender": still about the knee.
    block.no = null;
    if (!block.hasColon) close();
  }

  /** Words that stay on the joint's row as typed. */
  function keep(block: OpenBlock, index: number, phrase: JointPhrase, isOtherDenied = false) {
    const from = phrase.items[0]!.from;
    const to = phrase.items[phrase.items.length - 1]!.to;
    const marks: Mark[] = [{ kind: "unknown", from, to }];
    block.phrases.push(index);
    const segment = { marks, from, to, side: null, isUnknown: !isOtherDenied, isOtherDenied };
    block.segments.push({ segment, phrase: index });
  }

  function say(block: OpenBlock, details: Mark[], index: number, phrase: JointPhrase) {
    const segments = segmentsOf(withDashes(details));
    segments.forEach((segment, i) => {
      if (segment.side && segment.marks.every((mark) => is(mark, "side", "filler", "and"))) {
        // "Knee swelling, rt" is the right one. "Rt knee swelling, lt also" could be anything.
        const isFree = block.refs.every((ref) => !ref.side && takesSides(ref.place));
        if (isFree && segments.length === 1 && block.segments.length === 1) {
          for (const ref of block.refs) ref.side = segment.side;
          block.isSideLate = true;
          return;
        }
        block.isBroken = true;
      }
      const previous = block.segments[block.segments.length - 1];
      const isLinked = i === 0 && phrase.joined === "comma" && previous !== undefined && !phrase.afterSemicolon;
      const isJoined = isLinked && previous.phrase === index - 1;
      if (i === 0 && block.no && isBareName(segment)) {
        // "no warmth, tenderness": the "no" is about both.
        if (isJoined) segment.isDenied = !segment.side;
        segment.isUnclear = !segment.isDenied;
      } else if (i === 0 && block.no === "not" && isJoined && !hasResult(segment) && !saysNo(segment)) {
        segment.isUnclear = true;
      } else if (isJoined && (endsInNo(segment) || isOnlyUnsure(segment))) {
        // "swelling, warmth absent": the first may be absent too.
        for (let at = block.segments.length - 1; at >= 0; at -= 1) {
          const earlier = block.segments[at]!.segment;
          if (!isBareName(earlier)) break;
          earlier.isUnclear = true;
        }
      }
      if (!segment.isDenied && !segment.isUnclear) block.no = null;
      const negative = segment.marks.find((mark) => is(mark, "noBefore", "not"));
      if (negative && i === segments.length - 1) block.no = is(negative, "not") ? "not" : "no";
      block.segments.push({ segment, phrase: index });
    });
  }

  function hasResult(segment: Segment): boolean {
    return segment.marks.some((mark) => is(mark, "plus", "manyPlus", "present", "movement"));
  }

  function endsInNo(segment: Segment): boolean {
    return segment.marks.some((mark) => is(mark, "noAfter", "minus"));
  }

  function isOnlyUnsure(segment: Segment): boolean {
    return segment.marks.every((mark) => is(mark, "unsure", "filler", "and"));
  }

  // -------------------------------------------------------------------------------------

  function close() {
    const block = open;
    open = null;
    if (!block) return;
    if (block.segments.length === 0) {
      if (block.isPair) block.phrases.forEach((at) => dropped.add(at));
      return;
    }
    const made = finish(block);
    if (made) blocks.push(made);
    else block.phrases.forEach((at) => dropped.add(at));
  }

  function finish(block: OpenBlock): JointBlock | null {
    const from = Math.min(block.headFrom, ...block.segments.map(({ segment }) => segment.from));
    const lastItems = phrases[block.phrases[block.phrases.length - 1]!]!.items;
    const to = lastItems[lastItems.length - 1]!.to;
    const isAllWeak = block.refs.every((ref) => ref.place?.isWeak);
    const hasUnknown = block.segments.some(({ segment }) => segment.isUnknown);
    if (isAllWeak && hasUnknown) return null;

    const entries: ExamFindingEntry[] = [];
    const words: JointWords[] = [];
    const rows = block.isBroken ? [] : rowsOf(block);
    for (const row of isPartLost(block, rows) ? [] : rows) {
      const entry = entryOf(row);
      if (entry) entries.push(entry);
    }
    const isAllNormal = !block.isBroken && rows.length > 0 && rows.every((row) => row.said.every(isFineRow));
    const denies = isAllNormal ? rows.flatMap(deniedBy) : [];
    if (entries.length === 0) {
      // Nothing to tick: let the skin, or Additional notes, have what we do not know.
      if (hasUnknown) return null;
      const isSaid = block.segments.some(({ segment }) =>
        segment.marks.some((mark) => is(mark, "tick", "movement", "direction")),
      );
      if (isAllWeak && !isSaid) return null;
      if (!isSaid && !isAllNormal && block.refs.every((ref) => ref.place === null)) return null;
      words.push({ from: startOf(block, from), to, label: null, isNormal: isAllNormal, denies });
    } else {
      const pieces = rows
        .filter((row) => !entryOf(row))
        .map((row) => {
          // "Knees: rt swelling +, lt normal"
          const isNormal = row.said.every(isFineRow);
          return {
            from: row.segments[0]!.from,
            to: row.segments[row.segments.length - 1]!.to,
            label: block.headText || null,
            isNormal,
            denies: isNormal ? deniedBy(row) : [],
          };
        })
        .sort((a, b) => a.from - b.from);
      for (const piece of pieces) {
        const before = words[words.length - 1];
        if (!before || piece.from >= before.to) {
          words.push(piece);
          continue;
        }
        // The same words are about two joints that cannot be ticked.
        before.to = Math.max(before.to, piece.to);
        before.isNormal &&= piece.isNormal;
        before.denies = before.isNormal ? [...before.denies, ...piece.denies] : [];
      }
    }

    const ticks = block.segments.flatMap(({ segment }) => ticksIn(segment));
    const others = block.segments.some(({ segment }) =>
      segment.marks.some((mark) => is(mark, "movement", "direction", "normal", "fine", "level")),
    );
    // "Nodules over elbows, tender" is the skin, and "wasting rt thigh" the CNS card.
    const isShared = (tick: JointTick) => tick.isShared || tick.value === "Tender" || tick.value === "Warm";
    const firstSegment = block.segments[0]!.segment;
    const startsShared = ticksIn(firstSegment).some((tick) => tick.isShared);
    if (!block.hasColon && !others && startsShared && ticks.every(isShared)) return null;
    // "Swelling over neck" is more often the thyroid or a node.
    if (
      block.refs.some((ref) => ref.place?.id === "neck" && ref.place.isWeak) &&
      ticks.some((tick) => tick.field === "look" || tick.value === "Warm" || tick.value === "Fluid")
    ) {
      return null;
    }
    return {
      phrases: block.phrases,
      label: block.label,
      from: startOf(block, from),
      to,
      entries,
      words,
      isPlain: block.hasColon || !isBareName(firstSegment),
      endsInNo: block.no !== null,
    };
  }

  /**
   * Would a joint or a side that was typed not be in the print? Then all of it stays
   * as typed: "ankle and lateral epicondyle swollen", where the elbow has no such button.
   */
  function isPartLost(block: OpenBlock, rows: readonly Row[]): boolean {
    const isSideLost = block.refs.some(
      (ref) =>
        // "Knees: rt swelling +, lt normal": nobody typed "both".
        ref.side && !ref.isBothImplied && !rows.some((row) => row.from === ref && row.side === ref.side),
    );
    if (isSideLost) return true;
    return (
      (!block.headText || block.isSideLate === true) &&
      rows.some(
        (row) =>
          !entryOf(row) &&
          (block.refs.length > 1 || (row.side !== null && !row.segments[0]!.side)),
      )
    );
  }

  /** "Left: ankle 0-90" is kept from the "left". */
  function startOf(block: OpenBlock, from: number): number {
    const index = block.phrases[0]!;
    if (blocks.some(({ phrases: own }) => own.includes(index))) return from;
    const first = phrases[index]!.items.find((item) => !isKind(item, "heading", "colon", "dash"));
    return Math.min(from, first?.from ?? from);
  }

  interface Row {
    ref: Ref;
    /** The one in the block, before "spine" became "lower back". */
    from: Ref;
    side: Side | null;
    segments: Segment[];
    said: Said[];
  }

  function rowsOf(block: OpenBlock): Row[] {
    const rows: Row[] = [];
    for (const ref of block.refs) {
      const levels = block.segments.flatMap(({ segment }) => segment.marks);
      const lordosis = block.segments.flatMap(({ segment }) => ticksIn(segment)).find((tick) => tick.place);
      const place = ref.place?.isWholeSpine
        ? (placeOfLevel(levels) ?? (["neck", "lower_back"].includes(lordosis?.place?.id ?? "") ? lordosis!.place! : ref.place))
        : ref.place;
      let wasMovement = false;
      for (const { segment } of block.segments) {
        const canTakeSide = takesSides(place);
        const side = segment.side && canTakeSide ? segment.side : ref.side;
        let row = rows.find((item) => item.ref === ref && item.side === side);
        if (!row) {
          row = { ref, from: ref, side, segments: [], said: [] };
          rows.push(row);
        }
        const typed = slice(segment.from, segment.to);
        const isLeft = segment.side !== null && !canTakeSide;
        const said: Said = place
          ? saidOf(isLeft ? { ...segment, isUnclear: true } : segment, place, typed, (mark) => slice(mark.from, mark.to), wasMovement)
          : { ticks: {}, level: null, range: null, note: typed, isNormal: isNormalAnywhere(segment), denies: [] };
        // "Back tender, rt": that row has no side, so the word stays.
        if (isLeft) said.note = typed;
        wasMovement = segment.marks.some((mark) => is(mark, "movement")) || (wasMovement && Object.keys(said.ticks).join() === "movement");
        row.segments.push(segment);
        row.said.push(said);
      }
      if (place !== ref.place) for (const row of rows) if (row.ref === ref) row.ref = { ...ref, place };
    }
    return rows;
  }

  /** "No joint swelling", "all joints normal" */
  function isNormalAnywhere(segment: Segment): boolean {
    if (segment.isOtherDenied) return true;
    if (segment.isUnknown || segment.isUnclear || segment.marks.some((mark) => is(mark, "unsure"))) return false;
    if (saysNo(segment) || segment.isDenied) return ticksIn(segment).length > 0;
    const isFull = segment.marks.every(
      (mark) => is(mark, "movement", "filler", "and") || (mark.kind === "amount" && mark.value === "Full"),
    );
    return isFull || segment.marks.some((mark) => is(mark, "normal", "fine"));
  }

  /** The row for the card, or null when the words say nothing that can be ticked. */
  function entryOf({ ref, side, said }: Row): ExamFindingEntry | null {
    const { place } = ref;
    if (!place) return null;
    const def = resolveExtraExamFinding("joints", place.id)!;
    const isReal = said.some(
      ({ ticks, range }) =>
        range !== null ||
        Object.entries(ticks).some(([field, values]) => field !== "movement" || values.some((value) => value !== "Full")),
    );
    if (!isReal) return null;

    const values: Record<string, string[]> = {};
    for (const { ticks } of said) {
      for (const [field, list] of Object.entries(ticks)) values[field] = [...(values[field] ?? []), ...list];
    }
    const denied = new Set(said.flatMap(({ denies }) => denies));
    if (denied.has("*") || Object.values(values).flat().some((value) => denied.has(value))) return null;
    if (values.movement?.includes("Full") && values.movement.includes("Reduced")) return null;
    if (place.part) values.part = [place.part];
    if (place.tenderAt) {
      // "Olecranon swollen": the elbow has no button for that.
      const isOnlyTender = said.every(({ ticks, note }) => note !== null || Object.keys(ticks).every((key) => key === "feel" || key === "tenderAt"));
      if (!values.feel?.includes("Tender") || values.feel.length > 1 || !isOnlyTender) return null;
      values.tenderAt = [...(values.tenderAt ?? []), place.tenderAt];
    }

    const attributes: Record<string, string> = {};
    for (const { key, chips } of def.fields) {
      const list = values[key];
      if (list) attributes[key] = (chips ?? []).filter((chip) => list.includes(chip)).join(", ");
    }
    // "Back, lt": the lower back has no side, so the word goes with the notes.
    const sideWord = ref.sideWord ?? (side && !takesSides(place) ? side.toLowerCase() : null);
    if (side && takesSides(place)) attributes.side = side;
    if (place.id === OTHER_PLACE_ID) attributes.place = ref.typed;
    const levels = said.flatMap(({ level }) => level ?? []);
    if (levels.length > 0) attributes.level = levels.join(", ");
    const ranges = said.flatMap(({ range }) => range ?? []);
    if (ranges.length > 0) attributes.range = ranges.join(", ");
    const notes = [...(sideWord ? [sideWord] : []), ...(place.keepsWords ? [ref.typed] : []), ...said.flatMap(({ note }) => note ?? [])];
    if (notes.length > 0) attributes.notes = notes.join(", ");
    return Object.values(attributes).some((value) => value.length > DETAIL_MAX_LENGTH)
      ? null
      : { findingId: place.id, attributes };
  }

  function deniedBy({ ref, side, said }: Row): string[] {
    const id = ref.place?.id;
    if (!id) return [];
    return sidesOf(side).flatMap((one) =>
      said.flatMap(({ denies }) => denies.map((value) => `${id}:${one}:${value}`)),
    );
  }
}

const isFineRow = ({ isNormal, ticks, range }: Said): boolean =>
  isNormal || (range === null && Object.values(ticks).flat().join() === "Full");

const sidesOf = (side: string | null | undefined): string[] =>
  side === "Both sides" ? ["Left", "Right"] : [side ?? ""];

/** What a row says is there, in the form used for what a line says is not. */
export function claimsOfJoint({ findingId, attributes = {} }: ExamFindingEntry): string[] {
  const values = Object.entries(attributes)
    .filter(([key]) => !["side", "place", "part", "level", "range", "notes"].includes(key))
    .flatMap(([, value]) => value.split(", "));
  return sidesOf(attributes.side).flatMap((side) =>
    [...values.filter((value) => value !== "Full"), "*"].map((value) => `${findingId}:${side}:${value}`),
  );
}

/** A word that another card understands, and these joint words do not. */
const isOfOtherCard = (item: Item, marks: readonly Mark[]): boolean =>
  isKind(item, "finding", "topic") && isNotUnderstood(item, marks);

const isNotUnderstood = (item: Item, marks: readonly Mark[]): boolean =>
  marks.some((mark) => is(mark, "unknown", "notAJoint") && mark.from < item.to && mark.to > item.from);

/** Words that name a joint, for a line that could not be read: "OA rt knee". */
export function isAboutJoints(phrase: JointPhrase, tokens: readonly Token[], text: string): boolean {
  const from = phrase.items[0]!.from;
  const to = phrase.items[phrase.items.length - 1]!.to;
  const marks = marksOf(tokens, text, from, to);
  if (marks.some((mark) => is(mark, "notAJoint"))) return false;
  // "Scar over knee, wax rt ear" in one piece, or "hands dry, eyes red", is not only a joint.
  const isOfCns = ({ meaning }: Item) => meaning.kind === "topic" && meaning.topic.systems[0] === "cns";
  const names = phrase.items.filter((item) => isKind(item, "finding", "topic", "otherBody") && !isOfCns(item));
  if (names.some((item) => isNotUnderstood(item, marks))) return false;
  const places = marks.flatMap((mark) => (mark.kind === "place" ? [mark.place] : []));
  if (places.some((place) => !place.isWeak) || marks.some((mark) => is(mark, "anyJoint"))) return true;
  const within = tokens.slice(0, to);
  for (let at = from; at < to; at += 1) {
    const topic = topicBook().find(within, at);
    if (topic && (places.length > 0 || tokens[at]!.key.startsWith("para") || tokens[at]!.key === "spinal")) return true;
  }
  const isOnlyHere = (tick: JointTick) =>
    ["curve", "tests"].includes(tick.field) || ["Leg shorter", "Trigger finger"].includes(tick.value);
  if (marks.some((mark) => mark.kind === "tick" && isOnlyHere(mark.tick))) return true;
  // "Hands dry, tender RIF": a hand is named, and so is something else.
  if (marks.some((mark) => is(mark, "unknown"))) return false;
  return places.length > 0 && places.every((place) => place.id !== "neck") && marks.some((mark) => is(mark, "movement", "direction") || (mark.kind === "tick" && !mark.tick.isShared));
}
