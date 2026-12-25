/**
 * How many questions a doctor may still ask AxoAid.
 * Every doctor has a daily limit, one count for visits and every other page.
 * A doctor on the free start also has a total, once, that does not refill.
 * The owner's own account has no limit.
 */

import { TooManyRequestsError } from '../../utils/errors';
import type { LioraStore } from './store';

/** A number, so every screen that reads "questions left" works as it is. */
export const NO_LIMIT = 1_000_000;

export interface QuestionsLeft {
  /** Left now. For a free doctor, the smaller of today's and the total. */
  asksLeft: number;
  /** Left in total. Only set for a doctor on the free start. */
  freeLeft?: number;
}

export interface AllowanceDeps {
  store: LioraStore;
  dailyLimit: number;
  freeTotal: number;
  isPaying: (doctorId: string, correlationId: string) => Promise<boolean>;
  isOwner: (doctorId: string, correlationId: string) => Promise<boolean>;
}

export async function questionsLeft(
  deps: AllowanceDeps,
  doctorId: string,
  day: string,
  correlationId: string
): Promise<QuestionsLeft> {
  if (await deps.isOwner(doctorId, correlationId)) return { asksLeft: NO_LIMIT };
  const [app, visits, paying] = await Promise.all([
    deps.store.getAsks(doctorId, day),
    deps.store.getVisitAsks(doctorId, day),
    deps.isPaying(doctorId, correlationId),
  ]);
  const today = Math.max(0, deps.dailyLimit - app - visits);
  if (paying) return { asksLeft: today };
  const freeLeft = Math.max(0, deps.freeTotal - (await deps.store.getAsksEver(doctorId)));
  return { asksLeft: Math.min(today, freeLeft), freeLeft };
}

export function afterOneQuestion(left: QuestionsLeft): QuestionsLeft {
  return {
    asksLeft: Math.max(0, left.asksLeft - 1),
    ...(left.freeLeft === undefined ? {} : { freeLeft: Math.max(0, left.freeLeft - 1) }),
  };
}

/** Throws the line the doctor reads when no question is left. */
export function requireQuestionLeft(
  left: QuestionsLeft,
  limits: Pick<AllowanceDeps, 'dailyLimit' | 'freeTotal'>
): void {
  if (left.asksLeft > 0) return;
  throw new TooManyRequestsError(
    left.freeLeft === 0
      ? `You have used your ${limits.freeTotal} free AxoAid questions. The rest of the app works as before. To keep using AxoAid, write to founder@axolem.com.`
      : `You have used today's ${limits.dailyLimit} AxoAid questions. They start again at midnight.`
  );
}
