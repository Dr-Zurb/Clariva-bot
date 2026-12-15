/**
 * A complaint keeps the words the doctor used.
 *
 * The model is told to copy them, but it can still tidy "pain in left leg" into
 * "Left leg pain". So the name is looked up again in the line the doctor wrote,
 * and the shortest stretch with all its words is used. A name that is not in
 * there, such as a translation, comes back unchanged.
 */

interface SaidWord {
  key: string;
  start: number;
  end: number;
}

const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** Where one complaint ends and the next one starts. */
const BREAK = /[,;:/|\n।]|\.(?:\s|$)/;
const JOINING = new Set(['and', 'or', 'aur', 'ya', 'with', 'plus', 'also', 'then', 'और', 'या']);

/** "Leg pain" may be "pain since 3 days in the left leg", but not half the note. */
const MAX_EXTRA_WORDS = 6;
/** The longest complaint name the chart edits and the complaint reader accept. */
const MAX_LENGTH = 80;

/** "motion" and "motions" are the same word here. */
function keyOf(word: string): string {
  const key = word.toLowerCase();
  return key.length > 3 && key.endsWith('s') ? key.slice(0, -1) : key;
}

function wordsOf(text: string): SaidWord[] {
  return [...text.matchAll(WORD)].map((match) => {
    const start = match.index ?? 0;
    return { key: keyOf(match[0]), start, end: start + match[0].length };
  });
}

export function inDoctorsWords(name: string, line: string): string {
  const wanted = wordsOf(name).map((word) => word.key);
  if (wanted.length === 0) return name;
  const said = wordsOf(line);
  let best: { text: string; words: number } | null = null;

  for (let first = 0; first < said.length; first += 1) {
    const missing = [...wanted];
    let extra = 0;
    for (let last = first; last < said.length && extra <= MAX_EXTRA_WORDS; last += 1) {
      const word = said[last];
      if (last > first && BREAK.test(line.slice(said[last - 1].end, word.start))) break;
      const at = missing.indexOf(word.key);
      if (at >= 0) missing.splice(at, 1);
      else if (last === first || JOINING.has(word.key)) break;
      else extra += 1;
      if (missing.length > 0) continue;
      const words = last - first + 1;
      if (!best || words < best.words) best = { text: line.slice(said[first].start, word.end), words };
      break;
    }
  }

  if (!best || best.text.length > MAX_LENGTH) return name;
  return best.text.toLowerCase() === name.trim().toLowerCase() ? name : best.text;
}
