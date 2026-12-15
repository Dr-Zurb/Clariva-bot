/**
 * "How long" in a typed complaint, in English and Hindi.
 *
 * Doctors type the time next to the complaint: "fever x 3 days", "2-3 din se
 * bukhar", "knee pain since childhood". The time belongs in the Duration box,
 * so this file finds it, writes it in one tidy form, and hands back the rest
 * of the line untouched as the title.
 *
 * Two rules keep it safe:
 *  - Only the time is ever cut. No other word is changed, moved or dropped.
 *  - A time that does not say how long the complaint has been there stays in
 *    the title: "3 months pregnant", "pain 2 hours after food", "fever every 2
 *    days", "surgery 2 months back".
 *
 * No network and no model: the same line always gives the same answer.
 */

import { formatComplaintDisplayName } from "@/lib/cockpit/complaint-display";
import type { DurationUnit } from "@/lib/cockpit/complaint-duration";

/** One time found in a line. `start`/`end` cover the words to cut. */
export interface ComplaintTime {
  start: number;
  end: number;
  /** Tidy form for the Duration box: "3 days", "2-3 weeks", "Since morning". */
  label: string;
}

export interface ComplaintTitleAndDuration {
  /** The typed words without the time. */
  title: string;
  duration: string | null;
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

/** Letters a word can contain: English, and Hindi in its own script. */
const LETTER = "a-z\\u0900-\\u097F";
const NOT_LETTER_NEXT = `(?![${LETTER}])`;

const UNIT_WORDS: Record<DurationUnit, string> = {
  hour: "h hr hrs hour hours ghanta ghante ghanto घंटा घंटे घंटों",
  day: "d day days din dino dinon दिन दिनों",
  week: "w wk wks week weeks hafta hafte haftey hafto हफ्ता हफ्ते हफ़्ता हफ़्ते सप्ताह",
  month:
    "mo mos mth mths mnth mnths month months mahina mahine mahino mahene महीना महीने महीनों माह",
  year: "y yr yrs year years saal sal saalo साल सालों वर्ष",
};

const UNIT_BY_WORD = new Map<string, DurationUnit>(
  (Object.keys(UNIT_WORDS) as DurationUnit[]).flatMap((unit) =>
    UNIT_WORDS[unit].split(" ").map((word) => [word, unit] as const),
  ),
);

const NUMBER_BY_WORD: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10,
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  chhe: 6, che: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10,
  pandrah: 15, bees: 20, dedh: 1.5, dhai: 2.5,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "सात": 7,
  "आठ": 8, "नौ": 9, "दस": 10, "डेढ़": 1.5, "ढाई": 2.5,
};

/** Number words that are also ordinary English; only trusted before a Hindi unit. */
const ONLY_WITH_HINDI_UNIT = /^(?:sat|tin|che|das|do|ath)$/;
const HINDI_UNIT = /^(?:gha|din|haf|mah|sa|[ऀ-ॿ])/;

function oneOf(words: string[]): string {
  return words.sort((a, b) => b.length - a.length).join("|");
}

const UNIT = oneOf(Array.from(UNIT_BY_WORD.keys()));
const NUMBER_WORD = oneOf(Object.keys(NUMBER_BY_WORD));
const HALF_AFTER = "(?:and|&)\\s+(?:a\\s+)?half";
const NUMBER =
  `(?:(?:\\d{1,2}|one|two|three|four|five)\\s+${HALF_AFTER}` +
  `|saa?dhe\\s+(?:\\d{1,2}|${NUMBER_WORD})` +
  `|\\d{1,3}(?:\\.\\d{1,2}|\\s?½|\\s1\\/2)?|½|${NUMBER_WORD})`;
const RANGE_JOIN = "(?:\\s*(?:-|–|—)\\s*|\\s+(?:to|se|or|ya|से|या)\\s+|\\s+)";
const AMOUNT =
  `(?:${NUMBER}(?:${RANGE_JOIN}${NUMBER})?\\+?` +
  "|few|several|many|some|couple of|kai|kuch|कई|कुछ|half an?)";

/** "2 days back pain" is back pain for 2 days, not "2 days ago, pain". */
const THE_BODY_PART_BACK =
  "(?!\\s*-?\\s*(?:pain|ache|aching|dard|side|sprain|spasm|stiff|injur|muscle|problem|swell|itch|rash|catch|strain|bone|discomfort|burn|is|and|region|area|ka|ke|ki|me|mein)(?![a-z])|\\s*(?:pain|ach|stiff|swell|spasm|injur))";

