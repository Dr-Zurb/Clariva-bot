/**
 * Drops a chart value that is not in the doctor's words, the draft, the record,
 * a template, or a favourite (cai-64). A catalog maps a brand to its name.
 * A dose they did not say is cleared, not invented. Rejected values are not logged.
 */

import { CHART_VITAL_KEYS, parseChartEditOperations, type ChartEditOperation } from './edit-operations';
import {
  type CatalogMedicine,
  type NameCatalogs,
  FREQUENCY_ALIASES,
  currentNameCatalogs,
  findMedicine,
  foodTimingTraces,
  frequencyTraces,
  hasToken,
} from './name-catalog';
import { recognizeNames, resolveCatalogLabel, resolveMedicineName, strengthIsSaid } from './name-recognizer';

export function textTraces(source: string, value: string): boolean {
  const text = value.trim().toLowerCase();
  if (!text) return false;
  if (hasToken(source, text)) return true;
  return text.split(/\s+/).every((word) => word.length < 3 || hasToken(source, word));
}

function numberTraces(source: string, value: number): boolean {
  return hasToken(source, String(value));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

const SECTION_ALIAS: Record<string, string> = {
  test: 'investigations',
  tests: 'investigations',
  lab: 'investigations',
  labs: 'investigations',
  order: 'investigations',
  orders: 'investigations',
  medicine: 'medicines',
  drug: 'medicines',
  drugs: 'medicines',
  complaint: 'complaints',
  symptom: 'complaints',
  symptoms: 'complaints',
  diagnosis: 'diagnoses',
  followup: 'followUp',
  'follow-up': 'followUp',
  note: 'clinicalNotes',
  notes: 'clinicalNotes',
};

function sectionName(section: string): string {
  return SECTION_ALIAS[section.trim()] ?? section;
}

function canonicalFrequency(raw: string, source: string): string | null {
  const text = raw.trim().toLowerCase();
  for (const [code, aliases] of Object.entries(FREQUENCY_ALIASES)) {
    if ((code.toLowerCase() === text || aliases.some((alias) => alias === text)) && frequencyTraces(source, code)) {
      return code;
    }
  }
  return null;
}

function foodFromWords(words: string): string | null {
  if (/before (?:food|breakfast|meals)/i.test(words)) return 'before_food';
  if (/after (?:food|breakfast|meals)/i.test(words)) return 'after_food';
  if (/with food/i.test(words)) return 'with_food';
  if (/empty stomach/i.test(words)) return 'empty_stomach';
  if (/bedtime/i.test(words)) return 'bedtime';
  return null;
}

function durationTraces(source: string, value: number, unit: unknown): boolean {
  if (!numberTraces(source, value)) return false;
  if (unit === 'days') {
    return hasToken(source, 'day') || hasToken(source, 'days') || hasToken(source, 'din') || new RegExp(`\\bx\\s*${value}\\b`, 'i').test(source);
  }
  if (unit === 'weeks') return hasToken(source, 'week') || hasToken(source, 'weeks');
  if (unit === 'months') return hasToken(source, 'month') || hasToken(source, 'months');
  return false;
}

function scrubMedicine(value: Record<string, unknown>, source: string, catalogs: NameCatalogs): Record<string, unknown> | null {
  const name = typeof value.name === 'string' ? value.name : '';
  const resolved = resolveMedicineName(name, source, catalogs);
  if (!resolved) return null;
  const entry: CatalogMedicine | null = findMedicine(catalogs.medicines, resolved.name);
  const next: Record<string, unknown> = { name: resolved.name };
  if (resolved.notInCatalog) next.notInCatalog = true;
  if (typeof value.strengthValue === 'number' && strengthIsSaid(entry, source, value.strengthValue, typeof value.strengthUnit === 'string' ? value.strengthUnit : undefined)) {
    next.strengthValue = value.strengthValue;
    if (value.strengthUnit === 'mg' || value.strengthUnit === 'g' || value.strengthUnit === 'mcg' || value.strengthUnit === 'iu' || value.strengthUnit === 'pct') {
      if (!value.strengthUnit || value.strengthUnit === 'mg' || hasToken(source, value.strengthUnit === 'pct' ? '%' : value.strengthUnit) || entry?.strengths.some((item) => item.value === value.strengthValue && item.unit === value.strengthUnit && hasToken(source, item.term))) {
        next.strengthUnit = value.strengthUnit;
      }
    }
  }
  if (typeof value.doseQty === 'number' && numberTraces(source, value.doseQty)) {
    next.doseQty = value.doseQty;
    if (typeof value.doseUnit === 'string' && hasToken(source, value.doseUnit)) next.doseUnit = value.doseUnit;
  }
  if (typeof value.frequencyCode === 'string') {
    const code = canonicalFrequency(value.frequencyCode, source);
    if (code) next.frequencyCode = code;
    else {
      const food = foodFromWords(value.frequencyCode);
      if (food && foodTimingTraces(source, food)) next.foodTiming = food;
    }
  }
  if (typeof value.durationValue === 'number' && durationTraces(source, value.durationValue, value.durationUnit)) {
    next.durationValue = value.durationValue;
    if (value.durationUnit === 'days' || value.durationUnit === 'weeks' || value.durationUnit === 'months') {
      next.durationUnit = value.durationUnit;
    }
  }
  if (typeof value.foodTiming === 'string' && foodTimingTraces(source, value.foodTiming)) {
    next.foodTiming = value.foodTiming;
  }
  if (typeof value.instructions === 'string' && textTraces(source, value.instructions)) {
    next.instructions = value.instructions;
  }
  return next;
}

function scrubLabel(
  section: 'investigations' | 'diagnoses',
  value: Record<string, unknown>,
  source: string,
  catalogs: NameCatalogs
): Record<string, unknown> | undefined {
  const label = typeof value.label === 'string' ? value.label : '';
  const rows = section === 'investigations' ? catalogs.tests : catalogs.diagnoses;
  const markUnknown = section === 'investigations' || catalogs.diagnosesLoaded;
  const resolved = resolveCatalogLabel(rows, label, source, markUnknown);
  if (!resolved) return undefined;
  return resolved.notInCatalog ? { label: resolved.name, notInCatalog: true } : { label: resolved.name };
}

function scrubValue(section: string, value: unknown, source: string, catalogs: NameCatalogs): unknown | undefined {
  if (section === 'medicines') {
    const row = asRecord(value);
    if (!row) return undefined;
    return scrubMedicine(row, source, catalogs) ?? undefined;
  }
  if (section === 'complaints') {
    const row = asRecord(value);
    if (!row || typeof row.name !== 'string' || !row.name.trim()) return undefined;
    const next: Record<string, unknown> = { name: row.name };
    if (typeof row.duration === 'string' && row.duration.trim()) {
      const numbers = row.duration.match(/\d+/g) ?? [];
      if (numbers.every((item) => numberTraces(source, Number(item)))) next.duration = row.duration;
    }
    return next;
  }
  if (section === 'diagnoses' || section === 'investigations') {
    const row = asRecord(value);
    if (!row) return undefined;
    return scrubLabel(section, row, source, catalogs);
  }
  if (section === 'examination' || section === 'advice' || section === 'clinicalNotes') {
    if (typeof value !== 'string' || !value.trim()) return undefined;
    return value;
  }
  if (section === 'referral') {
    if (typeof value !== 'string' || !textTraces(source, value)) return undefined;
    return value;
  }
  if (section === 'vitals') {
    if (typeof value !== 'number' || !numberTraces(source, value)) return undefined;
    return value;
  }
  if (section === 'followUp') {
    const row = asRecord(value);
    if (!row) return undefined;
    if (typeof row.value === 'number' && !numberTraces(source, row.value)) return undefined;
    return value;
  }
  return undefined;
}

function nameAllowed(label: string, source: string, catalogs: NameCatalogs): boolean {
  if (textTraces(source, label)) return true;
  if (resolveMedicineName(label, source, catalogs)) return true;
  if (resolveCatalogLabel(catalogs.tests, label, source, true)) return true;
  if (resolveCatalogLabel(catalogs.diagnoses, label, source, catalogs.diagnosesLoaded)) return true;
  return false;
}

function vitalKey(text: string): (typeof CHART_VITAL_KEYS)[number] | null {
  if (/\b(?:temp(?:erature)?|tempc)\b/i.test(text)) return 'tempC';
  if (/\b(?:pulse|heart rate|\bhr\b)/i.test(text)) return 'hr';
  if (/\b(?:spo2|oxygen|saturation)\b/i.test(text)) return 'spo2';
  if (/\bsystolic\b/i.test(text)) return 'bpSystolic';
  if (/\bdiastolic\b/i.test(text)) return 'bpDiastolic';
  if (/\bweight\b/i.test(text)) return 'weightKg';
  if (/\bheight\b/i.test(text)) return 'heightCm';
  if (/\b(?:respiratory rate|\brr\b)\b/i.test(text)) return 'rr';
  if (/\b(?:glucose|\brbs\b|sugar)\b/i.test(text)) return 'glucoseMgDl';
  return null;
}

function vitalNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const row = asRecord(value);
  if (row && typeof row.value === 'number' && Number.isFinite(row.value)) return row.value;
  return undefined;
}

