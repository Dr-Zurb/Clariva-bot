/**
 * What a title says about its own complaint.
 *
 * "Fever with severe headache" is a fever card, but it is the headache that is
 * severe. "Knee pain, left shoulder problem" does not say which knee. "Loose
 * motions without blood" must never fill Blood, and "chest pain relieved at
 * rest" must never fill When: At rest. Only what is said, and said about the
 * card's own complaint, may fill its boxes. When that is not clear the box
 * stays empty: an empty box is easy to fill, a wrong one is easy to miss.
 *
 * How it works: the title is cut into short phrases ("fever" | "with severe
 * headache"), and each phrase is either kept or taken out.
 *
 * This file only looks at how the words stand to each other. What a word means
 * is asked from `complaint-meaning.ts` (`whose`).
 */

/** How a word in the title stands to the card's complaint (say, "Knee pain"). */
export type WordOwner =
  /** Names the complaint by itself: "headache", "vomiting". */
  | "own"
  /** The body part in its name: "knee". */
  | "part"
  /** Comes along in the list name: "chills" of "Fever with chills". */
  | "along"
  /** Says the same in general: "pain". */
  | "kin"
  /** A body part where this complaint can be: "leg" for a knee, any for a rash. */
  | "place"
  /** A body part where it cannot be: "shoulder". */
  | "elsewhere"
  /** One of the choices on this card: "yellow" in "yellow sputum". */
  | "choice"
  /** The name of the box that choice belongs to: "sputum". */
  | "box"
  /** Another feeling: "swelling", "weakness". */
  | "feeling"
  /** Another complaint: "vomiting". */
  | "other"
  /** A word the app does not know. */
  | "unknown";

/** A choice on the card that the title names, and the name of its box. */
export interface NamedChoice {
  choice: string;
  box: string;
}

export interface TitleReader {
  /** The meaningful words of a phrase, each with its owner, in order. */
  whose: (phrase: string, choices: readonly NamedChoice[]) => WordOwner[];
  /** The complaint names no body part, so a later one says where it is. */
  placeless: boolean;
  /** The choices on this card that a phrase names. */
  choicesIn?: (phrase: string) => NamedChoice[];
}

/**
 * The title with more and more taken out. What is taken out becomes spaces, so
 * every letter keeps its place.
 */
