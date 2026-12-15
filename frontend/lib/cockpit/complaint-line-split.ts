/**
 * One typed line, one or more complaints.
 *
 * "fever, cough, cold 3 days" is three complaints, so it becomes three cards,
 * each with the 3 days. "pain and swelling in left knee" is one complaint, so
 * it stays one card. A part that only says more about the complaint before it
 * stays with that one: "fever, chills, headache" is "Fever, chills" and
 * "Headache".
 *
 * The line is split only when every complaint in it is clear. If even one part
 * is not, the whole line stays together as one card, exactly as typed: an
 * odd-looking card is easy to fix, a wrongly split one is not.
 */

import type { ComplaintCategory } from "@/types/prescription";
import { formatComplaintDisplayName } from "@/lib/cockpit/complaint-display";
import {
  bodyPartPosition,
  isPlainListName,
  plainWordsOf,
  readDetailWords,
  understandComplaint,
} from "@/lib/cockpit/complaint-meaning";
import { namingWordsOf } from "@/lib/cockpit/complaint-own-words";
import {
  findComplaintTimes,
  takeComplaintDuration,
  type ComplaintTitleAndDuration,
} from "@/lib/cockpit/complaint-time-text";

/** A part like this says more about the part before it. */
const SAYS_MORE =
  /^(?:wors\w*|aggravat\w*|better|relie\w*|radiat\w*|spread\w*|with|without|on|off|at|in(?![ -]?grow)|after|before|during|no|not|nil|since|due|because|while|when|only|mostly|mainly|especially|(?:more|less|(?:in|de)creas\w*) (?:on|at|in|with|by|while|when|after|during|since))(?![a-z])/i;
/** "ulti ke baad aaram" */
const ENDS_BETTER = /(?:^|\s)better$/i;
/** These start the same way, but they are complaints: "no appetite". */
const NO_AS_COMPLAINT =
  /^(?:no|not) (?:appetite|sleep\w*|motions?|stools?|urine|energy|passing|able|eating|hearing|taste|smell)(?![a-z])/i;
/** Not clear what these belong to. */
const UNCLEAR_START = /^(?:also|but|then)(?![a-z])/i;

/** Typed after such a complaint, these are part of it: "fever, chills". */
const PART_OF: Partial<Record<ComplaintCategory, string>> = {
  fever: "chills rigors shivering",
  cough: "sputum blood",
  git: "blood mucus bile",
  urinary: "frequency urgency hesitancy dribbling blood",
  gynae: "clots spotting",
  eye: "watering discharge",
};

/** They need a body part to mean something: "pain" in "pain and swelling in left knee". */
const FEELINGS =
  "pain ache swelling burning discharge lump redness stiffness numbness tingling bleeding cramps itching";
/** All over, or in one place: "weakness and numbness in left leg". */
const FEELINGS_OR_GENERAL = "weakness rash heaviness";
/** A swelling or an itch typed next to these is somewhere else. */
const NOT_A_PLACE = /(?:^|[^a-z])(?:headache|migraine|body ache)(?![a-z])/;

const WITH_SOMETHING = /(?:^|[^a-z])(?:with|associated|along|ke saa?th)(?![a-z])/i;
const STARTS_WITH_NO = /^(?:no|not|without|nil)(?![a-z])/i;

/** One part of the line, and what it can be. */
interface Part {
  text: string;
  category: ComplaintCategory;
  /** Its words that could name a complaint, in plain English. */
  names: string[];
  /** A complaint by itself. */
  known: boolean;
  /** A name from the complaint list. */
  listed: boolean;
  /** Only says more about another part: "worse at night", "severe", "3 days". */
  saysMore: boolean;
  timed: boolean;
  feelingOnly: boolean;
  feelingOrGeneral: boolean;
  place: "none" | "inside" | "last";
}

function areAll(names: readonly string[], list: string): boolean {
  const allowed = plainWordsOf(list);
  return names.length > 0 && names.every((name) => allowed.includes(name));
}

function readPart(text: string): Part {
  const { title, duration } = takeComplaintDuration(text);
  const { listName, category, english } = understandComplaint(title);
  const details = readDetailWords(title);
  const names = plainWordsOf(namingWordsOf(details).join(" "));
  const listed = listName !== null;
  const saysMore =
    !NO_AS_COMPLAINT.test(details) &&
    (SAYS_MORE.test(title) ||
      ENDS_BETTER.test(details) ||
      // "raat ko zyada" says more, "raat ko khansi" is a complaint.
      (!listed && (english === "" || names.length === 0 || SAYS_MORE.test(details))));
  return {
    text,
    category,
    names,
    known: !saysMore && !UNCLEAR_START.test(text) && (listed || category !== "default"),
    listed,
    saysMore,
    timed: duration !== null,
    // "white discharge" is a complaint by itself.
    feelingOnly: category !== "gynae" && areAll(names, FEELINGS),
    feelingOrGeneral: areAll(names, FEELINGS_OR_GENERAL),
    place: NOT_A_PLACE.test(english) ? "none" : bodyPartPosition(title),
  };
}