function textOf(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  const row = asRecord(value);
  if (!row) return '';
  if (typeof row.label === 'string') return row.label.trim();
  if (typeof row.text === 'string') return row.text.trim();
  if (typeof row.name === 'string') return row.name.trim();
  return '';
}

function referralTarget(source: string): string | null {
  const match = source.match(/\brefer(?:red|ral)?\s+to\s+([A-Za-z][A-Za-z0-9 ]{0,40})/i);
  const target = match?.[1]?.trim().replace(/[.?!]+$/, '') ?? '';
  return target && textTraces(source, target) ? target : null;
}

function followValue(value: unknown, source: string): Record<string, unknown> | null {
  const row = asRecord(value);
  if (row && typeof row.unit === 'string' && (typeof row.value === 'number' || row.value === null)) {
    return { value: row.value, unit: row.unit };
  }
  if (/\b(?:sos|as needed|if needed|prn|come if needed)\b/i.test(source) && !/\d+\s*(?:day|days|week|weeks|month|months|din)\b/i.test(source)) {
    return { value: null, unit: 'as_needed' };
  }
  const match = `${textOf(value)} ${source}`.match(/(\d+)\s*(day|days|week|weeks|month|months|din|hafte)/i);
  if (!match || !numberTraces(source, Number(match[1]))) return null;
  const word = match[2].toLowerCase();
  const unit = word.startsWith('week') || word === 'hafte' ? 'weeks' : word.startsWith('month') ? 'months' : 'days';
  return { value: Number(match[1]), unit };
}

