/**
 * What a typed complaint means.
 *
 * The title on the card is the doctor's own words and is never changed. This
 * file works out, behind the scenes, which complaint those words are, so the
 * right "More details" open: "pain in left leg", "left leg pain" and "baye
 * pair me dard" all open the leg pain details.
 *
 * It does not guess. A name from the complaint list is used only when every
 * word of that name was typed (in English or Hindi, small spelling slips
 * allowed). Otherwise it falls back to the kind of complaint, and if even that
 * is not clear, to the general details.
 *
 * Same words in, same answer out: no network, no model, nothing saved. The
 * card, the closed row and the printed line all ask here, so they agree.
 */

import type { ComplaintCategory } from "@/types/prescription";
import { COMPLAINT_CATALOG } from "@/lib/cockpit/complaint-catalog";
import {
  keepOwnWords,
  type NamedChoice,
  type OwnWords,
  type TitleReader,
  type WordOwner,
} from "@/lib/cockpit/complaint-own-words";
import {
  compileWordRows,
  DETAIL_ROWS,
  hindiInEnglishLetters,
  MEANING_ROWS,
  readWithRows,
  type CompiledRow,
} from "@/lib/cockpit/complaint-words";

export type ComplaintSide = "Left" | "Right" | "Both";

export interface ComplaintMeaning {
  /** The matching name in the complaint list ("Knee pain"), or null. */
  listName: string | null;
  category: ComplaintCategory;
  /** Set only when the title clearly says one side (or both). */
  side: ComplaintSide | null;
  /** The title in plain English. For matching only — never show or save it. */
  english: string;
}

// ---------------------------------------------------------------------------
// Plain English reading
// ---------------------------------------------------------------------------

const SYMPTOM =
  "(?:fever|cough|cold|chills|rigors|vomiting|nausea|chest pain|pain|bleeding|blood|loose motions?|loose stools?|diarrh?oea|radiation|rash|itching|swelling|headache|giddiness|breathlessness|sob|burning|sputum|phlegm|expectoration|discharge|wheez(?:e|ing)|sweating|weakness)";
const SYMPTOM_HINDI = "(?:bukha+r|kha+n?si|dard|ulti|dast|chakkar|khu[jz]li|sujan|jalan|balgam|kaff?|sputum|phlegm|fever|cough|pain)";

const SYMPTOM_LOOK =
  "(?:(?:severe|mild|high|much|significant|associated|active|fresh|yellow|yellowish|white|whitish|green|greenish|thick)\\s+)?";

/** "no fever", "without vomiting or fever": typed, but not what they came for. */
const DENIED_RE = new RegExp(
  `(^|[^a-z])(?:no|without|denies|denied|w ?/ ?o|not having|nil)\\s+(?:any\\s+|history of\\s+|h ?/ ?o\\s+)?${SYMPTOM_LOOK}${SYMPTOM}(?:\\s*(?:,|/|\\bor\\b|\\band\\b|&)\\s*(?:no\\s+)?${SYMPTOM})*(?![a-z])`,
  "gi",
);
/**
 * "bukhar nahi hai", "swelling absent". Not "neend nahi" (that IS the complaint)
 * or "bukhar nahi utar raha".
 */
const DENIED_AFTER_RE = new RegExp(
  `(^|[^a-z])(?:${SYMPTOM_HINDI}|${SYMPTOM})\\s+(?:nahi+n?|nai|nhi|absent)(?![a-z])(?!\\s+(?:utar|ja|ruk|rukh|the+k|thik|kam|chh?od|band|tut|toot))`,
  "gi",
);

/** "khansi bina balgam ke" */
const WITHOUT_HINDI_RE = new RegExp(
  `(^|[^a-z])(?:bina|bagair)\\s+(?:${SYMPTOM_HINDI}|${SYMPTOM})(?:\\s+ke)?(?![a-z])`,
  "gi",
);

let meaningRows: CompiledRow[] | null = null;
let detailRows: CompiledRow[] | null = null;

function toPlainEnglish(text: string): string {
  meaningRows ??= compileWordRows(MEANING_ROWS);
  const typed = hindiInEnglishLetters(text.toLowerCase())
    .replace(DENIED_RE, "$1 ")
    .replace(DENIED_AFTER_RE, "$1 ")
    .replace(WITHOUT_HINDI_RE, "$1 ");
  return flankWhenNoBodyPart(
    readWithRows(typed, meaningRows).replace(/\s+/g, " ").trim(),
  );
}