/** Parts that go on one card, and where they are in the line. */
interface Group {
  parts: Part[];
  start: number;
  end: number;
}

/** The part that names the complaint. */
function mainOf(parts: Part[]): Part {
  return parts.find(({ saysMore }) => !saysMore) ?? parts[0]!;
}

/**
 * Could this feeling be at the body part of the other one? In "left knee pain,
 * swelling" it is the knee that is swollen; in "leg pain, itching" it is not
 * the leg that itches.
 */
function sharesPlace(feeling: Part, other: Part): boolean {
  const isItch = areAll(feeling.names, "itching");
  return feeling.feelingOnly && other.place !== "none" && !(isItch && other.category === "pain");
}

/** Does this part belong on the card of the parts before it? */
function staysWith(part: Part, before: Part[]): boolean {
  const main = mainOf(before);
  if (part.saysMore || main.saysMore) return true;
  if (areAll(part.names, PART_OF[main.category] ?? "")) return true;
  // "fever, temp 102"
  if (part.names.length === 0 && part.category === main.category) return true;
  // "knee pain 3 days, swelling 1 day"
  if (part.timed && before.some(({ timed }) => timed)) return false;
  if (part.feelingOnly) return before.some((one) => sharesPlace(part, one));
  // "pain, swelling in left knee"
  return before.every((one) => one.saysMore || sharesPlace(one, part));
}

/** In a list of symptoms every comma starts a new one, unless it only says more. */
function staysWithSymptom(part: Part): boolean {
  // "burning" describes a pain, but here it is a symptom like the others.
  return part.saysMore && !areAll(plainWordsOf(part.text), FEELINGS);
}

/** The line cut at its commas, with the parts that belong together in one group. */
function groupsOf(line: string, stays: (part: Part, before: Part[]) => boolean): Group[] {
  // A plus joins two complaints ("fever + cough"), but not in "pain ++" or "10+ days".
  const marked = line.replace(/([a-z)\s])\+(?=\s*[a-z])/gi, "$1,");
  const groups: Group[] = [];
  const re = /[^,;\n]+/g;
  for (let match = re.exec(marked); match; match = re.exec(marked)) {
    const text = match[0].trim();
    if (!text) continue;
    const part = readPart(text);
    const end = match.index + match[0].length;
    const last = groups[groups.length - 1];
    if (last && stays(part, last.parts)) {
      last.parts.push(part);
      last.end = end;
    } else {
      groups.push({ parts: [part], start: match.index, end });
    }
  }
  return groups;
}

/** One part for the whole group: "numbness, left leg" is at the leg. */
function asOnePart({ parts }: Group): Part {
  const main = mainOf(parts);
  const saidLater = main.place === "none" && parts.some(({ place }) => place !== "none");
  return saidLater ? { ...main, place: "last" } : main;
}

/**
 * Can these stand as separate complaints? `strict` is for weaker joins ("and",
 * "/"), where each must be a name from the complaint list.
 */
function standAlone(parts: Part[], strict: boolean): boolean {
  if (parts.length < 2) return false;
  if (!parts.every((part) => part.known && (!strict || part.listed))) return false;
  if (strict && parts.some((part) => part.feelingOnly)) return false;
  // "pain, fever, swelling in left knee": it is not clear whose place that is.
  return !parts.some((part, i) =>
    parts
      .slice(i + 1)
      .some(
        (later) =>
          sharesPlace(part, later) || (part.feelingOrGeneral && later.place === "last"),
      ),
  );
}

function clean(texts: string[]): string[] {
  return texts.map((text) => text.trim()).filter(Boolean);
}

/** Everything after this is a list of symptoms that belong to one complaint. */
const LIST_OF_ASSOCIATED = /(?:^|\s)(?:also\s+)?(?:associated (?:with|by)|along ?with|a\/w)(?![a-z])/i;

function splitAtAnd(line: string): string[] | null {
  // "cough and cold" is one name in the complaint list.
  if (isPlainListName(takeComplaintDuration(line).title)) return null;
  // "nausea/vomiting" is two, "back pain h/o fall" is one.
  const texts = clean(
    line
      .replace(/([a-z]{3})\s*\/\s*(?=[a-z]{3})/gi, "$1 and ")
      .split(/\s+(?:and|aur|और)\s+|\s*&\s*/i),
  );
  const [first = ""] = texts;
  if (WITH_SOMETHING.test(first)) return null;
  // "cough, no fever and cold": the cold is denied too.
  const beforeAnd = first.slice(first.search(/[^,;]*$/)).trim();
  if (STARTS_WITH_NO.test(beforeAnd) && !NO_AS_COMPLAINT.test(beforeAnd)) return null;
  const parts = texts.map(readPart);
  // "fever, chills and rigors"
  if (parts.slice(1).some((part) => staysWith(part, [parts[0]!]))) return null;
  // "rash over face and arms, red, itchy": "arms" is not a complaint.
  const upToComma = texts.map((text) => readPart(text.split(/[,;]/)[0]!));
  return standAlone(parts, true) && standAlone(upToComma, true) ? texts : null;
}

