/** What a doctor reads about AxoAid questions. One place, so a visit and every page agree. */

import { HALO_SENSE_NAME } from "@/lib/liora/name";

export interface QuestionsLeft {
  /** Left now. For a free doctor, the smaller of today's and the total. */
  asksLeft: number;
  /** Left in total on the free start. Not set for a paying doctor. */
  freeLeft?: number | null;
}

const SAY_FROM_TODAY = 20;
const SAY_FROM_FREE = 30;

/** Null while there are plenty left, and when none are. */
export function questionsLeftLine({ asksLeft, freeLeft }: QuestionsLeft): string | null {
  const total = freeLeft != null && freeLeft <= asksLeft;
  if (asksLeft <= 0 || asksLeft > (total ? SAY_FROM_FREE : SAY_FROM_TODAY)) return null;
  const word = asksLeft === 1 ? "question" : "questions";
  return total ? `${asksLeft} free ${word} left.` : `${asksLeft} ${word} left today.`;
}

export function questionsUsedUpLine(limits: {
  asksLimit: number;
  freeLeft?: number | null;
  freeLimit?: number;
}): string {
  return limits.freeLeft === 0
    ? `You have used your ${limits.freeLimit} free ${HALO_SENSE_NAME} questions. The rest of the app works as before. To keep using ${HALO_SENSE_NAME}, write to founder@axolem.com.`
    : `You have used today\u2019s ${limits.asksLimit} ${HALO_SENSE_NAME} questions. They start again at midnight.`;
}