const BODY_PART_RE =
  /(?:^|[^a-z])(?:stomach|back|knee|shoulder|neck|hand|arm|forearm|elbow|wrist|finger|thumb|leg|thigh|ankle|heel|foot|toe|hip|limb|joint|calf|chest|breast|ear|eye|eyelid|nose|throat|tooth|mouth|jaw|face|bone|head|groin|flank|testis|testicle|skin|lip|tongue|cheek|scalp|body|muscle|kidney|\w+ache)s?(?![a-z])/;

/** "left side pain", "pain in right side": the flank, when nothing else is named. */
function flankWhenNoBodyPart(english: string): string {
  if (!english.includes("side") || BODY_PART_RE.test(english)) return english;
  return english
    .replace(/(^|[^a-z])sided? pain(?![a-z])/, "$1flank pain")
    .replace(
      /(^|[^a-z])(pain (?:(?:in|on|over) )?(?:the )?(?:(?:left|right|both) )?)sides?$/,
      "$1$2flank",
    );
}

const ACTIVITY =
  "walking|climbing (?:the )?stairs|bending|sitting|standing|lying down|eating|swallowing";
const DOING_RE = new RegExp(
  `(^|[^a-z])((?:worse|worsen\\w*|aggravat\\w*|increas\\w*|better|relie\\w*|improv\\w*|eases?|eased|less|decreas\\w*|reduc\\w*|not?|fine|ok)\\s+)?(?:on|while|when|during|with)\\s+(${ACTIVITY})(\\s+better)?(?![a-z])`,
  "gi",
);

/**
 * The title with only its detail words put into English ("raat ko" → "at
 * night", "lt" → "left"). Used to fill the detail boxes; every other word is
 * left as typed because some boxes keep the doctor's own words.
 */
