/**
 * Turns a short visit instruction into chart edits (cai-55).
 * Returns null when the line is too messy for this reader, so the model can try.
 * The model path still runs the same trace and the clinical post-check.
 * Values the doctor did not say stay off the edit.
 */

import { parseChartBundle, type ChartBundle, type ChartMedicineSeed } from './chart-bundle';
import { traceChartOperations } from './trace-edits';
import type { ChartEditOperation } from './edit-operations';

export const CHART_WROTE = 'I wrote what you said. Review the changes.';
export const CHART_WHICH = "Which one? I won't guess.";
export const CHART_LOCKED_PREFIX = 'This visit is locked';

const MEDICINES: readonly { pattern: RegExp; name: string }[] = [
  { pattern: /\b(?:pcm|paracetamol|crocin|dolo|calpol)\b/gi, name: 'Paracetamol' },
  { pattern: /\bmetformin\b/gi, name: 'Metformin' },
  { pattern: /\b(?:amoxicillin|augmentin|amox)\b/gi, name: 'Amoxicillin' },
];

const SYMPTOMS: readonly { pattern: RegExp; name: string }[] = [
  { pattern: /\bfever\b|\bbukhar\b|\bbukhaar\b/i, name: 'Fever' },
  { pattern: /\bbody ?ache\b|\bbadan dard\b/i, name: 'Body ache' },
  { pattern: /\bhead ?ache\b|\bsir dard\b|\bsar dard\b/i, name: 'Headache' },
  { pattern: /\bcough\b|\bkhansi\b/i, name: 'Cough' },
  { pattern: /\bvomiting\b|\bulti\b/i, name: 'Vomiting' },
  { pattern: /\bloose motions\b/i, name: 'Loose motions' },
];

const TESTS: readonly { pattern: RegExp; label: string }[] = [
  { pattern: /\bcbc\b/i, label: 'CBC' },
  { pattern: /\bmalaria\b/i, label: 'Malaria' },
  { pattern: /\busg\b/i, label: 'USG' },
  { pattern: /\bhba1c\b/i, label: 'HbA1c' },
  { pattern: /\blft\b/i, label: 'LFT' },
  { pattern: /\bkft\b/i, label: 'KFT' },
  { pattern: /\btsh\b/i, label: 'TSH' },
  { pattern: /\bcrp\b/i, label: 'CRP' },
  { pattern: /\besr\b/i, label: 'ESR' },
  { pattern: /\bwidal\b/i, label: 'Widal' },
  { pattern: /\burine\b/i, label: 'Urine routine' },
  { pattern: /\bchest x-?ray\b/i, label: 'Chest X-ray' },
];

export interface ChartRead {
  text: string;
  operations: ChartEditOperation[];
}

function finish(question: string, bundleText: string, text: string, operations: unknown[]): ChartRead {
  return {
    text,
    operations: traceChartOperations(operations, `${question}\n${bundleText}`),
  };
}

function locked(bundle: ChartBundle): ChartRead {
  return {
    text: `${CHART_LOCKED_PREFIX} (${bundle.lockReason}). I won't change it.`,
    operations: [],
  };
}

function frequencyIn(text: string): string | null {
  if (/\b(?:sos|prn|as needed|if needed)\b/i.test(text)) return 'PRN';
  if (/\b(?:bd|bid|twice)\b/i.test(text)) return 'BID';
  if (/\b(?:tds|tid|thrice|three times)\b/i.test(text)) return 'TID';
  if (/\bqid\b/i.test(text)) return 'QID';
  if (/\b(?:od|once daily|once a day)\b/i.test(text)) return 'OD';
  if (/\b(?:qhs|hs|at night)\b/i.test(text)) return 'QHS';
  if (/\bstat\b/i.test(text)) return 'STAT';
  return null;
}

function strengthIn(text: string): { strengthValue: number; strengthUnit: 'mg' | 'g' | 'mcg' | 'iu' | 'pct' } | null {
  const withUnit = text.match(/(\d+(?:\.\d+)?)\s*(mg|g|mcg|iu|%)/i);
  if (withUnit) {
    const unit = withUnit[2].toLowerCase();
    return {
      strengthValue: Number(withUnit[1]),
      strengthUnit: unit === '%' ? 'pct' : (unit as 'mg' | 'g' | 'mcg' | 'iu'),
    };
  }
  const bare = text.match(/(\d+(?:\.\d+)?)(?!\s*(?:day|days|week|weeks|month|months|din|hafte))/i);
  if (!bare) return null;
  const strengthValue = Number(bare[1]);
  if (!Number.isFinite(strengthValue) || strengthValue <= 0) return null;
  return { strengthValue, strengthUnit: 'mg' };
}

function durationIn(text: string): { durationValue: number; durationUnit: 'days' | 'weeks' | 'months' } | null {
  const normalized = text.replace(/\bdin\b/gi, 'days').replace(/\bhafte\b/gi, 'weeks');
  const match = normalized.match(/(\d+)\s*(day|days|week|weeks|month|months)/i);
  if (!match) return null;
  const word = match[2].toLowerCase();
  const durationUnit = word.startsWith('day') ? 'days' : word.startsWith('week') ? 'weeks' : 'months';
  return { durationValue: Number(match[1]), durationUnit };
}