function singleton(
  row: Record<string, unknown>,
  section: string,
  value: unknown,
  expected: unknown,
  itemId?: string
): Record<string, unknown> {
  return {
    op: 'change',
    section,
    ...(itemId ? { itemId } : {}),
    value,
    expected: row.expected !== undefined ? row.expected : expected,
    source: typeof row.source === 'string' ? row.source : 'doctor',
  };
}

function expandVitals(row: Record<string, unknown>, source: string): unknown[] {
  const known = CHART_VITAL_KEYS.find((key) => key === row.itemId);
  const number = vitalNumber(row.value);
  if (known && number !== undefined) return [singleton(row, 'vitals', number, null, known)];
  const name = typeof row.itemId === 'string' ? row.itemId : textOf(row.value);
  const bp = source.match(/\b(?:bp|blood pressure)\s*(\d{2,3})\s*\/\s*(\d{2,3})\b/i);
  if (bp && (name.length === 0 || /\bbp|blood/i.test(name))) {
    return [
      singleton(row, 'vitals', Number(bp[1]), null, 'bpSystolic'),
      singleton(row, 'vitals', Number(bp[2]), null, 'bpDiastolic'),
    ];
  }
  const key = vitalKey(name || source);
  if (!key || number === undefined) return [];
  return [singleton(row, 'vitals', number, null, key)];
}

/** The model often sends add, or a nested value, for a field the chart stores as change. */
function expandItem(raw: unknown, source: string): unknown[] {
  const row = asRecord(raw);
  if (!row || typeof row.section !== 'string' || row.op === 'remove') return [raw];
  const section = sectionName(row.section);
  if (section !== row.section) row.section = section;
  if (section === 'vitals') return expandVitals(row, source);
  const referred = referralTarget(source);
  if (referred && section !== 'complaints' && section !== 'medicines' && section !== 'investigations' && section !== 'diagnoses') {
    return [singleton(row, 'referral', referred, '')];
  }
  if (section === 'followUp') {
    const value = followValue(row.value, source);
    return value ? [singleton(row, 'followUp', value, { value: null, unit: null })] : [];
  }
  if (section === 'advice' || section === 'examination' || section === 'clinicalNotes' || section === 'referral') {
    const text = textOf(row.value);
    return text ? [singleton(row, section, text, '')] : [];
  }
  return [raw];
}

