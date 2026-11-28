/**
 * The text the chart skill reads. Facts, then the draft.
 * This file does not load a record and does not log.
 */

export interface ChartMedicineSeed {
  itemId?: string;
  name: string;
  strengthValue: number | null;
  strengthUnit: 'mg' | 'g' | 'mcg' | 'iu' | 'pct' | null;
  frequencyCode: string | null;
  durationValue: number | null;
  durationUnit: 'days' | 'weeks' | 'months' | null;
}

export interface ChartTemplateSeed {
  name: string;
  complaint: string | null;
  medicine: ChartMedicineSeed | null;
  investigations: string[];
}

export interface ChartDraftView {
  complaints: { itemId: string; name: string; duration: string | null }[];
  medicines: ChartMedicineSeed[];
  diagnoses: { itemId: string; label: string }[];
  investigations: { itemId: string; label: string }[];
  examination: string;
  advice: string;
  clinicalNotes: string;
  referral: string;
  followUp: { value: number | null; unit: 'days' | 'weeks' | 'months' | 'as_needed' | null };
  vitals: Record<string, number | null>;
}

export interface ChartBundle {
  writable: boolean;
  lockReason: string;
  templates: ChartTemplateSeed[];
  lastVisit: ChartMedicineSeed[];
  draft: ChartDraftView;
  raw: string;
}

const EMPTY_DRAFT: ChartDraftView = {
  complaints: [],
  medicines: [],
  diagnoses: [],
  investigations: [],
  examination: '',
  advice: '',
  clinicalNotes: '',
  referral: '',
  followUp: { value: null, unit: null },
  vitals: {},
};

function lineValue(raw: string, label: string): string {
  const match = raw.match(new RegExp(`^${label}:\\s*(.*)$`, 'im'));
  return match?.[1]?.trim() ?? '';
}

function unitOf(raw: string | undefined): ChartMedicineSeed['strengthUnit'] {
  const unit = (raw ?? '').toLowerCase();
  if (unit === 'mg' || unit === 'g' || unit === 'mcg' || unit === 'iu') return unit;
  if (unit === '%' || unit === 'pct') return 'pct';
  return null;
}

function frequencyOf(raw: string | undefined): string | null {
  const code = (raw ?? '').toUpperCase();
  if (['OD', 'BID', 'TID', 'QID', 'QHS', 'PRN', 'STAT'].includes(code)) return code;
  return null;
}

function durationUnitOf(raw: string | undefined): ChartMedicineSeed['durationUnit'] {
  const unit = (raw ?? '').toLowerCase();
  if (unit === 'days' || unit === 'weeks' || unit === 'months') return unit;
  return null;
}

function medicineFromParts(parts: Map<string, string>, name: string): ChartMedicineSeed | null {
  if (!name) return null;
  const strength = Number(parts.get('strength'));
  return {
    name,
    strengthValue: Number.isFinite(strength) && strength > 0 ? strength : null,
    strengthUnit: unitOf(parts.get('unit')),
    frequencyCode: frequencyOf(parts.get('frequency')),
    durationValue: null,
    durationUnit: null,
  };
}

function partsOf(body: string): Map<string, string> {
  const parts = new Map<string, string>();
  for (const piece of body.split('|')) {
    const [key, value] = piece.split(':');
    if (!key || value == null) continue;
    parts.set(key.trim().toLowerCase(), value.trim());
  }
  return parts;
}

function templatesFrom(raw: string): ChartTemplateSeed[] {
  const found: ChartTemplateSeed[] = [];
  for (const match of raw.matchAll(/^Template:\s*(.+)$/gim)) {
    const parts = partsOf(match[1] ?? '');
    const name = parts.get('name') ?? (match[1] ?? '').split('|')[0]?.trim() ?? '';
    const medicineName = parts.get('medicine') ?? '';
    const investigations = (parts.get('investigations') ?? '')
      .split(';')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    found.push({
      name,
      complaint: parts.get('complaint') || null,
      medicine: medicineFromParts(parts, medicineName),
      investigations,
    });
  }
  return found;
}