function complaintDuration(text: string, name: string): string | undefined {
  const at = text.toLowerCase().search(name === 'Fever' ? /\b(?:fever|bukhar|bukhaar)\b/i : new RegExp(name, 'i'));
  const window = at < 0 ? text.slice(0, 32) : text.slice(at, at + 28);
  const duration = durationIn(window);
  if (!duration) return undefined;
  return `${duration.durationValue} ${duration.durationUnit}`;
}

function medicineValue(name: string, window: string): Record<string, unknown> {
  const value: Record<string, unknown> = { name };
  const strength = strengthIn(window);
  if (strength) Object.assign(value, strength);
  const frequencyCode = frequencyIn(window);
  if (frequencyCode) value.frequencyCode = frequencyCode;
  const duration = durationIn(window);
  if (duration) Object.assign(value, duration);
  return value;
}

function namedMedicines(question: string): Record<string, unknown>[] {
  const values: Record<string, unknown>[] = [];
  for (const medicine of MEDICINES) {
    const flags = new RegExp(medicine.pattern.source, 'gi');
    let match: RegExpExecArray | null = flags.exec(question);
    while (match) {
      values.push(medicineValue(medicine.name, question.slice(match.index, match.index + 42)));
      match = flags.exec(question);
    }
  }
  return values;
}

function dictation(question: string, bundle: ChartBundle): unknown[] {
  const operations: unknown[] = [];
  for (const symptom of SYMPTOMS) {
    if (!symptom.pattern.test(question)) continue;
    const duration = complaintDuration(question, symptom.name);
    operations.push({
      op: 'add',
      section: 'complaints',
      value: duration ? { name: symptom.name, duration } : { name: symptom.name },
      source: 'doctor',
    });
  }
  for (const value of namedMedicines(question)) {
    operations.push({ op: 'add', section: 'medicines', value, source: 'doctor' });
  }
  const ordering =
    operations.length > 0 || /\b(?:order|send|get|do|review|follow[- ]?up)\b/i.test(question);
  if (ordering) {
    for (const test of TESTS) {
      if (!test.pattern.test(question)) continue;
      operations.push({ op: 'add', section: 'investigations', value: { label: test.label }, source: 'doctor' });
    }
    if (/\bdengue\b/i.test(question)) {
      const label = /\bns1\b/i.test(question) ? 'Dengue NS1' : 'Dengue';
      operations.push({ op: 'add', section: 'investigations', value: { label }, source: 'doctor' });
    }
  }
  const follow = question
    .replace(/\bdin\b/gi, 'days')
    .match(/\b(?:review|follow[- ]?up|come back)\s+(?:in\s+)?(\d+)\s*(day|days|week|weeks|month|months)/i);
  if (follow) {
    const word = follow[2].toLowerCase();
    const unit = word.startsWith('day') ? 'days' : word.startsWith('week') ? 'weeks' : 'months';
    operations.push({
      op: 'change',
      section: 'followUp',
      value: { value: Number(follow[1]), unit },
      expected: bundle.draft.followUp,
      source: 'doctor',
    });
  }
  const pulse = question.match(/\b(?:hr|pulse|heart rate)\s+(\d{2,3})\b/i);
  if (pulse) {
    operations.push({
      op: 'change',
      section: 'vitals',
      itemId: 'hr',
      value: Number(pulse[1]),
      expected: bundle.draft.vitals.hr ?? null,
      source: 'doctor',
    });
  }
  const diagnosis = question.match(/\bdiagnosis\s+(?:is\s+)?([a-z][a-z0-9 ]{1,60})/i);
  if (diagnosis) {
    const label = diagnosis[1].split(/,| and | with /i)[0]?.trim();
    if (label) {
      operations.push({ op: 'add', section: 'diagnoses', value: { label }, source: 'doctor' });
    }
  }
  return operations;
}

function seedValue(seed: ChartMedicineSeed): Record<string, unknown> {
  const value: Record<string, unknown> = { name: seed.name };
  if (seed.strengthValue != null && seed.strengthValue > 0) {
    value.strengthValue = seed.strengthValue;
    if (seed.strengthUnit) value.strengthUnit = seed.strengthUnit;
  }
  if (seed.frequencyCode) value.frequencyCode = seed.frequencyCode;
  return value;
}

function matchesMention(name: string, mention: string): boolean {
  const left = name.toLowerCase();
  const right = mention.toLowerCase();
  if (left.includes(right) || right.includes(left)) return true;
  if (/\b(?:pcm|crocin|dolo|calpol|paracetamol)\b/i.test(right) && left === 'paracetamol') return true;
  return false;
}

function candidates(bundle: ChartBundle, mention: string): ChartMedicineSeed[] {
  return bundle.draft.medicines.filter((item) => matchesMention(item.name, mention));
}