function scrubOperation(raw: unknown, source: string, catalogs: NameCatalogs): unknown | null {
  const row = asRecord(raw);
  if (!row) return null;
  const section = typeof row.section === 'string' ? row.section : '';
  const op = row.op;
  if (op === 'remove') {
    const expected = asRecord(row.expected);
    const label = typeof expected?.name === 'string' ? expected.name : typeof expected?.label === 'string' ? expected.label : '';
    if (label && !nameAllowed(label, source, catalogs)) return null;
    return raw;
  }
  if (row.value === undefined) return raw;
  const value = scrubValue(section, row.value, source, catalogs);
  if (value === undefined) return null;
  // The model sometimes leaves the label out. The value above still traced to the doctor's words.
  return { ...row, value, source: row.source ?? 'doctor' };
}

export function traceChartOperations(
  raw: unknown,
  source: string,
  catalogs: NameCatalogs = currentNameCatalogs()
): ChartEditOperation[] {
  if (!Array.isArray(raw)) return [];
  const kept: ChartEditOperation[] = [];
  for (const item of raw) {
    for (const shaped of expandItem(item, source)) {
      const scrubbed = scrubOperation(shaped, source, catalogs);
      if (!scrubbed) continue;
      const parsed = parseChartEditOperations([scrubbed]);
      if (parsed.ok) kept.push(parsed.operations[0]);
    }
  }
  return kept.slice(0, 40);
}

const FILL_SKIP =
  /[?]|\b(?:explain|what|which|remove|change|make it|same as|the usual|caption|write|undo|thanks|hey|hello|bruh)\b/i;

function sameLine(source: string, term: string): boolean {
  const compact = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return compact(source) === compact(term);
}

/** When a document turn names one catalog medicine or test and sends no change, keep that item. */
export function fillSaidItem(source: string, catalogs: NameCatalogs = currentNameCatalogs()): ChartEditOperation[] {
  if (FILL_SKIP.test(source)) return [];
  const mentions = recognizeNames(source, catalogs);
  const tests = mentions.filter((item) => item.kind === 'test' && item.name);
  const testNames = [...new Set(tests.map((item) => item.name as string))];
  if (testNames.length === 1) {
    const label = testNames[0];
    const row = catalogs.tests.find((item) => item.label === label);
    const terms = [label, ...(row?.terms ?? [])];
    if (terms.some((term) => sameLine(source, term))) {
      return traceChartOperations(
        [{ op: 'add', section: 'investigations', value: { label }, source: 'doctor' }],
        source,
        catalogs
      );
    }
  }
  const medicines = mentions.filter((item) => item.kind === 'medicine' && item.name);
  const medicineNames = [...new Set(medicines.map((item) => item.name as string))];
  const frequency = mentions.find((item) => item.kind === 'frequency');
  const strength = source.match(/\b(\d+(?:\.\d+)?)(?:\s*(mg|g|mcg|iu))?\b/i);
  if (medicineNames.length !== 1 || (!frequency && !strength)) return [];
  const mention = medicines.find((item) => item.name === medicineNames[0]);
  if (!mention?.name) return [];
  const value: Record<string, unknown> = { name: mention.name };
  if (strength && strengthIsSaid(null, source, Number(strength[1]), strength[2]?.toLowerCase())) {
    value.strengthValue = Number(strength[1]);
    if (strength[2]) value.strengthUnit = strength[2].toLowerCase();
  }
  if (frequency?.name && frequencyTraces(source, frequency.name)) value.frequencyCode = frequency.name;
  const duration = source.match(/\b(?:x\s*)?(\d+)\s*(day|days|week|weeks|month|months|din)\b/i);
  if (duration && numberTraces(source, Number(duration[1]))) {
    value.durationValue = Number(duration[1]);
    const word = duration[2].toLowerCase();
    value.durationUnit = word.startsWith('week') ? 'weeks' : word.startsWith('month') ? 'months' : 'days';
  }
  return traceChartOperations([{ op: 'add', section: 'medicines', value, source: 'doctor' }], source, catalogs);
}