/** "since 3 days", "x3d", "more than 5 days", "3 din se", "2 weeks back". */
const TIME_RE = new RegExp(
  "(^|[\\s,(\\-–.])" + // 1: what comes before
    "((?:(?:since|for|from|x|×|~|=|past|last|pichh?le|पिछले|the)\\s*)*)" + // 2: lead
    "(more than|less than|over|about|around|approx\\.?|almost|nearly|lagbhag|kareeb|>|<)?\\s*" + // 3
    `(${AMOUNT})\\s*` + // 4
    `(${UNIT})${NOT_LETTER_NEXT}\\.?\\)?` + // 5
    `(\\s*(?:ago|back${THE_BODY_PART_BACK}|pehle|pahle|पहले|before(?=\\s*(?:$|[,;.])))${NOT_LETTER_NEXT})?` + // 6
    `(\\s*(?:se|से)${NOT_LETTER_NEXT})?`, // 7
  "gi",
);

const WEEKDAY =
  "(?:mon|tues|wednes|thurs|fri|satur|sun)day|somvar|mangalvar|budhvar|guruvar|shukravar|shanivar|ravivar|itvar";
const MONTH_NAME =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

/** "since morning", "since last night", "from childhood", "since 5th dec". */
const SINCE_ENGLISH_RE = new RegExp(
  "(^|[^a-z])(?:since|from)\\s+(?:the\\s+)?(" +
    "(?:(?:today|yesterday|this|last)\\s+)?(?:morning|evening|afternoon|night)" +
    "|(?:today|yesterday)(?:\\s+\\d{1,2}(?::\\d\\d)?\\s*(?:am|pm))?" +
    "|\\d{1,2}(?::\\d\\d)?\\s*(?:am|pm)(?:\\s+(?:today|yesterday))?" +
    "|childhood|birth|a long time|long time|long|some ?time|last (?:week|month|year)" +
    `|(?:last )?(?:${WEEKDAY})` +
    `|\\d{1,2}(?:st|nd|rd|th)? (?:${MONTH_NAME})` +
    `|(?:${MONTH_NAME})(?: (?:19|20)\\d\\d)?` +
    "|(?:19|20)\\d\\d|diwali|holi)(?![a-z])",
  "i",
);

/** "kal se", "aaj subah se", "bachpan se", "कल से". */
const SINCE_HINDI_RE = new RegExp(
  `(^|[^${LETTER}])(` +
    "kal raat|aaj subah|kal subah|kal shaam|kal|parson?|aaj|subah|shaam|raat|bachpan|janam|janm" +
    "|kaa?fi (?:time|din|samay)|bahut (?:din|time|samay)" +
    "|कल रात|आज सुबह|कल सुबह|कल शाम|कल|परसों|आज|सुबह|शाम|रात|बचपन|जन्म|काफी दिन|काफी समय|बहुत दिन" +
    `|${WEEKDAY})\\s+(?:se|से)${NOT_LETTER_NEXT}`,
  "i",
);

const SINCE_HINDI_IN_ENGLISH: Record<string, string> = {
  "kal raat": "last night", "कल रात": "last night",
  "aaj subah": "this morning", "आज सुबह": "this morning",
  "kal subah": "yesterday morning", "कल सुबह": "yesterday morning",
  "kal shaam": "yesterday evening", "कल शाम": "yesterday evening",
  kal: "yesterday", "कल": "yesterday",
  parso: "day before yesterday", parson: "day before yesterday", "परसों": "day before yesterday",
  aaj: "today", "आज": "today",
  subah: "morning", "सुबह": "morning",
  shaam: "evening", "शाम": "evening",
  raat: "night", "रात": "night",
  bachpan: "childhood", "बचपन": "childhood",
  janam: "birth", janm: "birth", "जन्म": "birth",
  "काफी दिन": "a long time", "काफी समय": "a long time", "बहुत दिन": "a long time",
};

/** A bare day word only counts at the very start or end: "headache today". */
const DAY_WORD_RE = /^(today|yesterday)(?=[\s,;])|(?:^|[\s,;(])(today|yesterday|overnight)\)?\.?$/i;

// ---------------------------------------------------------------------------
// When a time is NOT "how long"
// ---------------------------------------------------------------------------