export function readDetailWords(title: string): string {
  detailRows ??= compileWordRows(DETAIL_ROWS);
  return readWithRows(hindiInEnglishLetters(title), detailRows)
    .replace(
      DOING_RE,
      (match, edge: string, cue: string | undefined, activity: string, better) => {
        const eases =
          Boolean(better) ||
          (cue !== undefined && !/^(?:worse|aggravat|increas)/i.test(cue));
        return eases ? match : `${edge}worse on ${activity}`;
      },
    )
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// Matching the complaint list
// ---------------------------------------------------------------------------

const IGNORED_WORDS = new Set(
  (
    "a an the my his her of in on at to and with i is am are was have having has had " +
    "feel feeling felt get getting got since for from it its some little bit there been " +
    "or while when over around both left right side sided part parts region area portion " +
    "sath saath"
  ).split(" "),
);

/** Where the main complaint ends: "chest pain | radiating to left arm". */
const AFTER_MAIN_RE =
  /(?:^|[^a-z])(?:radiat\w*|going|goes|spread\w*|associated|along with)(?![a-z])/;

function stem(word: string): string {
  if (word.length > 4 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function wordsOf(english: string): string[] {
  return english
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !IGNORED_WORDS.has(word))
    .map(stem);
}

interface CatalogEntry {
  name: string;
  category: ComplaintCategory;
  words: string[];
}

let catalogEntries: CatalogEntry[] | null = null;
let catalogWords: Set<string> | null = null;

function loadCatalog(): CatalogEntry[] {
  if (catalogEntries) return catalogEntries;
  // The list goes through the same reading as the typed words, so "tummy",
  // "abdominal" and "pet" all meet at "stomach".
  catalogEntries = COMPLAINT_CATALOG.flatMap((row) =>
    [row.name, ...row.synonyms].map((phrase) => ({
      name: row.name,
      category: row.category,
      words: Array.from(new Set(wordsOf(toPlainEnglish(phrase)))),
    })),
  ).filter((entry) => entry.words.length > 0);
  catalogWords = new Set(catalogEntries.flatMap((entry) => entry.words));
  return catalogEntries;
}

/** Real words one letter away from a list word; never treated as a slip. */
const REAL_WORDS = new Set(
  (
    "child month mouth back breast breath throat heat heart foot food head chill light " +
    "right night height weight while white other would world could couch touch tough rough " +
    "fewer never lever smell small stale stool steel store stone since under fatty birth " +
    "worth north south three there these those where which about sweet brown blown drown " +
    "water later waist wrist chest guest cheat wheat early nerve serve swear spell shell " +
    "burst first thirst sight might tight flight plain brain drain strain train clear heard " +
    "beard fight march match catch watch patch pitch stitch itch urine ruin wheel " +
    "conclusion conversion constitution ingestion infection injection palpation relation"
  ).split(" "),
);

function lettersApart(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(
        previous[j]! + 1,
        row[j - 1]! + 1,
        previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = row;
  }
  return previous[b.length]!;
}

/** A small spelling slip in a longer word: "hedache", "vomitting". */
function isSpellingSlip(typed: string, listWord: string): boolean {
  const shorter = Math.min(typed.length, listWord.length);
  if (shorter < 5 || typed[0] !== listWord[0]) return false;
  if (REAL_WORDS.has(typed) || catalogWords?.has(typed)) return false;
  return lettersApart(typed, listWord) <= (shorter >= 9 ? 2 : 1);
}

/**
 * Describing words that could belong to something else in the line. "Dry
 * cough" needs "dry" right beside "cough": "cough with dry mouth" is not one.
 */
const DESCRIBING_WORDS = new Set(
  (
    "upper lower dry high low mild night morn red white black dark double bad heavy burn " +
    "repeated continuou recent irregular blurred"
  ).split(" "),
);

interface ListMatch {
  entry: CatalogEntry;
  start: number;
  gap: number;
  exact: number;
}

const BODY_WORDS = new Set(
  (
    "stomach back knee shoulder neck hand arm forearm elbow wrist finger thumb leg thigh " +
    "ankle heel foot toe hip limb joint calf chest breast ear eye nose throat tooth mouth jaw " +
    "face bone head groin flank"
  ).split(" "),
);
const FEELING_WORDS = new Set(
  (
    "pain ache swell stiff stiffness numbness tingl itch rash burnsense weakness cramp " +
    "discharge bleed lump redness injury"
  ).split(" "),
);

/** "knee swelling and back pain" is not "knee pain": another complaint is in between. */
function crossesAnotherComplaint(typed: string[], from: number, to: number): boolean {
  const between = typed.slice(from + 1, to);
  return (
    between.some((word) => BODY_WORDS.has(word)) &&
    between.some((word) => FEELING_WORDS.has(word))
  );
}

function matchEntry(typed: string[], entry: CatalogEntry): ListMatch | null {
  const places: number[] = [];
  let exact = 0;
  for (const word of entry.words) {
    let at = typed.indexOf(word);
    if (at >= 0) exact += 1;
    else at = typed.findIndex((candidate) => isSpellingSlip(candidate, word));
    if (at < 0 && word === "ache") at = typed.indexOf("pain");
    if (at < 0) return null;
    places.push(at);
  }
  for (let i = 0; i < entry.words.length; i += 1) {
    if (!DESCRIBING_WORDS.has(entry.words[i]!) || entry.words.length === 1) continue;
    const at = places[i]!;
    const described = entry.words[i + 1] ?? entry.words[i - 1]!;
    const next = typed[at + 1];
    const beside =
      next === described ||
      (next !== undefined && isSpellingSlip(next, described)) ||
      // "cough dry", "fever high" — said last.
      (at === typed.length - 1 && typed[at - 1] === described);
    if (!beside) return null;
  }
  const start = Math.min(...places);
  const end = Math.max(...places);
  if (crossesAnotherComplaint(typed, start, end)) return null;
  const gap = end - start + 1 - new Set(places).size;
  return { entry, start, gap, exact };
}

function covers(bigger: CatalogEntry, smaller: CatalogEntry): boolean {
  return (
    bigger.words.length > smaller.words.length &&
    smaller.words.every((word) => bigger.words.includes(word))
  );
}

function isBetter(a: ListMatch, b: ListMatch): boolean {
  if (a.start !== b.start) return a.start < b.start;
  // "Fever with chills" says everything "Fever" says, and more.
  if (covers(a.entry, b.entry)) return a.gap <= 2;
  if (covers(b.entry, a.entry)) return b.gap > 2;
  if (a.gap !== b.gap) return a.gap < b.gap;
  if (a.entry.words.length !== b.entry.words.length) {
    return a.entry.words.length > b.entry.words.length;
  }
  return a.exact > b.exact;
}

/** List names that say nothing about where: they give way to a named body part. */
const PLACELESS_NAMES = new Set([
  "Swelling", "Numbness", "Tingling", "Stiffness", "Itching", "Rash", "Weakness", "Burn", "Wound", "Boil",
]);

/** "burning throat | with cough": what is typed first is the main complaint. */
function splitAtWith(mainEnglish: string): { first: string; along: string } {
  const at = mainEnglish.search(/\b(?:with|sa+th)\b/);
  const first = at < 0 ? mainEnglish : mainEnglish.slice(0, at);
  return wordsOf(first).length > 0
    ? { first, along: mainEnglish.slice(first.length) }
    : { first: mainEnglish, along: "" };
}

/** Puts a match behind every match in the first part of the title. */
const FAR = 100;

function matchList(mainEnglish: string): CatalogEntry | null {
  const entries = loadCatalog();
  const typed = wordsOf(mainEnglish);
  if (typed.length === 0) return null;
  const { first, along } = splitAtWith(mainEnglish);
  const firstCount = wordsOf(first).length;
  // "swelling with pain in left knee": the knee is for both.
  const sharesPlace = BODY_PART_RE.test(along.split(/\b(?:in|on|over|of)\b/)[1] ?? "");
  const hasPlace = sharesPlace || BODY_PART_RE.test(first);
  let best: ListMatch | null = null;
  for (const entry of entries) {
    const match = matchEntry(typed, entry);
    if (!match) continue;
    if (!sharesPlace && match.start >= firstCount) match.start += FAR;
    // "swelling and pain in left knee" is a knee complaint.
    if (hasPlace && PLACELESS_NAMES.has(entry.name)) match.start += 3;
    if (!best || isBetter(match, best)) best = match;
  }
  if (!best) return null;
  // "burning throat with cough" opens the throat details, not the cough ones.
  return best.start >= FAR && kindIn(first) ? null : best.entry;
}

// ---------------------------------------------------------------------------
// Kind of complaint, when the list has no such name
// ---------------------------------------------------------------------------

const KINDS: ReadonlyArray<readonly [ComplaintCategory, RegExp]> = [
  ["cardiac", /\b(?:palpitations?|heart (?:racing|pounding|beat\w*)|chest (?:heav\w*|pressure|discomfort|uneas\w*)|(?:heav\w*|pressure|discomfort|uneas\w*) (?:in |over |on )?(?:the )?(?:left |right )?(?:side )?chest)\b/],
  ["dizziness", /\b(?:dizz\w*|light ?-?headed\w*|vertigo|spinning|faint\w*|gidd\w*|unconscious\w*)\b/],
  ["gynae", /\b(?:periods?|menstrual|menses|vaginal)\b/],
  ["pain", /\b(?:pain\w*|aches?|aching|\w+ache|hurt\w*|colic|sore (?:muscles?|back|neck|knees?|legs?|arms?|foot|shoulders?|joints?|calf|calves|breasts?))\b/],
  ["fever", /\b(?:fever\w*|febrile|pyrexia)\b/],
  ["cough", /\b(?:cough\w*|sputum|phlegm)\b/],
  ["git", /\b(?:vomit\w*|stools?|motions?|acidity|nausea|bloat\w*|reflux|constipat\w*|diarrh?o?ea|stomach upset|upset stomach|indigestion)\b/],
  ["urinary", /\b(?:urin\w*|micturition|dysuria|nocturia)\b/],
  ["respiratory", /\b(?:breath(?!\s+odor)\w*|wheez\w*)\b/],
  ["ent", /\b(?:cold|nose|nasal|sneez\w*|throat|sinus\w*|voice)\b/],
  ["derm", /\b(?:rash\w*|itch\w*|skin|hives|urticaria)\b/],
  ["mental", /\b(?:anxi\w*|depress\w*|insomnia|stress\w*|sleep\w*|panic)\b/],
  ["eye", /\b(?:eyes?|eyelids?|vision|visual)\b/],
  ["ear", /\b(?:ears?|hearing)\b/],
  ["trauma", /\b(?:wounds?|bites?|stings?|injur\w*|accident|fracture\w*|sprain\w*|cut|burn|trauma)\b/],
];

function kindIn(english: string): ComplaintCategory | null {
  return KINDS.find(([, pattern]) => pattern.test(english))?.[0] ?? null;
}

function kindOf(mainEnglish: string): ComplaintCategory {
  return kindIn(splitAtWith(mainEnglish).first) ?? kindIn(mainEnglish) ?? "default";
}

// ---------------------------------------------------------------------------
// Whose word is it?
// ---------------------------------------------------------------------------

/** Body parts where a complaint of this kind can be, besides the one it names. */
const PLACES_OF_KIND: Partial<Record<ComplaintCategory, string>> = {
  git: "stomach",
  urinary: "stomach groin flank",
  gynae: "stomach",
  respiratory: "chest",
  cardiac: "chest",
  cough: "chest throat",
};
/** Body parts close enough to the named one to be the same place. */
const PLACES_NEAR: Record<string, string> = {
  knee: "leg", thigh: "leg", calf: "leg", ankle: "leg foot", foot: "leg ankle toe heel",
  heel: "foot leg", toe: "foot leg", hip: "leg groin", leg: "knee thigh calf ankle foot",
  shoulder: "arm", elbow: "arm", forearm: "arm hand", wrist: "arm hand", hand: "arm wrist finger thumb",
  finger: "hand", thumb: "hand finger", arm: "shoulder elbow forearm wrist hand",
  head: "eye face", tooth: "jaw mouth face", jaw: "face tooth", mouth: "face", face: "jaw",
  stomach: "flank groin", flank: "stomach back", groin: "stomach hip", back: "flank",
};
/** Said of the body in general, so never another place. */
const WHOLE_BODY = new Set(["body", "joint", "limb", "bone", "muscle", "skin"]);
const MORE_BODY_WORDS = new Set(
  ["eyelid", "testis", "testicle", "lip", "tongue", "cheek", "scalp", "kidney"].map(stem),
);

interface Subject {
  own: Set<string>;
  along: Set<string>;
  kin: Set<string>;
  places: Set<string>;
  placeless: boolean;
}

/** "headache" → "head" */
function placeInName(word: string): string | null {
  if (BODY_WORDS.has(word)) return word;
  if (word === "migraine") return "head";
  return word.length > 4 && word.endsWith("ache") ? word.slice(0, -4) : null;
}

/** The complaint as words, to compare the other words of the title with. */
function subjectOf(
  main: string,
  entry: CatalogEntry | null,
  category: ComplaintCategory,
): Subject | null {
  // "Fever with chills": the chills come along, the card is about the fever.
  const [head = "", ...rest] = (entry?.name ?? "").split(/ with /i);
  const pattern = KINDS.find(([kind]) => kind === category)?.[1];
  const inKind = pattern?.exec(splitAtWith(main).first) ?? pattern?.exec(main);
  const matched = entry?.words ?? wordsOf(inKind?.[0] ?? "");
  const named = wordsOf(toPlainEnglish(head));
  const mainWords = rest.length > 0 ? named : named.concat(matched);
  // Nothing is recognised, so nothing can be told apart.
  if (mainWords.length === 0) return null;

  const notFeelings = mainWords.filter((word) => !FEELING_WORDS.has(word));
  const own = new Set(notFeelings.length > 0 ? notFeelings : mainWords);
  const kin = new Set(mainWords.filter((word) => !own.has(word)));
  if (category === "pain") ["pain", "ache"].forEach((word) => own.has(word) || kin.add(word));

  const ownPlaces = Array.from(own)
    .map(placeInName)
    .filter((place): place is string => place !== null && !WHOLE_BODY.has(place));
  const places = new Set(
    [PLACES_OF_KIND[category] ?? "", ...ownPlaces, ...ownPlaces.map((place) => PLACES_NEAR[place] ?? "")]
      .join(" ")
      .split(" ")
      .filter(Boolean),
  );
  return {
    own,
    along: new Set(
      wordsOf(toPlainEnglish(rest.join(" ")))
        .concat(matched)
        .filter((word) => !mainWords.includes(word)),
    ),
    kin,
    places,
    placeless: ownPlaces.length === 0 && SOMEWHERE.has(category),
  };
}

function ownerOf(word: string, subject: Subject, onCard: Map<string, WordOwner>): WordOwner {
  const isIn = (words: Set<string>) =>
    words.has(word) || Array.from(words).some((one) => isSpellingSlip(word, one));
  if (isIn(subject.own)) return BODY_WORDS.has(word) ? "part" : "own";
  if (isIn(subject.along)) return "along";
  if (subject.kin.has(word)) return "kin";
  const choice = onCard.get(word);
  if (choice) return choice;
  if (WHOLE_BODY.has(word)) return "place";
  if (BODY_WORDS.has(word) || MORE_BODY_WORDS.has(word)) {
    return subject.placeless || subject.places.has(word) ? "place" : "elsewhere";
  }
  if (FEELING_WORDS.has(word)) return "feeling";
  return catalogWords?.has(word) ? "other" : "unknown";
}

function readerFor(
  subject: Subject | null,
  choicesIn?: TitleReader["choicesIn"],
): TitleReader {
  return {
    whose: (phrase, choices) => {
      const said = plainWordsOf(phrase);
      // Nothing is recognised: everything is about it, but "not severe" still counts.
      if (!subject) return said.map(() => "own");
      const onCard = new Map<string, WordOwner>();
      const note = (words: string, owner: WordOwner) =>
        plainWordsOf(words).forEach((word) => onCard.set(word, owner));
      choices.forEach(({ box }) => note(box, "box"));
      choices.forEach(({ choice }: NamedChoice) => note(choice, "choice"));
      return said.map((word) => ownerOf(word, subject, onCard));
    },
    placeless: subject?.placeless ?? true,
    choicesIn,
  };
}

// ---------------------------------------------------------------------------
// Side
// ---------------------------------------------------------------------------

/** Complaints that are somewhere on the body, so a later "left" can be theirs. */
const SOMEWHERE: ReadonlySet<ComplaintCategory> = new Set<ComplaintCategory>([
  "pain", "derm", "trauma", "default", "eye", "ear", "ent",
]);

function sideIn(text: string): ComplaintSide | null {
  const left = /\bleft\b/.test(text);
  const right = /\bright\b/.test(text);
  const both = /\bboth\b/.test(text);
  // "both knees, left more"
  if (both) return "Both";
  if (left && right) {
    return /\b(?:left\s*(?:and|&|,|\/|\+)?\s*right|right\s*(?:and|&|,|\/|\+)?\s*left)\b/.test(text)
      ? "Both"
      : null;
  }
  return left ? "Left" : right ? "Right" : null;
}

function sideOf(mainEnglish: string, subject: Subject | null): ComplaintSide | null {
  if (!/\b(?:left|right|both)\b/.test(mainEnglish)) return null;
  // "headache with left eye watering": the left belongs to the eye.
  return sideIn(keepOwnWords(mainEnglish, readerFor(subject)).said);
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

const NOTHING_TYPED: ComplaintMeaning = {
  listName: null,
  category: "default",
  side: null,
  english: "",
};

/** Asked on every keystroke and every redraw, so recent answers are kept. */
const REMEMBERED_MAX = 400;
const remembered = new Map<string, { meaning: ComplaintMeaning; subject: Subject | null }>();

function understand(key: string): { meaning: ComplaintMeaning; subject: Subject | null } {
  const known = remembered.get(key);
  if (known) return known;

  const english = toPlainEnglish(key);
  const main = english.split(AFTER_MAIN_RE)[0]!.trim() || english;
  const entry = matchList(main);
  const category = entry?.category ?? kindOf(main);
  const subject = subjectOf(main, entry, category);
  const meaning: ComplaintMeaning = {
    listName: entry?.name ?? null,
    category,
    side: sideOf(main, subject),
    english: main,
  };

  if (remembered.size >= REMEMBERED_MAX) {
    const oldest = remembered.keys().next().value;
    if (oldest !== undefined) remembered.delete(oldest);
  }
  const answer = { meaning, subject };
  remembered.set(key, answer);
  return answer;
}

export function understandComplaint(title: string | null | undefined): ComplaintMeaning {
  const key = (title ?? "").trim().toLowerCase();
  return key ? understand(key).meaning : NOTHING_TYPED;
}

/**
 * `text` (the title, or a piece of it) with only what it says about its own
 * complaint: "fever with severe headache" does not say how high the fever is.
 * `choicesIn` finds the words that are a choice on this card.
 */
export function ownWordsOf(
  title: string,
  text: string,
  choicesIn?: TitleReader["choicesIn"],
): OwnWords {
  const { subject } = understand(title.trim().toLowerCase());
  return keepOwnWords(text, readerFor(subject, choicesIn));
}

/** What the detail rules should read: the list name, else the plain English. */
export function complaintNameForDetails(title: string | null | undefined): string {
  const meaning = understandComplaint(title);
  return (meaning.listName ?? meaning.english) || (title ?? "").trim();
}

const CATEGORY_LABEL: Record<ComplaintCategory, string> = {
  pain: "Pain",
  fever: "Fever",
  cough: "Cough",
  git: "Stomach and bowels",
  urinary: "Urine",
  respiratory: "Breathing",
  ent: "Nose and throat",
  derm: "Skin",
  eye: "Eye",
  ear: "Ear",
  cardiac: "Heart",
  dizziness: "Dizziness",
  gynae: "Periods",
  mental: "Sleep and mood",
  trauma: "Injury",
  default: "General",
};

export const COMPLAINT_KINDS = Object.keys(CATEGORY_LABEL) as ComplaintCategory[];

export function complaintKindLabel(category: ComplaintCategory): string {
  return CATEGORY_LABEL[category];
}

/**
 * The doctor changed "Details for" by hand. The saved type then wins over what
 * the title seems to mean.
 */
export function isDetailsKindChosen(
  title: string | null | undefined,
  category: ComplaintCategory | null | undefined,
): boolean {
  if (!category || !(category in CATEGORY_LABEL)) return false;
  return understandComplaint(title).category !== category;
}

/**
 * True when the title is a name from the complaint list and nothing else
 * (a side may be there too): "left knee pain" yes, "knee pain after fall" no.
 */
export function isPlainListName(title: string): boolean {
  const english = toPlainEnglish(title);
  const typed = wordsOf(english);
  if (typed.length === 0) return false;
  const words = new Set(typed);
  return loadCatalog().some(
    (entry) =>
      entry.words.length === words.size && entry.words.every((word) => words.has(word)),
  );
}

/** The words of a title that carry meaning, in order and in plain English. */
export function plainWordsOf(title: string): string[] {
  return wordsOf(toPlainEnglish(title));
}

/** Where a title says the body part: "knee pain" inside, "pain in left knee" last. */
export function bodyPartPosition(title: string): "none" | "inside" | "last" {
  const english = toPlainEnglish(title);
  if (!BODY_PART_RE.test(english)) return "none";
  const words = wordsOf(english);
  return BODY_WORDS.has(words[words.length - 1] ?? "") ? "last" : "inside";
}

/** "Knee pain", or the kind ("Skin") when the list has no such name. */
export function detailsForLabel(
  title: string | null | undefined,
  category: ComplaintCategory | null | undefined,
): string {
  if (category && isDetailsKindChosen(title, category)) return CATEGORY_LABEL[category];
  const meaning = understandComplaint(title);
  return meaning.listName ?? CATEGORY_LABEL[meaning.category];
}

/** The words that carry meaning, for telling whether two titles say the same. */
function meaningWords(title: string): Set<string> {
  const english = toPlainEnglish(title);
  const words = wordsOf(english);
  const side = sideIn(english);
  return new Set(side ? [...words, side.toLowerCase()] : words);
}

/**
 * True when `typed` says nothing that `existing` does not already say: "leg
 * pain" next to "Pain in left leg", "bukhar" next to "Fever". Left and right
 * knee pain stay two complaints, and anything extra ("knee pain after fall")
 * is a new card, so no typed word is ever lost.
 */
export function isAlreadySaid(typed: string, existing: string): boolean {
  const said = meaningWords(existing);
  const now = meaningWords(typed);
  if (now.size === 0 || said.size === 0) {
    return typed.trim().toLowerCase() === existing.trim().toLowerCase();
  }
  if (!Array.from(now).every((word) => said.has(word))) return false;
  if (now.size === said.size) return true;
  const a = understandComplaint(typed);
  const b = understandComplaint(existing);
  if (a.category !== b.category) return false;
  if (!a.listName || !b.listName || a.listName === b.listName) return true;
  // "cough" next to "Dry cough" is the same; "left arm pain" next to "Chest
  // pain radiating to left arm" is not.
  const main = meaningWords(b.listName);
  return Array.from(meaningWords(a.listName)).every((word) => main.has(word));
}
