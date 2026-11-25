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
  { label: '100 percent', pattern: /\b100\s*(?:%|percent|pratishat)\b/i },
  { label: 'best', pattern: /\b(?:best doctor|number one|no\.?\s*1|#1|sabse best)\b/i },
  { label: 'before and after', pattern: /\bbefore[\s-]+and[\s-]+after\b/i },
  { label: 'testimonial', pattern: /\b(?:testimonial|my patient|meri patient|mera patient)\b/i },
  { label: 'fear', pattern: /\b(?:or else you|warna bahut|you will die)\b/i },
  { label: 'price', pattern: /₹|\b(?:rs\.?|inr)\s*\d|\b\d[\d,]*\s*(?:rupees|rs)\b|\b(?:discount|%\s*off)\b/i },
];

/** The first claim label found in the text, or null. */
export function neverClaim(text: string): string | null {
  for (const claim of NEVER_CLAIMS) {
    if (claim.pattern.test(text)) return claim.label;
  }
  return null;
}