/** "4 year old", "2 hours after food", "3 days a week", "5 months pregnant". */
const NOT_HOW_LONG_AFTER =
  /^\s*(?:after|before|old|of\s+(?:age|pregnan|gest)|pregnan|gestation|amenorr|post|baad|pehle|pahle|ke baad|sleep|child|baby|boy|girl|male|female|a\s+(?:week|day|month)|per(?![a-z])|every|each|apart|gap|walk|\/\s*(?:day|week))/i;
/** …but "x 3 days after fall" still says how long. */
const AFTER_AN_EVENT = /^\s*(?:after|before|post|ke baad|baad)(?![a-z])/i;
/** "a day", "per day" — the "day" here is not "day 2". */
const PER_DAY_BEFORE = /(?:(?:^|[^a-z])(?:an?|per|one|each)\s+|\/\s*)day\s*$/i;
/** "child 3 years", "male 45 years" — an age. */
const AGE_BEFORE =
  /(?:^|[^a-z])(?:child|boy|girl|baby|infant|kid|male|female|man|woman|bachcha|bachchi|bacha|bachi)\s*,?\s*$/i;
/** "every 2 days", "in 3 days", "grade 2", "aged 5 years". */
const NOT_HOW_LONG_BEFORE =
  /(?:^|[^a-z])(?:every|after|har|post|before|within|next|by|day|baby|grade|walk(?:ing)?|aged?|baad|in)\s*$/i;
/** "2 days har hafte" — a repeat, not a length. */
const REPEATS_AFTER = /^\W*(?:\w+\W+)?(?:every|each|har)(?![a-z])/i;
const PREGNANCY = /pregnan|(?:^|[^a-z])(?:anc|pog)(?![a-z])|(?:^|[^a-z])g\d\s*p\d|gestation|amenorr|garbh/i;
/** "surgery 2 months back" dates the surgery, not the complaint. */
const DATED_EVENT =
  /(?:^|[^a-z])(?:surgery|operation|operated|delivery|lscs|lmp|stopped|stop|vaccin\w*|abortion|transfusion)(?![a-z])/i;
/** "type 2 3 years" — the first number belongs to the word before it. */
const NUMBERED_WORD_BEFORE = /(?:^|[^a-z])(?:type|grade|stage|class|no\.?|number|temp(?:erature)?|fever|bukhar)\s*$/i;
/** "increased since 3 days" — the second time is about the change. */
const CHANGE_BEFORE =
  /(?:^|[^a-z])(?:more|worse|worsen\w*|increas\w*|aggravat\w*|badh\w*|zyada|jyada|again|with|and|now|severe)(?![a-z])[^,]{0,16}$/i;
const GOT_WORSE =
  /[,;]?\s*(?:(?:but |and )?(?:more|worse|worsen\w*|increas\w*|aggravat\w*|severe|badh \w+|zyada|jyada))\s*$/i;

// ---------------------------------------------------------------------------
// Reading one time
// ---------------------------------------------------------------------------

/** Hindi digits as ordinary digits. Same length, so positions still line up. */
function withPlainDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) =>
    String(d.charCodeAt(0) - 0x0966),
  );
}

function numberValue(raw: string): number {
  const text = raw.trim().toLowerCase();
  const andHalf = new RegExp(`^(\\S+)\\s+${HALF_AFTER}$`).exec(text);
  if (andHalf) return numberValue(andHalf[1]!) + 0.5;
  const sadhe = /^saa?dhe\s+(.+)$/.exec(text);
  if (sadhe) return numberValue(sadhe[1]!) + 0.5;
  if (text === "½") return 0.5;
  const digitsHalf = /^(\d+)(?:\s?½|\s1\/2)$/.exec(text);
  if (digitsHalf) return Number(digitsHalf[1]) + 0.5;
  return NUMBER_BY_WORD[text] ?? Number(text);
}

const RANGE_RE = new RegExp(
  `^(${NUMBER})(${RANGE_JOIN})(${NUMBER})(\\+?)$`,
  "i",
);

/** Amounts without a number. */
const LOOSE_AMOUNT: Record<string, string> = {
  few: "Few", kuch: "Few", "कुछ": "Few",
  several: "Several", kai: "Several", "कई": "Several",
  many: "Many", some: "Some", "couple of": "2",
};

/**
 * Number part of a time. `skip` is how many leading characters turned out not
 * to belong to it: in "fever 102 3 days" the time is only "3 days".
 */
