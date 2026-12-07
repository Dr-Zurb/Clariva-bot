/**
 * prescribe-pad (pad-01): the doctor's visit-writing mode and the Prescribe
 * page's own section order and hidden list (PP-7, PP-10).
 *
 * A Prescribe section name is tab-qualified: `${tab}:${sectionId}`, e.g.
 * `objective:vitals`, `plan:medications`, `subjective:custom_block:<uuid>`.
 * The tab prefix makes each name point at exactly one section, because custom
 * sections share the `custom_block:<uuid>` form in all four tabs.
 * Mirrors the frontend placement key (`placementKey` in SectionPlacement.tsx).
 */

import { isSubjectiveSectionId } from './subjective-section-order';
import { isObjectiveSectionId } from './objective-section-order';
import { isAssessmentSectionId } from './assessment-section-order';
import { isPlanSectionId } from './plan-section-order';

export const VISIT_WRITING_MODE_VALUES = ['soap', 'prescribe'] as const;
export type VisitWritingMode = (typeof VISIT_WRITING_MODE_VALUES)[number];

/** Every account is in SOAP until its doctor switches (PT-3). */
export const DEFAULT_VISIT_WRITING_MODE: VisitWritingMode = 'soap';

export const PRESCRIBE_SECTION_TABS = [
  'subjective',
  'objective',
  'assessment',
  'plan',
] as const;
export type PrescribeSectionTab = (typeof PRESCRIBE_SECTION_TABS)[number];

export type PrescribeSectionName = `${PrescribeSectionTab}:${string}`;

/** Four tabs, each capped at 40 (static registry + custom blocks). */
export const PRESCRIBE_SECTION_ORDER_MAX = 160;

const TAB_CHECKS: Record<PrescribeSectionTab, (id: string) => boolean> = {
  subjective: isSubjectiveSectionId,
  objective: isObjectiveSectionId,
  assessment: isAssessmentSectionId,
  plan: isPlanSectionId,
};

export function isVisitWritingMode(value: unknown): value is VisitWritingMode {
  return value === 'soap' || value === 'prescribe';
}

/** True when `value` is `${tab}:${id}` and `id` is a section of that tab. */
export function isPrescribeSectionName(value: unknown): value is PrescribeSectionName {
  if (typeof value !== 'string') return false;
  const colon = value.indexOf(':');
  if (colon <= 0) return false;
  const tab = value.slice(0, colon);
  const sectionId = value.slice(colon + 1);
  if (!(PRESCRIBE_SECTION_TABS as readonly string[]).includes(tab)) return false;
  return TAB_CHECKS[tab as PrescribeSectionTab](sectionId);
}

/**
 * Read-side tolerance: dedupe and drop names that are no longer sections,
 * so a stored list never breaks the settings read. Preserves relative order.
 */
export function sanitizePrescribeSectionNames(
  raw: readonly unknown[],
): PrescribeSectionName[] {
  const seen = new Set<string>();
  const result: PrescribeSectionName[] = [];
  for (const name of raw) {
    if (!isPrescribeSectionName(name) || seen.has(name)) continue;
    seen.add(name);
    result.push(name);
  }
  return result;
}