export interface OwnWords {
  /** Without what is about something else. For boxes that keep the typed words. */
  typed: string;
  /** Also without what is denied. What makes it worse or better is read from this. */
  notDenied: string;
  /** Also without what makes it better. All other boxes are filled from this. */
  said: string;
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

function words(list: string): ReadonlySet<string> {
  return new Set(list.trim().split(/\s+/));
}

const WHERE_WORDS = "left right both upper lower mid middle central centre center";
const HOW_BAD_WORDS =
  "severe mild moderate slight minimal intense worst excruciating unbearable";

const WHERE = words(WHERE_WORDS);
const HOW_BAD = words(HOW_BAD_WORDS);

/** They describe a noun, so it matters which noun it is. */
const ADJECTIVES = words(`
  ${WHERE_WORDS} ${HOW_BAD_WORDS}
  throbbing dull sharp burning cramping stabbing aching colicky shooting gnawing squeezing
  pricking tight tightness sudden abrupt acute gradual insidious
`);

const TIMES = words(
  "day days daytime night nights morning evening afternoon noon today yesterday winter summer " +
    "raat subah shaam dopahar",
);

/** Words that add a detail and never name a complaint of their own. */
const DESCRIBING = words(`
  very really extremely quite much lot little bit more less most mostly mainly especially only also
  zyada jyada bahut bohot thoda thodi tez tej
  side sides sided one ones top bottom front whole entire all part region area inner outer
  fossa quadrant aspect surface portion corner half
  type kind nature character intensity severity like onset start started starts chronic old new
  recurrent constant continuous intermittent comes goes coming going off sometimes occasional
  occasionally always often daily everyday roz time times episode episodes attack attacks now again
  hour hours hrs week weeks month months year years high low grade rise temperature temp degree degrees
  f c kg kgs max maximum score scale rated out dry wet heavy light dark thick thin sticky frothy foul clear scanty
  watery bloody productive profuse copious whitish yellowish greenish brownish reddish amount quantity present seen
  worse worsens worsened better relieved relief eases eased improves improved settles increases
  increased increasing decreases decreased reduced aggravated triggered
  problem problems issue issues complaint complaints trouble symptom symptoms sensation feeling
`);

/** What the patient was doing or had. It can be severe too, and it is never the complaint. */
const ACTIVITIES = words(`
  walking walk climbing stairs bending sitting standing lying eating swallowing exertion exercise
  lifting work working movement moving rest waking food meal meals running travel travelling
`);

const LINKS = words(`
  a an the this that these it its my his her i in on at to of for from since after before during
  when while by due because till until under over near around upto per is was were are am has have
  had having been being there some any then so too as
  me mein main par pe ke ki ka se ko tak wala wale wali hai h ho he raha rahi rahe tha thi
`);
/** After these comes a cause or a time, not the complaint: "pain after a fall, severe". */
const CAUSE_LINKS = words("since after before during when while by due because from on");
const ARTICLES = words("a an the this that some his her my");
/** "less at night", "more on walking" */
const WHEN_LINKS = words("at on by with while when after during before in");

/** Said before what it denies. */
const NO = words(
  "no not never without w/o nil denies denied except bina isnt isn't wasnt wasn't doesnt doesn't",
);
/** "not only at night", "not able to lift left arm": nothing is denied. */
const AFTER_A_HARMLESS_NO = words("only just able sure");
/** "not so severe", "not much relieved" */
const BETWEEN_NO_AND_IT = words("so very that too much really any as longer is it been being");
/** Said after what it denies: "raat ko nahi". */
const NO_AT_THE_END = words("nahi nahin nai nhi absent");
/** Said after what helps: "letne par aaram", "raat ko kam". */
const LESS_AT_THE_END = words("better kam");
/** "bukhar nahi utar raha": the fever is there, it just does not go. */
const DOES_NOT_GO = /^(?:utar|ja|jaa|ruk|rukh|thee?k|thik|kam|chh?od|band|tut|toot|better)/;
/** Ends a thought in Hindi: "dard hai, neend nahi". */
const HINDI_VERB_END = words("hai hain h tha thi hota hoti hote rehta rehti");

const WORSE = /^(?:wors\w*|aggravat\w*|exacerbat\w*|trigger\w*|brought)$/;
const EASES = /^(?:better|relie\w*|eases?|eased|improv\w*|settle\w*|subsid\w*|resolv\w*|disappear\w*)$/;
/** "worse with walking", "no relief with rest": this "with" starts nothing new. */
const TAKES_WITH = /^(?:more|less|increas\w*|decreas\w*|reduc\w*)$/;
const SPREADS = /^(?:radiat\w*|spread\w*)$/;
/** Starts a phrase that says when or why, whatever its other words are. */
const STARTS_A_REASON = words(
  "after before on while when during since due because especially mostly only at in over upto per more",
);

const AND_WORDS = "and aur & + /";
const OR_WORDS = "or ya nor";
const AND = words(AND_WORDS);
const OR = words(OR_WORDS);
/** A new thought starts after these. */
const JOINS = words(`, ; . ( ) : | but lekin with sath saath ${AND_WORDS} ${OR_WORDS}`);

// ---------------------------------------------------------------------------
// Cutting the title into phrases
// ---------------------------------------------------------------------------

interface Range {
  start: number;
  end: number;
}

interface Token extends Range {
  word: string;
}

interface Piece extends Token {
  kind: "adjective" | "describing" | "activity" | "link" | "noun";
  owners: WordOwner[];
  /** Part of the complaint's name, as "nahi" is in "neend nahi aati". */
  inName?: boolean;
}

type PhraseKind = "plain" | "denied" | "eases" | "spreads";

interface Phrase<Part extends Token> {
  kind: PhraseKind;
  /** The joining word before it: "", ",", "with", "and" … */
  joinedBy: string;
  /** Where it starts, the joining word included. */
  from: number;
  parts: Part[];
}

function tokensOf(text: string): Token[] {
  const tokens: Token[] = [];
  const re =
    /w ?\/ ?o(?![a-z])|[a-zऀ-ॿ]+(?:'[a-z]+)?|\d+(?:[./]\d+)*|[^\s\wऀ-ॿ]/gi;
  for (let match = re.exec(text); match; match = re.exec(text)) {
    tokens.push({
      word: match[0].toLowerCase().replace(/\s/g, ""),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

/** Does this word start a thought of its own, and of which kind? */
function opens(tokens: readonly Token[], at: number): PhraseKind | null {
  const word = tokens[at]!.word;
  const next = tokens[at + 1]?.word ?? ",";
  const afterNext = tokens[at + 2]?.word ?? "";
  if (SPREADS.test(word)) return "spreads";
  if (WORSE.test(word)) return "plain";
  if (EASES.test(word)) {
    // "letne par aaram" → "while lying down better": it belongs to the words before.
    return JOINS.has(next) && next !== "with" ? null : "eases";
  }
  // "less at night", but not "hearing less on left side".
  const saysWhen =
    WHEN_LINKS.has(next) && !WHERE.has(afterNext) && (next !== "in" || TIMES.has(afterNext));
  if (!saysWhen) return null;
  if (/^(?:less|decreas\w*|reduc\w*)$/.test(word)) return "eases";
  return /^(?:more|increas\w*)$/.test(word) ? "plain" : null;
}

function phrasesOf(tokens: readonly Token[]): Array<Phrase<Token>> {
  let phrase: Phrase<Token> = { kind: "plain", joinedBy: "", from: 0, parts: [] };
  const phrases = [phrase];
  const start = (kind: PhraseKind, token: Token, joinedBy = "") => {
    if (phrase.parts.length === 0) {
      phrase.kind = kind;
      phrase.joinedBy = joinedBy || phrase.joinedBy;
      return;
    }
    phrase = { kind, joinedBy, from: token.start, parts: [] };
    phrases.push(phrase);
  };
  /** "non radiating", "less severe": only the one word after it is denied. */
  let deniedUntil = -1;

  tokens.forEach((token, i) => {
    const { word } = token;
    const previous = tokens[i - 1]?.word ?? "";
    const next = tokens[i + 1]?.word ?? "";
    const takesWith =
      word === "with" && (WORSE.test(previous) || EASES.test(previous) || TAKES_WITH.test(previous));
    if (JOINS.has(word) && !takesWith) {
      start("plain", token, word);
      return;
    }
    if (word === "non" || (word === "less" && HOW_BAD.has(next))) {
      start("denied", token);
      deniedUntil = i + (next === "-" ? 2 : 1);
    } else if (NO.has(word) && !AFTER_A_HARMLESS_NO.has(next)) {
      if (phrase.kind !== "denied") start("denied", token);
    } else if (i > deniedUntil) {
      const kind = opens(tokens, i);
      const isDenied =
        phrase.kind === "denied" && (NO.has(previous) || BETWEEN_NO_AND_IT.has(previous));
      if (kind && !isDenied) start(kind, token);
    }
    phrase.parts.push(token);
    if (i === deniedUntil && tokens[i + 1]) start("plain", tokens[i + 1]!);
  });

  phrases.forEach((one, i) => {
    const before = phrases[i - 1]?.kind;
    if (one.kind !== "plain" || (before !== "denied" && before !== "eases")) return;
    // "no blood or mucus", "no blood, mucus": still no. "no fever, severe at night": a new thought.
    const isBare = one.parts.every(({ word }) => kindOfWord(word) === "noun");
    const goesOn =
      OR.has(one.joinedBy) ||
      (isBare && (AND.has(one.joinedBy) || (one.joinedBy === "," && before === "denied")));
    if (goesOn) one.kind = before;
  });
  return phrases.filter(({ parts }) => parts.length > 0);
}

// ---------------------------------------------------------------------------
// Reading a phrase
// ---------------------------------------------------------------------------

function kindOfWord(word: string): Piece["kind"] {
  if (ADJECTIVES.has(word)) return "adjective";
  if (LINKS.has(word) || NO.has(word) || NO_AT_THE_END.has(word) || word === "non") return "link";
  if (ACTIVITIES.has(word)) return "activity";
  const isWord = /[a-zऀ-ॿ]/.test(word);
  return !isWord || DESCRIBING.has(word) || TIMES.has(word) ? "describing" : "noun";
}

const OURS: ReadonlySet<WordOwner> = new Set<WordOwner>(["own", "part", "kin", "place"]);
const FOREIGN: ReadonlySet<WordOwner> = new Set<WordOwner>(["elsewhere", "feeling", "other"]);
const MAYBE_OURS: ReadonlySet<WordOwner> = new Set<WordOwner>(["unknown", "choice", "box"]);

function isOurs({ owners }: Piece): boolean {
  return owners.some((owner) => OURS.has(owner));
}

/** Words that only mean something together are read together: "saans phoolna". */
const READ_TOGETHER_MAX = 3;

function readPhrase(text: string, phrase: Phrase<Token>, reader: TitleReader): Phrase<Piece> {
  const { parts } = phrase;
  const slice = (from: number, to: number) => text.slice(parts[from]!.start, parts[to]!.end);
  const choices = reader.choicesIn?.(slice(0, parts.length - 1)) ?? [];
  const pieces: Piece[] = [];

  for (let i = 0; i < parts.length; i += 1) {
    const kind = kindOfWord(parts[i]!.word);
    let owners: WordOwner[] = [];
    let last = i;
    if (kind === "noun") {
      owners = reader.whose(slice(i, i), choices);
      for (
        let to = i + 1;
        owners.includes("unknown") &&
        to < Math.min(i + READ_TOGETHER_MAX, parts.length) &&
        kindOfWord(parts[to]!.word) === "noun";
        to += 1
      ) {
        const together = reader.whose(slice(i, to), choices);
        if (together.length > 0 && !together.includes("unknown")) {
          owners = together;
          last = to;
        }
      }
    }
    if (kind !== "noun" || owners.length > 0) {
      pieces.push({ ...parts[i]!, end: parts[last]!.end, kind, owners });
    }
    i = last;
  }

  findName(text, pieces, reader).forEach((piece) => {
    piece.inName = true;
    if (piece.kind === "noun") piece.owners = ["own"];
  });
  return { ...phrase, parts: pieces };
}

/**
 * The fewest pieces in a row that only together are the card's complaint:
 * "burning while passing urine", "neend nahi aati".
 */
function findName(text: string, pieces: readonly Piece[], reader: TitleReader): readonly Piece[] {
  const isName = (owner: WordOwner) => owner === "own" || owner === "part";
  const nouns = pieces.filter(({ kind }) => kind === "noun");
  if (nouns.length === 0 || nouns.some(({ owners }) => owners.some(isName))) return [];
  for (let size = 2; size <= pieces.length; size += 1) {
    for (let i = 0; i + size <= pieces.length; i += 1) {
      const run = pieces.slice(i, i + size);
      const said = text.slice(run[0]!.start, run[size - 1]!.end);
      if (reader.whose(said, []).some(isName)) return run;
    }
  }
  return [];
}

/** "left" and "severe" in "left leg numbness", "severe weakness". */
function startOfDescription(pieces: readonly Piece[], noun: number): number {
  let at = noun;
  while (at > 0) {
    const { kind, word } = pieces[at - 1]!;
    if (kind !== "adjective" && (kind !== "describing" || TIMES.has(word))) break;
    at -= 1;
  }
  return at;
}

/**
 * "Back pain left leg numbness": another complaint can follow without any
 * joining word. The describing words right before it go with it.
 */
function cutAtAnother(phrase: Phrase<Piece>, placeless: boolean): Array<Phrase<Piece>> {
  const pieces = phrase.parts;
  if (phrase.kind !== "plain") return [phrase];
  const isPlace = ({ owners }: Piece) => owners.includes("part") || owners.includes("place");
  for (let i = 1; i < pieces.length; i += 1) {
    if (isOurs(pieces[i]!) || !pieces[i]!.owners.some((owner) => FOREIGN.has(owner))) continue;
    let at = startOfDescription(pieces, i);
    // "knee pain, left knee swelling": the second knee goes with the swelling.
    // "pain left knee swelling": the only knee goes with the pain.
    const body = at - 1;
    const placeSaid = pieces
      .slice(0, Math.max(body, 0))
      .some((piece) => isPlace(piece) || (!placeless && piece.owners.includes("own")));
    if (
      body === i - 1 &&
      body >= 0 &&
      isPlace(pieces[body]!) &&
      (placeSaid || !pieces.slice(0, body).some(isOurs))
    ) {
      at = startOfDescription(pieces, body);
    }
    if (!pieces.slice(0, at).some(isOurs)) continue;
    // "pain in the left shoulder", "pain after a bad fall": still the same thought.
    if (pieces[at - 1]!.kind === "link") continue;
    return [
      { ...phrase, parts: pieces.slice(0, at) },
      { kind: "plain", joinedBy: "", from: pieces[at]!.start, parts: pieces.slice(at) },
    ];
  }
  return [phrase];
}

// ---------------------------------------------------------------------------
// Whose word is it?
// ---------------------------------------------------------------------------

/** Where the cause or time that this piece belongs to starts, or -1. */
function startOfCause(pieces: readonly Piece[], from: number): number {
  for (let i = from - 1; i >= 0 && !isOurs(pieces[i]!); i -= 1) {
    if (CAUSE_LINKS.has(pieces[i]!.word)) return i;
    if (pieces[i]!.kind === "link" && !ARTICLES.has(pieces[i]!.word)) return -1;
  }
  return -1;
}

/** Does the describing word at `at` belong to the card's own complaint? */
function describesOwn(
  pieces: readonly Piece[],
  at: number,
  ours: (owner: WordOwner) => boolean,
): boolean {
  const saysWhere = WHERE.has(pieces[at]!.word);

  // Said before the noun: "severe gas pain", "left shoulder problem".
  let isUnclear = false;
  let afterLink = false;
  let partSeen = false;
  for (let i = at + 1; i < pieces.length; i += 1) {
    const { kind, word, owners } = pieces[i]!;
    if (kind === "link") {
      if (partSeen) return true;
      // "left side of chest" is about the chest; "severe at night" about the pain.
      if (!isUnclear && word !== "of") break;
      afterLink = true;
    }
    if (kind === "activity") isUnclear = true;
    for (const owner of owners) {
      // "left knee" is enough; in "severe knee swelling" the swelling is severe.
      if (ours(owner) && (saysWhere || owner === "own" || owner === "kin")) return true;
      if (ours(owner)) partSeen = true;
      else if (MAYBE_OURS.has(owner) || (owner === "other" && !afterLink)) isUnclear = true;
      else return false;
    }
  }
  if (partSeen) return true;
  if (isUnclear) return false;

  // Said after it: "knee pain severe", "knee pain after a fall severe".
  for (let i = at - 1; i >= 0; i -= 1) {
    const nearest = pieces[i]!.owners[pieces[i]!.owners.length - 1];
    if (!nearest || nearest === "choice" || nearest === "box") continue;
    if (ours(nearest)) return true;
    const cause = startOfCause(pieces, i);
    if (cause < 0) return false;
    i = cause;
  }
  return true;
}

/** "ghutne me dard raat ko nahi": the words that the last word takes back. */
function takenBack(pieces: readonly Piece[]): readonly Piece[] {
  const at = pieces.findIndex(
    ({ word, inName }, i) =>
      !inName &&
      (LESS_AT_THE_END.has(word) || NO_AT_THE_END.has(word)) &&
      !DOES_NOT_GO.test(pieces[i + 1]?.word ?? ""),
  );
  if (at < 0) return [];
  let from = at;
  while (from > 0 && !isOurs(pieces[from - 1]!) && !HINDI_VERB_END.has(pieces[from - 1]!.word)) {
    from -= 1;
  }
  const between = pieces.slice(from, at).filter(({ kind }) => kind !== "link");
  if (between.length > 0 || LESS_AT_THE_END.has(pieces[at]!.word)) return between;
  // "raat ko khansi nahi", "severe dard nahi hai"
  return pieces.slice(0, at).filter(({ kind }) => kind !== "link" && kind !== "noun");
}

/** What was said before a phrase, as far as it matters for that phrase. */
interface Before {
  isFirst: boolean;
  /** The last noun before it: "knee" in "knee | and ankle pain". */
  owner: WordOwner | undefined;
  /** Where the complaint is has been said. */
  placeSaid: boolean;
}

/** "knee and ankle pain severe": one pain in two places. */
function sharesName(owners: readonly WordOwner[], isListed: boolean, before: Before): boolean {
  return (
    isListed && owners.includes("kin") && (before.owner === "part" || before.owner === "place")
  );
}

/** Is this phrase about another complaint? */
function isAboutAnother(
  owners: readonly WordOwner[],
  joinedBy: string,
  isListed: boolean,
  before: Before,
): boolean {
  const has = (owner: WordOwner) => owners.includes(owner);
  if (has("own")) return false;
  if (has("elsewhere")) return !sharesName(owners, isListed, before);

  // "weakness and numbness in left arm": the arm is for both.
  const feeling = owners.findIndex((owner) => owner === "feeling" || owner === "other");
  const endsWithPlace = (place: WordOwner) => owners.lastIndexOf(place) > feeling;
  if (has("part")) {
    // "ear pain with left ear discharge" is a second complaint of the ear.
    return !before.isFirst && !has("kin") && feeling >= 0 && !endsWithPlace("part");
  }
  if (has("along") || has("box")) return false;
  if (has("other") || (has("unknown") && !has("choice"))) return true;
  if (has("feeling")) return before.placeSaid || !endsWithPlace("place");
  if (has("kin")) return has("place") && !sharesName(owners, isListed, before);
  return has("place") && joinedBy === "with";
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

const COLOURS = words("white yellow green red brown black pink blue");

/** The words that could name a complaint: none in "severe at night", "5 times". */
export function namingWordsOf(text: string): string[] {
  return tokensOf(text)
    .map(({ word }) => word)
    .filter((word) => kindOfWord(word) === "noun" && !JOINS.has(word) && !COLOURS.has(word));
}

function blankOut(text: string, ranges: readonly Range[]): string {
  return ranges.reduce(
    (out, { start, end }) => out.slice(0, start) + " ".repeat(end - start) + out.slice(end),
    text,
  );
}

export function keepOwnWords(text: string, reader: TitleReader): OwnWords {
  const phrases = phrasesOf(tokensOf(text))
    .map((phrase) => readPhrase(text, phrase, reader))
    .flatMap((phrase) => cutAtAnother(phrase, reader.placeless));
  // The name is not in there as we know it, so nothing can be told apart.
  const knowsOwn = phrases.some(({ parts }) =>
    parts.some(({ owners }) => owners.includes("own") || owners.includes("part")),
  );

  const aboutAnother: Range[] = [];
  const denied: Range[] = [];
  const notSaid: Range[] = [];
  const before: Before = { isFirst: true, owner: undefined, placeSaid: !reader.placeless };
  /** The words that say where it is: "left", "upper". */
  const wheres: Piece[] = [];
  let isSpreading = false;

  phrases.forEach(({ kind, joinedBy, from, parts }, at) => {
    const owners = parts.flatMap((piece) => piece.owners);
    const isListed = joinedBy === "," || AND.has(joinedBy) || OR.has(joinedBy);
    const onlyPlaces =
      owners.length > 0 && owners.every((owner) => owner === "place" || owner === "elsewhere");
    const was = { ...before, isFirst: at === 0 };
    before.owner = owners[owners.length - 1] ?? before.owner;
    const whole: Range = { start: from, end: parts[parts.length - 1]?.end ?? from };

    if (kind === "eases") {
      notSaid.push(whole);
      return;
    }
    // "radiating to left arm, jaw": all of it is where the pain goes.
    if (kind === "spreads" || (isSpreading && onlyPlaces && isListed)) {
      isSpreading = true;
      return;
    }
    // "pain in left knee and right shoulder": two places, so no single side.
    if (onlyPlaces && isListed && (was.owner === "part" || was.owner === "place")) {
      const here = parts.filter(({ word }) => WHERE.has(word));
      if (here.some(({ word }) => wheres.some((one) => one.word !== word))) {
        notSaid.push(...wheres, ...here);
      }
      if (wheres.length > 0) return;
    }

    const isAnother = knowsOwn && isAboutAnother(owners, joinedBy, isListed, was);
    if (isAnother && !STARTS_A_REASON.has(parts[0]!.word)) {
      aboutAnother.push(whole);
      return;
    }
    if (!isAnother && owners.includes("place")) before.placeSaid = true;

    const isDescribed = (piece: Piece, i: number) => {
      if (!knowsOwn || isAnother) return !isAnother;
      const saysWhere = WHERE.has(piece.word);
      return describesOwn(
        parts,
        i,
        (owner) =>
          OURS.has(owner) ||
          (saysWhere
            ? // "pain in left armpit": a place the app does not know by name.
              owner === "unknown" && reader.placeless
            : owner === "elsewhere" && sharesName(owners, isListed, was)),
      );
    };

    if (kind === "denied") {
      const first = parts.findIndex((piece) => piece.kind !== "link");
      parts.forEach((piece, i) => {
        // "not severe in left knee", "not moving left leg": the side still holds.
        const holds = WHERE.has(piece.word) && i > first && isDescribed(piece, i);
        if (!holds) denied.push(piece);
      });
      return;
    }
    denied.push(...takenBack(parts));
    parts.forEach((piece, i) => {
      if (piece.kind !== "adjective") return;
      if (!isDescribed(piece, i)) notSaid.push(piece);
      else if (WHERE.has(piece.word)) wheres.push(piece);
    });
  });

  const typed = blankOut(text, aboutAnother);
  const notDenied = blankOut(typed, denied);
  return { typed, notDenied, said: blankOut(notDenied, notSaid) };
}