function lastVisitFrom(raw: string): ChartMedicineSeed[] {
  const found: ChartMedicineSeed[] = [];
  for (const match of raw.matchAll(/^Last visit:\s*(.+)$/gim)) {
    const parts = partsOf(match[1] ?? '');
    const medicine = medicineFromParts(parts, parts.get('medicine') ?? '');
    if (medicine) found.push(medicine);
  }
  return found;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

function draftFrom(raw: string): ChartDraftView {
  const at = raw.indexOf('On screen:');
  if (at < 0) return EMPTY_DRAFT;
  const json = raw.slice(at + 'On screen:'.length).trim();
  if (!json.startsWith('{')) return EMPTY_DRAFT;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as unknown;
  } catch {
    return EMPTY_DRAFT;
  }
  const row = asRecord(parsed);
  if (!row) return EMPTY_DRAFT;
  const complaints = Array.isArray(row.complaints) ? row.complaints : [];
  const medicines = Array.isArray(row.medicines) ? row.medicines : [];
  const diagnoses = Array.isArray(row.diagnoses) ? row.diagnoses : [];
  const investigations = Array.isArray(row.investigations) ? row.investigations : [];
  const follow = asRecord(row.followUp);
  const vitals = asRecord(row.vitals) ?? {};
  return {
    complaints: complaints.flatMap((item) => {
      const one = asRecord(item);
      if (!one || typeof one.name !== 'string' || typeof one.itemId !== 'string') return [];
      return [{ itemId: one.itemId, name: one.name, duration: typeof one.duration === 'string' ? one.duration : null }];
    }),
    medicines: medicines.flatMap((item) => {
      const one = asRecord(item);
      if (!one || typeof one.name !== 'string') return [];
      const strength = typeof one.strengthValue === 'number' ? one.strengthValue : null;
      return [
        {
          itemId: typeof one.itemId === 'string' ? one.itemId : undefined,
          name: one.name,
          strengthValue: strength,
          strengthUnit: unitOf(typeof one.strengthUnit === 'string' ? one.strengthUnit : undefined),
          frequencyCode: frequencyOf(typeof one.frequencyCode === 'string' ? one.frequencyCode : undefined),
          durationValue: typeof one.durationValue === 'number' ? one.durationValue : null,
          durationUnit: durationUnitOf(typeof one.durationUnit === 'string' ? one.durationUnit : undefined),
        },
      ];
    }),
    diagnoses: diagnoses.flatMap((item) => {
      const one = asRecord(item);
      if (!one || typeof one.label !== 'string' || typeof one.itemId !== 'string') return [];
      return [{ itemId: one.itemId, label: one.label }];
    }),
    investigations: investigations.flatMap((item) => {
      const one = asRecord(item);
      if (!one || typeof one.label !== 'string' || typeof one.itemId !== 'string') return [];
      return [{ itemId: one.itemId, label: one.label }];
    }),
    examination: typeof row.examination === 'string' ? row.examination : '',
    advice: typeof row.advice === 'string' ? row.advice : '',
    clinicalNotes: typeof row.clinicalNotes === 'string' ? row.clinicalNotes : '',
    referral: typeof row.referral === 'string' ? row.referral : '',
    followUp: {
      value: follow && typeof follow.value === 'number' ? follow.value : null,
      unit:
        follow && (follow.unit === 'days' || follow.unit === 'weeks' || follow.unit === 'months' || follow.unit === 'as_needed')
          ? follow.unit
          : null,
    },
    vitals: Object.fromEntries(
      Object.entries(vitals).map(([key, value]) => [key, typeof value === 'number' ? value : null])
    ),
  };
}

export function parseChartBundle(raw: string): ChartBundle {
  const writableLine = lineValue(raw, 'Writable').toLowerCase();
  return {
    writable: writableLine === 'yes',
    lockReason: lineValue(raw, 'Lock') || 'undetermined',
    templates: templatesFrom(raw),
    lastVisit: lastVisitFrom(raw),
    draft: draftFrom(raw),
    raw,
  };
}

export function formatChartFacts(input: {
  writable: boolean;
  lockReason: string;
  allergies: readonly string[];
  conditions: readonly string[];
  medicines: readonly string[];
  vitals: string;
  templates: readonly string[];
  lastVisit: readonly string[];
}): string {
  return [
    `Writable: ${input.writable ? 'yes' : 'no'}`,
    `Lock: ${input.lockReason}`,
    `Allergies: ${input.allergies.join(', ')}`,
    `Conditions: ${input.conditions.join(', ')}`,
    `Medicines on file: ${input.medicines.join(', ')}`,
    `Vitals: ${input.vitals}`,
    ...input.templates,
    ...input.lastVisit,
  ].join('\n');
}
