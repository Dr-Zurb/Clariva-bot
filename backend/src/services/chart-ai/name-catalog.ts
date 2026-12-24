/**
 * Catalog names the visit agent may trace (cai-64).
 * The order catalog is the frontend file, copied here as a snapshot that a
 * frontend test keeps identical. Drug short forms stay until the drug master
 * load merges the real rows. A catalog maps a name. It never adds a value.
 */

import { AsyncLocalStorage } from 'async_hooks';

import orderCatalogSnapshot from './order-catalog.snapshot.json';

export const FREQUENCY_ALIASES: Readonly<Record<string, readonly string[]>> = {
  PRN: ['prn', 'sos', 'as needed', 'if needed'],
  BID: ['bid', 'bd', 'twice', 'twice daily'],
  TID: ['tid', 'tds', 'thrice', 'three times'],
  QID: ['qid', 'four times'],
  OD: ['od', 'once daily', 'once a day', 'once'],
  QHS: ['qhs', 'hs', 'at night'],
  STAT: ['stat'],
  Q4H: ['q4h', 'every 4 hours'],
  Q6H: ['q6h', 'every 6 hours'],
  Q8H: ['q8h', 'every 8 hours'],
  Q12H: ['q12h', 'every 12 hours'],
  Q24H: ['q24h'],
  QW: ['qw', 'weekly', 'once a week'],
};

const FOOD_ALIASES: Readonly<Record<string, readonly string[]>> = {
  before_food: ['before food', 'before breakfast', 'before meals'],
  after_food: ['after food', 'after breakfast', 'after meals'],
  with_food: ['with food', 'with meals'],
  empty_stomach: ['empty stomach'],
  bedtime: ['bedtime', 'at bedtime'],
};

export interface CatalogStrength {
  term: string;
  value: number;
  unit: 'mg' | 'g' | 'mcg' | 'iu' | 'pct';
}

export interface CatalogMedicine {
  name: string;
  terms: readonly string[];
  strengths: readonly CatalogStrength[];
}

export interface CatalogLabel {
  label: string;
  terms: readonly string[];
}

export interface NameCatalogs {
  medicines: readonly CatalogMedicine[];
  tests: readonly CatalogLabel[];
  diagnoses: readonly CatalogLabel[];
  favourites: readonly string[];
  /** When true, a said diagnosis that is not in the list is marked not in catalog. */
  diagnosesLoaded: boolean;
}

/**
 * Short forms the keyword reader already writes, kept so a brand still traces
 * before the drug master answers. The master load adds its own rows on top.
 */
const DRUG_SEED: readonly CatalogMedicine[] = [
  {
    name: 'Paracetamol',
    terms: ['paracetamol', 'pcm', 'crocin', 'dolo', 'calpol', 'dolo 650', 'crocin 650'],
    strengths: [
      { term: 'dolo 650', value: 650, unit: 'mg' },
      { term: 'crocin 650', value: 650, unit: 'mg' },
    ],
  },
  {
    name: 'Azithromycin',
    terms: ['azithromycin', 'azithro'],
    strengths: [],
  },
  {
    name: 'Pantoprazole',
    terms: ['pantoprazole', 'pan', 'pan 40', 'pantocid'],
    strengths: [{ term: 'pan 40', value: 40, unit: 'mg' }],
  },
  {
    name: 'Metformin',
    terms: ['metformin', 'glycomet'],
    strengths: [],
  },
  {
    name: 'Cetirizine',
    terms: ['cetirizine'],
    strengths: [],
  },
  { name: 'Omeprazole', terms: ['omeprazole', 'omez'], strengths: [] },
  { name: 'Ranitidine', terms: ['ranitidine', 'rantac'], strengths: [] },
  { name: 'Ondansetron', terms: ['ondansetron', 'ondem'], strengths: [] },
  { name: 'Domperidone', terms: ['domperidone', 'domstal'], strengths: [] },
  { name: 'Mefenamic acid', terms: ['mefenamic acid', 'meftal', 'meftal spas'], strengths: [] },
  { name: 'Ibuprofen', terms: ['ibuprofen', 'combiflam'], strengths: [] },
  { name: 'Aceclofenac', terms: ['aceclofenac', 'zerodol'], strengths: [] },
  { name: 'Telmisartan', terms: ['telmisartan', 'telma'], strengths: [] },
  { name: 'Rosuvastatin', terms: ['rosuvastatin', 'rosuvas'], strengths: [] },
  { name: 'Levothyroxine', terms: ['levothyroxine', 'thyronorm'], strengths: [] },
  { name: 'Calcium', terms: ['calcium', 'shelcal'], strengths: [] },
  { name: 'Iron', terms: ['iron', 'orofer', 'orofer xt'], strengths: [] },
  { name: 'Vitamin C', terms: ['vitamin c', 'limcee'], strengths: [] },
  { name: 'Multivitamin', terms: ['multivitamin', 'supradyn'], strengths: [] },
  { name: 'Etofylline', terms: ['etofylline', 'deriphyllin'], strengths: [] },
  { name: 'Salbutamol', terms: ['salbutamol', 'asthalin'], strengths: [] },
];