function medicineChange(current: ChartMedicineSeed, mention: string, rest: string): unknown {
  const value = medicineValue(current.name, `${mention} ${rest}`);
  return {
    op: 'change',
    section: 'medicines',
    itemId: current.itemId,
    value,
    expected: { name: current.name },
    source: 'doctor',
  };
}

function describePrescription(bundle: ChartBundle): ChartRead {
  const names = bundle.draft.medicines.map((item) => item.name).filter((name) => name.length > 0);
  const text = names.length > 0 ? `On the prescription: ${names.join(', ')}.` : 'The prescription has no medicines yet.';
  return { text, operations: [] };
}

export function readChartInstruction(question: string, bundleText: string): ChartRead | null {
  const bundle = parseChartBundle(bundleText);
  const asked = question.trim();
  if (!asked) return null;

  if (/\bwhat(?:'s| is) on the (?:prescription|chart)\b/i.test(asked)) return describePrescription(bundle);
  if (/\bwhat (?:is|does|are)\b/i.test(asked)) return null;

  if (/\bwhich\b/i.test(asked)) {
    const mention = asked.replace(/^which\s+/i, '').replace(/\?+$/, '');
    if (candidates(bundle, mention).length > 1) return { text: CHART_WHICH, operations: [] };
  }

  const usual = asked.match(/\bthe usual for\s+(.+)/i);
  if (usual) {
    if (!bundle.writable) return locked(bundle);
    const wanted = usual[1].replace(/[?.]+$/, '').trim().toLowerCase();
    const template = bundle.templates.find((item) => item.name.toLowerCase() && wanted.includes(item.name.toLowerCase()));
    if (!template) return { text: "I can't see a template for that.", operations: [] };
    const operations: unknown[] = [];
    if (template.complaint) {
      operations.push({ op: 'add', section: 'complaints', value: { name: template.complaint }, source: 'template' });
    }
    if (template.medicine) {
      operations.push({ op: 'add', section: 'medicines', value: seedValue(template.medicine), source: 'template' });
    }
    for (const label of template.investigations) {
      operations.push({ op: 'add', section: 'investigations', value: { label }, source: 'template' });
    }
    return finish(asked, bundleText, CHART_WROTE, operations);
  }

  if (/\bsame as last time\b/i.test(asked)) {
    if (!bundle.writable) return locked(bundle);
    if (bundle.lastVisit.length === 0) return { text: "I can't see a last visit.", operations: [] };
    const operations = bundle.lastVisit.map((item) => ({
      op: 'add',
      section: 'medicines',
      value: seedValue(item),
      source: 'record',
    }));
    return finish(asked, bundleText, CHART_WROTE, operations);
  }

  const remove = asked.match(/\bremove\s+(?:the\s+)?(.+)/i);
  if (remove) {
    if (!bundle.writable) return locked(bundle);
    const target = remove[1].replace(/[?.]+$/, '').trim();
    if (/^second one$/i.test(target)) {
      const second = bundle.draft.medicines[1];
      if (!second?.itemId) return { text: "I can't see a second medicine.", operations: [] };
      return finish(asked, bundleText, CHART_WROTE, [
        { op: 'remove', section: 'medicines', itemId: second.itemId, expected: { name: second.name }, source: 'draft' },
      ]);
    }
    const investigation = bundle.draft.investigations.find((item) => item.label.toLowerCase().includes(target.toLowerCase()) || target.toLowerCase().includes(item.label.toLowerCase()));
    if (investigation) {
      return finish(asked, bundleText, CHART_WROTE, [
        { op: 'remove', section: 'investigations', itemId: investigation.itemId, expected: { label: investigation.label }, source: 'draft' },
      ]);
    }
    const found = candidates(bundle, target);
    if (found.length !== 1 || !found[0].itemId) return found.length > 1 ? { text: CHART_WHICH, operations: [] } : null;
    return finish(asked, bundleText, CHART_WROTE, [
      { op: 'remove', section: 'medicines', itemId: found[0].itemId, expected: { name: found[0].name }, source: 'draft' },
    ]);
  }

  const change = asked.match(/\bchange\s+(.+?)\s+to\s+(.+)/i);
  if (change) {
    if (!bundle.writable) return locked(bundle);
    const found = candidates(bundle, change[1]);
    if (found.length !== 1) return { text: CHART_WHICH, operations: [] };
    return finish(asked, bundleText, CHART_WROTE, [medicineChange(found[0], change[1], change[2])]);
  }

  const makeIt = asked.match(/\bmake it\s+(\d+(?:\.\d+)?)/i);
  if (makeIt) {
    if (!bundle.writable) return locked(bundle);
    if (bundle.draft.medicines.length !== 1) return { text: CHART_WHICH, operations: [] };
    const current = bundle.draft.medicines[0];
    return finish(asked, bundleText, CHART_WROTE, [medicineChange(current, current.name, makeIt[1])]);
  }

  const operations = dictation(asked, bundle);
  if (operations.length === 0) return null;
  if (!bundle.writable) return locked(bundle);
  return finish(asked, bundleText, CHART_WROTE, operations);
}
