/**
 * Finds catalog names, doses, frequencies, and durations in text (cai-64).
 * cai-65 uses the same function on a reply. A match maps a name. It does not
 * add a medicine, a test, or a diagnosis the text did not mention.
 */

import {
  FREQUENCY_ALIASES,
  type CatalogMedicine,
  type NameCatalogs,
  currentNameCatalogs,
  findLabel,
  findMedicine,
  hasToken,
} from './name-catalog';

export interface ResolvedName {
  name: string;
  notInCatalog?: true;
}

export interface RecognizedMention {
  kind: 'medicine' | 'test' | 'diagnosis' | 'dose' | 'frequency' | 'duration';
  text: string;
  name?: string;
  inCatalog: boolean;
}

function favouriteHit(catalogs: NameCatalogs, name: string): boolean {
  const key = name.trim().toLowerCase();
  return catalogs.favourites.some((item) => item.trim().toLowerCase() === key);
}

export function resolveMedicineName(proposed: string, source: string, catalogs: NameCatalogs): ResolvedName | null {
  const entry = findMedicine(catalogs.medicines, proposed);
  if (entry) {
    const said = hasToken(source, entry.name) || entry.terms.some((term) => hasToken(source, term));
    if (!said && !favouriteHit(catalogs, entry.name) && !entry.terms.some((term) => favouriteHit(catalogs, term))) {
      return null;
    }
    return { name: entry.name };
  }
  if (hasToken(source, proposed) || favouriteHit(catalogs, proposed)) {
    return { name: proposed.trim(), notInCatalog: true };
  }
  return null;
}

function labelSaid(source: string, term: string): boolean {
  if (hasToken(source, term)) return true;
  const compact = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const needle = compact(term);
  return needle.length >= 4 && compact(source).includes(needle);
}

export function resolveCatalogLabel(
  rows: NameCatalogs['tests'],
  proposed: string,
  source: string,
  markUnknown: boolean
): ResolvedName | null {
  const entry = findLabel(rows, proposed);
  if (entry) {
    const said = labelSaid(source, entry.label) || entry.terms.some((term) => labelSaid(source, term)) || labelSaid(source, proposed);
    if (!said) return null;
    return { name: entry.label };
  }
  if (hasToken(source, proposed)) {
    return markUnknown ? { name: proposed.trim(), notInCatalog: true } : { name: proposed.trim() };
  }
  return null;
}

export function strengthIsSaid(
  entry: CatalogMedicine | null,
  source: string,
  value: number,
  unit: string | undefined
): boolean {
  const numberSaid = hasToken(source, String(value));
  if (numberSaid) {
    if (!unit || unit === 'mg') return true;
    const token = unit === 'pct' ? '%' : unit;
    return hasToken(source, token) || hasToken(source, unit);
  }
  return Boolean(
    entry?.strengths.some(
      (item) => item.value === value && (!unit || item.unit === unit) && hasToken(source, item.term)
    )
  );
}

function mentionsFrom(
  rows: { name: string; terms: readonly string[] }[],
  text: string,
  kind: RecognizedMention['kind']
): RecognizedMention[] {
  const found: RecognizedMention[] = [];
  const seen = new Set<string>();
  const ranked = [...rows].sort((a, b) => b.name.length - a.name.length);
  for (const row of ranked) {
    const terms = [...row.terms, row.name].sort((a, b) => b.length - a.length);
    for (const term of terms) {
      if (!hasToken(text, term)) continue;
      const key = `${kind}:${row.name.toLowerCase()}`;
      if (seen.has(key)) break;
      seen.add(key);
      found.push({ kind, text: term, name: row.name, inCatalog: true });
      break;
    }
  }
  return found;
}

export function recognizeNames(text: string, catalogs: NameCatalogs = currentNameCatalogs()): RecognizedMention[] {
  const found: RecognizedMention[] = [
    ...mentionsFrom(
      catalogs.medicines.map((item) => ({ name: item.name, terms: item.terms })),
      text,
      'medicine'
    ),
    ...mentionsFrom(
      catalogs.tests.map((item) => ({ name: item.label, terms: item.terms })),
      text,
      'test'
    ),
    ...mentionsFrom(
      catalogs.diagnoses.map((item) => ({ name: item.label, terms: item.terms })),
      text,
      'diagnosis'
    ),
  ];

  const dose = /\b\d+(?:\.\d+)?\s*(?:mg|g|mcg|iu|%|ml)\b/gi;
  for (const match of text.matchAll(dose)) {
    found.push({ kind: 'dose', text: match[0], inCatalog: false });
  }

  const duration = /\b(?:\d+\s*(?:days?|weeks?|months?|din)|x\s*\d+)\b/gi;
  for (const match of text.matchAll(duration)) {
    found.push({ kind: 'duration', text: match[0], inCatalog: false });
  }

  const seenFrequency = new Set<string>();
  for (const [code, aliases] of Object.entries(FREQUENCY_ALIASES)) {
    if (aliases.some((alias) => hasToken(text, alias)) && !seenFrequency.has(code)) {
      seenFrequency.add(code);
      found.push({ kind: 'frequency', text: code, name: code, inCatalog: true });
    }
  }
  return found;
}