/** "fever 3 days cough 2 days" */
function splitAtTimes(line: string): string[] | null {
  const times = findComplaintTimes(line);
  if (times.length < 2) return null;
  const ends = times.map((time, i) => (i === times.length - 1 ? line.length : time.end));
  const texts = clean(ends.map((end, i) => line.slice(i === 0 ? 0 : ends[i - 1]!, end))).map(
    (text) => text.replace(/^(?:(?:and|aur)\s+|[&,;]\s*)/i, ""),
  );
  return standAlone(texts.map(readPart), true) ? texts : null;
}

function splitParts(line: string): string[] {
  // "cough, headache associated with nausea, vomiting" is two complaints.
  const list = LIST_OF_ASSOCIATED.exec(line);
  if (list) {
    if (list.index === 0) return [line];
    const parts = splitParts(line.slice(0, list.index));
    const last = parts.pop() ?? "";
    return [...parts, `${last}${line.slice(list.index)}`];
  }

  const groups = groupsOf(line, staysWith);
  if (standAlone(groups.map(asOnePart), false)) {
    return groups.flatMap(({ start, end }) => splitParts(line.slice(start, end).trim()));
  }
  return splitAtAnd(line) ?? splitAtTimes(line) ?? [line];
}

/** "nausea, photophobia and vomiting", typed in the associated symptoms box. */
function splitSymptoms(line: string): string[] {
  const texts = groupsOf(line, staysWithSymptom).map(({ start, end }) =>
    line.slice(start, end).trim(),
  );
  return texts.length > 1 ? texts.flatMap((text) => splitAtAnd(text) ?? [text]) : splitParts(line);
}

/** Words that tie a line together, so it is not just names in a row. */
const JOINED_WORDS =
  /(?:^|[^a-z])(?:with|and|in|on|of|at|to|from|after|me|mein|ka|ki|ke|no|not|nahi)(?![a-z])|[,;/]/i;

/** "left side" stays one word while the row is being read. */
const SIDE_PHRASE = /(left|right|both) (sides?|sided|taraf)(?![a-z])/gi;

/** One name on its own: not a bare feeling, and no side without a body part. */
function isOneName(text: string): boolean {
  if (!isPlainListName(text) || readPart(text).feelingOnly) return false;
  return understandComplaint(text).side === null || bodyPartPosition(text) !== "none";
}

/** "fever cough cold": nothing but names from the complaint list, in a row. */
function namesInARow(title: string): string[] | null {
  const words = title.replace(SIDE_PHRASE, "$1_$2").split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 8 || JOINED_WORDS.test(title)) return null;
  if (isPlainListName(title)) return null;

  const take = (from: number): string[] | null => {
    if (from === words.length) return [];
    for (let count = 1; count <= 3 && from + count <= words.length; count += 1) {
      const name = words.slice(from, from + count).join(" ").replace(/_/g, " ");
      if (!isOneName(name)) continue;
      const rest = take(from + count);
      if (rest) return [name, ...rest];
    }
    return null;
  };

  const names = take(0);
  if (!names || names.length < 2) return null;
  // "cold feet pain": "cold" means something else once the next word is there.
  const apart = names.flatMap(plainWordsOf).join(" ");
  if (apart !== plainWordsOf(title).join(" ")) return null;
  // "fever. cough. cold": these dots only separate.
  const isDotted = names.slice(0, -1).every((name) => name.endsWith("."));
  return isDotted ? names.map((name) => name.replace(/\.$/, "")) : names;
}

/**
 * The complaints in a typed line, in the order they were typed.
 * `isAssociated`: the line was typed in the associated symptoms box.
 */
export function splitComplaintLine(
  line: string,
  { isAssociated = false }: { isAssociated?: boolean } = {},
): ComplaintTitleAndDuration[] {
  const texts = isAssociated ? splitSymptoms(line.trim()) : splitParts(line.trim());

  if (texts.length === 1) {
    const whole = takeComplaintDuration(line.trim());
    const names = namesInARow(whole.title);
    if (!names) return [whole];
    return names.map((name) => ({
      title: formatComplaintDisplayName(name),
      duration: whole.duration,
    }));
  }

  const complaints = texts.map(takeComplaintDuration);
  const last = complaints[complaints.length - 1]!;
  const [first] = complaints as [ComplaintTitleAndDuration];

  // One time at the very end or the very start is meant for all of them.
  if (last.duration && complaints.slice(0, -1).every((one) => !one.duration)) {
    return complaints.map((one) => ({ ...one, duration: last.duration }));
  }
  if (
    first.duration &&
    complaints.slice(1).every((one) => !one.duration) &&
    (findComplaintTimes(texts[0]!)[0]?.start ?? 99) <= 1
  ) {
    return complaints.map((one) => ({ ...one, duration: first.duration }));
  }
  return complaints;
}