function readAmount(
  raw: string,
  textBefore: string,
  hindiUnit: boolean,
): { text: string; plural: boolean; skip: number } | null {
  const amount = raw.trim().toLowerCase();
  const loose = LOOSE_AMOUNT[amount];
  if (loose) return { text: loose, plural: true, skip: 0 };

  const range = RANGE_RE.exec(amount);
  if (range) {
    const [, first, join, second, plus] = range;
    const from = numberValue(first!);
    const to = numberValue(second!);
    const justSpace = /^\s+$/.test(join!);
    const bothDigits = /^\d/.test(first!) && /^\d/.test(second!);
    // "2 3 days" and "10 12 din" are how people type a range; "102 3 days" and
    // "type 2 3 years" are not.
    const believable =
      !justSpace ||
      !bothDigits ||
      ((hindiUnit ? to <= from * 2 : to - from === 1 && to <= 10) &&
        !NUMBERED_WORD_BEFORE.test(textBefore));
    if (from < to && believable) {
      return { text: `${from}-${to}${plus}`, plural: true, skip: 0 };
    }
    return {
      text: `${to}${plus}`,
      plural: to !== 1 || Boolean(plus),
      skip: first!.length + join!.length,
    };
  }

  const plus = amount.endsWith("+");
  const value = numberValue(amount.replace(/\+$/, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return { text: `${value}${plus ? "+" : ""}`, plural: value !== 1 || plus, skip: 0 };
}

/** A few days or hours is never how far along a pregnancy is. */
function isShortTime(amount: string, unit: DurationUnit): boolean {
  if (unit !== "day" && unit !== "hour") return false;
  const last = amount.split(/[^0-9a-z.]+/).filter(Boolean).pop() ?? "";
  return numberValue(last) <= 14;
}

const ABOUT_WORD: Record<string, string> = {
  ">": "More than",
  "<": "Less than",
  approx: "About",
  "approx.": "About",
  lagbhag: "About",
  kareeb: "About",
};

function readTimeMatch(line: string, match: RegExpMatchArray): ComplaintTime | null {
  const index = match.index ?? 0;
  const leadStart = index + match[1]!.length;
  let start = leadStart;
  const end = index + match[0].length;
  const before = line.slice(0, start);
  const after = line.slice(end);
  const lead = match[2] ?? "";
  const about = (match[3] ?? "").toLowerCase();
  const amountRaw = match[4]!;
  const unitWord = match[5]!.toLowerCase();
  const unit = UNIT_BY_WORD.get(unitWord);
  const ago = (match[6] ?? "").trim().toLowerCase();
  const saysSince = Boolean(match[7]);
  if (!unit) return null;

  const amount = amountRaw.trim().toLowerCase();
  const strict =
    saysSince ||
    /(?:^|[^a-z])(?:since|for|from|x|past|last|pichh?le)(?![a-z])|×|पिछले/i.test(lead);

  if (
    NOT_HOW_LONG_AFTER.test(after) &&
    !(strict && unit !== "hour" && AFTER_AN_EVENT.test(after))
  ) {
    return null;
  }
  if (NOT_HOW_LONG_BEFORE.test(before) && !PER_DAY_BEFORE.test(before) && !strict) {
    return null;
  }
  if ((unit === "year" || unit === "month") && AGE_BEFORE.test(before) && !strict) {
    return null;
  }
  if (
    PREGNANCY.test(line) &&
    !saysSince &&
    !/(?:^|[^a-z])(?:since|x|for)(?![a-z])|×/i.test(lead) &&
    !isShortTime(amount, unit)
  ) {
    return null;
  }
  if (REPEATS_AFTER.test(after)) return null;
  // "a day" alone is "twice a day"; it needs "for" or "since".
  if (/^an?$/.test(amount) && !/since|for|last|past/i.test(lead)) return null;
  // Single letters need a real number: "3 d", never "two d".
  if (/^[dhwy]$/.test(unitWord) && !/\d/.test(amount)) return null;
  if (ONLY_WITH_HINDI_UNIT.test(amount) && !HINDI_UNIT.test(unitWord)) return null;
  if (ago && DATED_EVENT.test(before)) return null;
  // "fall 3 days ago, pain in wrist" tells a story in order. Cutting the time
  // out of the middle would change it, so the line stays as typed.
  if (ago && /[^\s,;.]/.test(after) && /[^\s,;.]/.test(before)) return null;

  let label: string;
  if (/^half an?$/.test(amount)) {
    label = unit === "hour" ? "Half an hour" : `Half a ${unit}`;
  } else {
    const read = readAmount(amountRaw, before + lead, HINDI_UNIT.test(unitWord));
    if (!read) return null;
    if (read.skip > 0) {
      // The first number stays in the title.
      start = line.indexOf(amountRaw, leadStart) + read.skip;
    }
    label = `${read.text} ${unit}${read.plural ? "s" : ""}`;
  }

  if (about) {
    const word = ABOUT_WORD[about] ?? formatComplaintDisplayName(about);
    label = `${word} ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  }
  if (ago) label += ago === "ago" ? " ago" : " back";
  return { start, end, label };
}

/** Every "how long" in the line, in order. */
export function findComplaintTimes(rawLine: string): ComplaintTime[] {
  const line = withPlainDigits(rawLine);
  const times: ComplaintTime[] = [];

  for (const match of Array.from(line.matchAll(TIME_RE))) {
    const time = readTimeMatch(line, match);
    if (time) times.push(time);
  }

  const overlaps = (start: number, end: number) =>
    times.some((time) => time.start < end && time.end > start);

  const english = SINCE_ENGLISH_RE.exec(line);
  if (english) {
    const start = english.index + english[1]!.length;
    const end = english.index + english[0].length;
    if (!overlaps(start, end)) {
      const words = english[2]!.toLowerCase().replace(/\s+/g, " ");
      const label = /^(?:a )?long(?: time)?$/.test(words)
        ? "a long time"
        : words.replace(/^sometime$/, "some time");
      times.push({ start, end, label: `Since ${label}` });
    }
  }

  const hindi = SINCE_HINDI_RE.exec(line);
  if (hindi) {
    const start = hindi.index + hindi[1]!.length;
    const end = hindi.index + hindi[0].length;
    if (!overlaps(start, end)) {
      const words = hindi[2]!.toLowerCase().replace(/\s+/g, " ");
      const label = /^(?:kaa?fi|bahut) /.test(words)
        ? "a long time"
        : (SINCE_HINDI_IN_ENGLISH[words] ?? words);
      times.push({ start, end, label: `Since ${label}` });
    }
  }

  if (times.length === 0) {
    const dayWord = DAY_WORD_RE.exec(line);
    if (dayWord) {
      const word = (dayWord[1] ?? dayWord[2])!;
      const start = dayWord.index + dayWord[0].toLowerCase().indexOf(word.toLowerCase());
      times.push({
        start,
        end: dayWord.index + dayWord[0].length,
        label: formatComplaintDisplayName(word.toLowerCase()),
      });
    }
  }

  return joinCompoundTimes(line, times.sort((a, b) => a.start - b.start));
}

const BIGGEST_FIRST: readonly DurationUnit[] = ["year", "month", "week", "day", "hour"];

/** "2 years 3 months" is one length, not two. */
function joinCompoundTimes(line: string, times: ComplaintTime[]): ComplaintTime[] {
  const out: ComplaintTime[] = [];
  const size = (label: string) =>
    BIGGEST_FIRST.findIndex((unit) => new RegExp(`^\\d+ ${unit}s?$`).test(label));
  for (const time of times) {
    const last = out[out.length - 1];
    if (last && /^\s*(?:and|&)?\s*$/i.test(line.slice(last.end, time.start))) {
      const bigger = size(last.label);
      const smaller = size(time.label);
      if (bigger >= 0 && smaller > bigger) {
        out[out.length - 1] = {
          start: last.start,
          end: time.end,
          label: `${last.label} ${time.label}`,
        };
        continue;
      }
    }
    out.push(time);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Taking the time out of the title
// ---------------------------------------------------------------------------

/** Close the hole a removed time leaves: "fever, (3 days), chills" → "fever, chills". */
function closeGap(before: string, after: string): string {
  const joined = `${before} ${/^\s*$/.test(before) ? after.replace(/^\s*of\s+/i, "") : after}`;
  let text = joined
    .replace(/\(\s*\)/g, " ")
    .replace(/([,;])\s*(?=[,;])/g, "")
    .replace(/\s+\.(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,;.)])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/^[\s,;:.\-–)]+/, "")
    .replace(/[\s,;:\-–(]+$/, "")
    .replace(/(?:^|\s)(?:since|for|from|x|×)$/i, "")
    .trim();
  // An opening bracket whose closing half went with the time.
  if (text.includes("(") && !text.includes(")")) text = text.replace("(", "").replace(/\s+/g, " ").trim();
  return text;
}

/** The typed words, minus double spaces and a stray comma or full stop at either end. */
function asTitle(line: string): string {
  const tidy = line
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:.\-–]+/, "")
    .replace(/[\s,;:.\-–]+$/, "");
  return formatComplaintDisplayName(tidy || line);
}

/**
 * Split a typed complaint into its title and how long it has been there.
 *
 * The title keeps every other word exactly as typed. When the time cannot be
 * told apart safely (two different times, or nothing but a time), the line
 * stays whole and `duration` is null.
 */
export function takeComplaintDuration(line: string): ComplaintTitleAndDuration {
  const whole = { title: asTitle(line), duration: null };
  const times = findComplaintTimes(line);
  if (times.length === 0) return whole;

  // "knee pain 5 years, more since 1 week" — one story, keep it together.
  if (times.length === 2) {
    const [first, second] = times as [ComplaintTime, ComplaintTime];
    const between = line.slice(first.end, second.start);
    const worse = GOT_WORSE.exec(between);
    if (worse && !between.slice(0, worse.index).replace(/[\s,;]/g, "")) {
      const title = closeGap(line.slice(0, first.start), line.slice(second.end));
      if (title) {
        const since = /^since/i.test(second.label)
          ? second.label.toLowerCase()
          : `since ${second.label.replace(/ (?:back|ago)$/, "")}`;
        const change = worse[0].replace(/[,;]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
        return {
          title: formatComplaintDisplayName(title),
          duration: `${first.label}, ${change} ${since}`,
        };
      }
    }
  }

  let time: ComplaintTime | undefined = times.length === 1 ? times[0] : undefined;
  if (times.length > 1) {
    const aboutTheComplaint = times.filter(
      (candidate) => !CHANGE_BEFORE.test(line.slice(0, candidate.start)),
    );
    if (aboutTheComplaint.length === 1) time = aboutTheComplaint[0];
  }
  if (!time) return whole;

  const title = closeGap(line.slice(0, time.start), line.slice(time.end));
  if (!title) return whole;
  return { title: formatComplaintDisplayName(title), duration: time.label };
}

/**
 * Tidy form of text typed straight into the Duration box, or null when it is
 * not purely a time ("on and off since exams").
 */
export function readDurationText(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const times = findComplaintTimes(text);
  if (times.length !== 1) return null;
  const [time] = times as [ComplaintTime];
  const rest = `${text.slice(0, time.start)}${text.slice(time.end)}`;
  return rest.replace(/[\s,;.]/g, "") === "" ? time.label : null;
}

/** "2d" and "2 days" are the same time written in two ways. */
export function isSameDuration(a: string, b: string): boolean {
  const tidy = (text: string) => (readDurationText(text) ?? text).trim().toLowerCase();
  return tidy(a) === tidy(b);
}

/**
 * The complaint line as it is printed: the typed title, then how long.
 * "Fever × 3 days", "Fever since morning", "Cough with blood, 2 days back".
 */
export function formatTitleWithDuration(
  title: string,
  duration: string | null | undefined,
): string {
  const name = title.trim();
  const saved = (duration ?? "").trim();
  // The quick pick "2d" is printed as "2 days".
  const time = readDurationText(saved) ?? saved;
  if (!time) return name;
  if (!name) return time;
  const inTitle = takeComplaintDuration(name).duration;
  if (inTitle && isSameDuration(inTitle, time)) return name;
  const lower = `${time.charAt(0).toLowerCase()}${time.slice(1)}`;
  if (/(?:ago|back)$/i.test(time)) return `${name}, ${lower}`;
  if (
    /^(?:\d|few |several |many |some |half |about |around |almost |nearly |over |more than |less than )/i.test(
      time,
    )
  ) {
    return `${name} × ${lower}`;
  }
  // Not "Pain, worse on walking since morning": only the pain is since morning.
  const follows = /^(?:since|from|today|yesterday|overnight)/i.test(time) && !name.includes(",");
  if (follows) return `${name} ${lower}`;
  // ">1mo" and other quick picks, or the doctor's own words.
  return /^[<>]/.test(time) ? `${name} × ${time}` : `${name} (${lower})`;
}
