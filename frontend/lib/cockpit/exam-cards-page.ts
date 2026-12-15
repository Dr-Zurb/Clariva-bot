/**
 * Which exam cards are on the Examination section.
 *
 * The doctor keeps a list of cards, in their own order, on their account
 * (`exam_cards`, migration 305). Until they change it, it is the starting list
 * of their speciality. The list decides only which *empty* cards show: a card
 * with something written is always on the page, and typing reaches every card.
 */

import {
  EXAM_CORE_SYSTEMS,
  EXAM_EXTRA_SYSTEMS,
  type ExamSystemDefinition,
} from "@/lib/cockpit/exam-schema";
import { startingExamCards } from "@/lib/cockpit/speciality-page";

export interface ExamCardSettings {
  /** The doctor's own list. Empty = the starting cards for the speciality. */
  saved: string[];
  specialty: string | null;
}

/** Every card a doctor can keep, in the order the panel lists the rest. */
export const ALL_EXAM_CARDS: readonly ExamSystemDefinition[] = [
  ...EXAM_CORE_SYSTEMS,
  ...EXAM_EXTRA_SYSTEMS,
];

const isCard = (id: string): boolean => ALL_EXAM_CARDS.some((card) => card.systemId === id);

/** The cards that are on the page for every visit, in the doctor's order. */
export function keptExamCards(settings: ExamCardSettings | null): string[] {
  const saved = Array.from(new Set(settings?.saved ?? [])).filter(isCard);
  return saved.length > 0 ? saved : startingExamCards(settings?.specialty);
}

/** One place up or down. Null at either end. */
export function stepExamCard(
  kept: readonly string[],
  id: string,
  direction: "up" | "down",
): string[] | null {
  const from = kept.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= kept.length) return null;
  const next = [...kept];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Saves the doctor's list. Throws when the save fails, so the caller can say so. */
export async function saveExamCards(token: string, cards: string[]): Promise<void> {
  const { patchDoctorSettings } = await import("@/lib/api");
  await patchDoctorSettings(token, { exam_cards: cards });
}
