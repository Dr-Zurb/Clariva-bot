/**
 * Claims Halo Sense will not write.
 * Approved by the owner 25 Nov 2026, as written.
 * A plain "best", other fear lines, and the word "free" stay off this list.
 * Matching is case-insensitive. The list is data, not prompt text.
 */

export interface NeverClaim {
  label: string;
  pattern: RegExp;
}

export const NEVER_CLAIMS: readonly NeverClaim[] = [
  { label: 'cure', pattern: /\b(?:cures?|cured|ilaaj|ilaj)\b/i },
  { label: 'guaranteed', pattern: /\b(?:guarantees?|guaranteed|pakka)\b/i },
  { label: '100 percent', pattern: /\b100\s*(?:%|(?:percent|pratishat)\b)/i },
  { label: 'best', pattern: /\b(?:best doctor|number one|no\.?\s*1|#1|sabse best)\b/i },
  { label: 'before and after', pattern: /\bbefore[\s-]+and[\s-]+after\b/i },
  { label: 'testimonial', pattern: /\b(?:testimonial|my patient|meri patient|mera patient)\b/i },
  { label: 'fear', pattern: /\b(?:or else you|warna bahut|you will die)\b/i },
  { label: 'price', pattern: /₹|\b(?:rs\.?|inr)\s*\d|\b\d[\d,]*\s*(?:rupees|rs)\b|\bdiscounts?\b|%\s*off\b/i },
];

/** The same list, as an instruction for the model. neverClaim still runs after it. */
export const NEVER_WRITE =
  'Never write a cure, a guarantee, 100 percent, best or number one, a before-and-after promise, a patient testimonial, a fear tactic, or a price.';

const SENTENCE = /[^.!?\n।]+[.!?।]*/g;
const DENIED = /\b(?:no|not|never|cannot|can't|isn't|doesn't|don't|won't|nahi|nahin)\b/i;

/**
 * Words in something the doctor wrote that may be read as a claim the medical
 * council forbids. A question, and a sentence that denies the claim, are left
 * alone: "Does toothpaste cure pimples?" and "There is no cure" both teach.
 * A price is left out, because stating a fee is not a claim. A discount is.
 */
export function claimWordsIn(text: string): string[] {
  const found: string[] = [];
  for (const sentence of text.match(SENTENCE) ?? []) {
    if (sentence.trim().endsWith('?') || DENIED.test(sentence)) continue;
    for (const claim of NEVER_CLAIMS) {
      const pattern = claim.label === 'price' ? /\bdiscounts?\b|\d+\s*%\s*off\b/i : claim.pattern;
      const word = sentence.match(pattern)?.[0].trim();
      if (word && !found.some((known) => known.toLowerCase() === word.toLowerCase())) found.push(word);
    }
  }
  return found;
}

/** The first claim label found in the text, or null. */
export function neverClaim(text: string): string | null {
  for (const claim of NEVER_CLAIMS) {
    if (claim.pattern.test(text)) return claim.label;
  }
  return null;
}