const TESTS: readonly CatalogLabel[] = (orderCatalogSnapshot as CatalogLabel[]).map((row) => ({
  label: row.label,
  terms: row.terms.map((term) => term.toLowerCase()),
}));

const catalogContext = new AsyncLocalStorage<NameCatalogs>();

export function defaultNameCatalogs(): NameCatalogs {
  return {
    medicines: DRUG_SEED,
    tests: TESTS,
    diagnoses: [],
    favourites: [],
    diagnosesLoaded: false,
  };
}

export function currentNameCatalogs(): NameCatalogs {
  return catalogContext.getStore() ?? defaultNameCatalogs();
}

export function nameCatalogsActive(): boolean {
  return catalogContext.getStore() !== undefined;
}

export function runWithNameCatalogs<T>(catalogs: NameCatalogs, fn: () => T): T {
  return catalogContext.run(catalogs, fn);
}

export function mergeMedicines(
  base: readonly CatalogMedicine[],
  extra: readonly CatalogMedicine[]
): CatalogMedicine[] {
  const byName = new Map<string, CatalogMedicine>();
  for (const item of [...base, ...extra]) {
    const key = item.name.trim().toLowerCase();
    const current = byName.get(key);
    if (!current) {
      byName.set(key, {
        name: item.name.trim(),
        terms: [...new Set(item.terms.map((term) => term.toLowerCase()))],
        strengths: [...item.strengths],
      });
      continue;
    }
    byName.set(key, {
      name: current.name,
      terms: [...new Set([...current.terms, ...item.terms.map((term) => term.toLowerCase())])],
      strengths: [...current.strengths, ...item.strengths],
    });
  }
  return [...byName.values()];
}

export function foodTimingTraces(source: string, code: string): boolean {
  const aliases = FOOD_ALIASES[code] ?? [code.replace(/_/g, ' ')];
  return aliases.some((alias) => hasToken(source, alias));
}

export function frequencyTraces(source: string, code: string): boolean {
  const aliases = FREQUENCY_ALIASES[code] ?? [code.toLowerCase()];
  return aliases.some((alias) => hasToken(source, alias));
}

export function hasToken(source: string, token: string): boolean {
  const text = token.trim().toLowerCase();
  if (!text) return false;
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, 'i').test(source);
}

/** "xray", "x ray", and "x-ray" are one word here. */
function labelKey(text: string): string {
  return text.trim().toLowerCase().replace(/\bx[\s-]?ray\b/g, 'xray');
}

export function findLabel(rows: readonly CatalogLabel[], name: string): CatalogLabel | null {
  const key = labelKey(name);
  if (!key) return null;
  return rows.find((row) => labelKey(row.label) === key || row.terms.some((term) => labelKey(term) === key)) ?? null;
}

export function findMedicine(rows: readonly CatalogMedicine[], name: string): CatalogMedicine | null {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  return (
    rows.find(
      (row) => row.name.toLowerCase() === key || row.terms.some((term) => term.toLowerCase() === key)
    ) ?? null
  );
}
