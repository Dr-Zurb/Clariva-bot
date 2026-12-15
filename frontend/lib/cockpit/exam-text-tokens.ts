/**
 * Cuts a typed examination into words, numbers and signs.
 *
 * "P/A", "b/l", "S1, S2" and "3/6" each stay one word. A "-" inside a word is
 * only a joiner ("non-tender"); after a word it means no ("icterus-").
 */

export interface Token {
  key: string;
  start: number;
  end: number;
  kind: "word" | "number" | "plus" | "unsure" | "minus" | "dash" | "comma" | "stop" | "colon" | "slash";
}

const LETTER = new RegExp("[\\p{L}\\p{N}]", "u");
/** "1. pallor" on its own line: the number is only the list's. */
const LIST_NUMBER = /(^|[\n\r])(\s*)(\d{1,2})([.)])(?=\s)/g;

const TOKEN = new RegExp(
  [
    "(?<stop>[\\n\\r;|•·]+)",
    "(?<unsure>\\+\\s?\\/\\s?-|±|\\?+)",
    "(?<short>(?:k\\/c\\/o|[pbrogslhcw]\\/[alsoevr])(?![\\p{L}\\p{N}]))",
    "(?<s1s2>s1\\s?[,&+\\/-]?\\s?s2(?![\\p{L}\\p{N}]))",
    "(?<dotted>(?:[a-z]\\.){2,}[a-z]?(?![\\p{L}]))",
    "(?<plusVe>\\+\\s?ve(?![\\p{L}]))",
    "(?<minusVe>[-–—−]\\s?ve(?![\\p{L}]))",
    "(?<number>\\d+(?:\\.\\d+)?(?:\\s?\\/\\s?\\d+)?\\+*(?![\\p{L}\\p{N}]))",
    "(?<word>[\\p{L}\\p{N}][\\p{L}\\p{M}\\p{N}'’]*)",
    "(?<plus>\\++)",
    "(?<dash>[-–—−]+)",
    "(?<comma>,)",
    "(?<dot>\\.+)",
    "(?<colon>:)",
    "(?<slash>[\\/&])",
    "(?<bracket>[()\\[\\]*])",
    "(?<other>[^\\s])",
  ].join("|"),
  "giu",
);

/** "Oedema" and "edema", "murphy's" and "murphys", "crackles" and "crackle". */
function keyOf(word: string): string {
  const key = word
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/oedema|odema/, "edema")
    .replace(/is(e|ed|ing)$/, "iz$1");
  return key.length > 3 && key.endsWith("s") && !key.endsWith("ss") ? key.slice(0, -1) : key;
}

export function tokensOf(text: string): Token[] {
  const tokens: Token[] = [];
  let depth = 0;
  const line = text.replace(LIST_NUMBER, (all) => all.replace(/[^\n\r]/g, " "));
  for (const match of Array.from(line.matchAll(TOKEN))) {
    const raw = match[0];
    const groups = match.groups!;
    const start = match.index ?? 0;
    const end = start + raw.length;
    const add = (kind: Token["kind"], key = raw.toLowerCase()) =>
      tokens.push({ key, start, end, kind });

    if (groups.stop) {
      depth = 0;
      add("stop");
    } else if (groups.unsure) add("unsure");
    else if (groups.short) add("word");
    else if (groups.s1s2) add("word", "s1s2");
    else if (groups.dotted) add("word", raw.toLowerCase().replace(/\./g, ""));
    else if (groups.plusVe) add("plus", "+");
    else if (groups.minusVe) add("minus");
    else if (groups.number) add("number", raw.replace(/\s/g, ""));
    else if (groups.word) add("word", keyOf(raw));
    else if (groups.plus) add(raw.length === 1 ? "plus" : "word");
    else if (groups.dash) {
      const before = text[start - 1];
      const after = text[end];
      const touchesBefore = before !== undefined && LETTER.test(before);
      const touchesAfter = after !== undefined && LETTER.test(after);
      if (touchesBefore && touchesAfter) continue; // "non-tender"
      add(touchesBefore || before === "+" ? "minus" : "dash");
    } else if (groups.comma) {
      if (depth === 0) add("comma");
    } else if (groups.dot) {
      const after = text[end];
      if (after === undefined || /\s/.test(after)) add("stop");
    } else if (groups.colon) add("colon");
    else if (groups.slash) add("slash");
    else if (groups.bracket) {
      if (raw === "(" || raw === "[") depth += 1;
      else if (raw !== "*") depth = Math.max(0, depth - 1);
    } else add("word");
  }
  return tokens;
}
