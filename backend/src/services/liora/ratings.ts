/**
 * A thumb on one reply. The row is skill, rating, model, page kind, and time.
 * The question and the answer are not stored and not logged.
 */

import { env } from '../../config/env';
import { ForbiddenError, NotFoundError, ValidationError } from '../../utils/errors';
import type { LioraRating, LioraStore } from './store';
import { createSupabaseLioraStore } from './store';

export const HALO_SENSE_RATE_SKILLS = ['app-help', 'coach', 'idea-note', 'idea-titles', 'writing'] as const;
export const HALO_SENSE_RATE_PAGES = ['app', 'content', 'counts', 'patient-list'] as const;
export const HALO_SENSE_RATE_MODEL = /^[A-Za-z0-9._:-]{1,64}$/;
const RATE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const HALO_SENSE_RATE_OFF = 'Halo Sense is off.';
export const HALO_SENSE_RATE_MISSING = 'That rating is not here.';
export const HALO_SENSE_RATE_INVALID = 'That rating is not valid.';

export type HaloSenseRateSkill = (typeof HALO_SENSE_RATE_SKILLS)[number];
export type HaloSenseRatePage = (typeof HALO_SENSE_RATE_PAGES)[number];

export interface LioraRateTicket {
  id: string;
  skill: HaloSenseRateSkill;
  model: string;
  pageKind: HaloSenseRatePage;
}

export interface HaloSenseRatingDeps {
  store: LioraStore;
  enabled: boolean;
  now: () => Date;
}

export interface HaloSenseRatingInput {
  doctorId: string;
  id: string;
  skill: string;
  model: string;
  pageKind: string;
  rating: 'up' | 'down';
}

function defaultDeps(): HaloSenseRatingDeps {
  return {
    store: createSupabaseLioraStore(),
    enabled: env.LIORA_ENABLED,
    now: () => new Date(),
  };
}

function isSkill(value: string): value is HaloSenseRateSkill {
  return (HALO_SENSE_RATE_SKILLS as readonly string[]).includes(value);
}

function isPage(value: string): value is HaloSenseRatePage {
  return (HALO_SENSE_RATE_PAGES as readonly string[]).includes(value);
}

/** Keys for a reply the model answered. A local refusal gets nothing to rate. */
export function rateTicket(input: {
  id: string;
  skill: string;
  model: string;
  pageKind: string;
}): LioraRateTicket | null {
  if (!RATE_ID.test(input.id) || !isSkill(input.skill) || !isPage(input.pageKind)) return null;
  if (!HALO_SENSE_RATE_MODEL.test(input.model)) return null;
  return { id: input.id, skill: input.skill, model: input.model, pageKind: input.pageKind };
}

export async function setHaloSenseRating(
  input: HaloSenseRatingInput,
  deps: HaloSenseRatingDeps = defaultDeps()
): Promise<{ rating: LioraRating }> {
  if (!deps.enabled) throw new ForbiddenError(HALO_SENSE_RATE_OFF);
  const ticket = rateTicket(input);
  if (!ticket || (input.rating !== 'up' && input.rating !== 'down')) {
    throw new ValidationError(HALO_SENSE_RATE_INVALID);
  }
  const saved = await deps.store.saveRating(input.doctorId, {
    id: ticket.id,
    skill: ticket.skill,
    rating: input.rating,
    model: ticket.model,
    pageKind: ticket.pageKind,
    ratedAt: deps.now().toISOString(),
  });
  if (!saved) throw new NotFoundError(HALO_SENSE_RATE_MISSING);
  return { rating: saved };
}

export async function clearHaloSenseRating(
  input: { doctorId: string; id: string },
  deps: HaloSenseRatingDeps = defaultDeps()
): Promise<{ cleared: true }> {
  if (!deps.enabled) throw new ForbiddenError(HALO_SENSE_RATE_OFF);
  if (!RATE_ID.test(input.id)) throw new ValidationError(HALO_SENSE_RATE_INVALID);
  const cleared = await deps.store.clearRating(input.doctorId, input.id);
  if (!cleared) throw new NotFoundError(HALO_SENSE_RATE_MISSING);
  return { cleared: true };
}
