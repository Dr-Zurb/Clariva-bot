/**
 * Exam cards the doctor keeps on the Examination section, in their order
 * (migration 305). An empty list means the starting cards for the doctor's
 * speciality, which the client works out.
 *
 * The list of cards is the client's (`exam-schema.ts`, `extra-exam-cards.ts`),
 * so only the shape of a card id is checked here. An id the client does not
 * know is ignored there.
 */

export const EXAM_CARDS_MAX = 60;

const EXAM_CARD_ID = /^[a-z][a-z0-9_:-]{0,63}$/;

export function isExamCardId(value: unknown): value is string {
  return typeof value === 'string' && EXAM_CARD_ID.test(value);
}

/** Read-side tolerance: a bad stored entry never breaks the settings read. */
export function sanitizeExamCards(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter(isExamCardId))).slice(0, EXAM_CARDS_MAX);
}
