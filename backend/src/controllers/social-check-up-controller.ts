/**
 * The Instagram check-up and the posting plan. Validate, then the service.
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import { suggestPostingPlan } from '../services/liora/posting-plan';
import { getSocialCheckUp } from '../services/social-check-up-service';
import { getPostingPlan, savePostingPlan } from '../services/social-posting-plan-service';
import {
  PLAN_AUDIENCE_MAX,
  PLAN_LANGUAGE_MAX,
  PLAN_POSTS_MAX,
  PLAN_SERIES_MAX,
  PLAN_TOPICS_MAX,
  PLAN_TOPIC_MAX,
} from '../types/social-check-up';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';

export const checkUpQuerySchema = z.object({ again: z.enum(['1']).optional() }).strict();

const words = (max: number): z.ZodType<string> =>
  z
    .string()
    .max(max * 2)
    .transform((value) => value.replace(/\s+/g, ' ').trim())
    .refine((value) => value.length <= max, { message: `Keep each line to ${max} letters.` });

export const postingPlanSchema = z
  .object({
    topics: z
      .array(words(PLAN_TOPIC_MAX))
      .max(PLAN_TOPICS_MAX)
      .transform((topics) => {
        const seen = new Set<string>();
        return topics.filter((topic) => {
          const key = topic.toLowerCase();
          if (!topic || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      })
      .refine((topics) => topics.length > 0, { message: 'Add at least one topic.' }),
    audience: words(PLAN_AUDIENCE_MAX),
    language: words(PLAN_LANGUAGE_MAX),
    postsPerWeek: z.number().int().min(1).max(PLAN_POSTS_MAX),
    series: words(PLAN_SERIES_MAX),
    /** Left as it was when it is not sent. */
    weeklyIdeas: z.boolean().optional(),
  })
  .strict();

function getUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  return userId;
}

export const getSocialCheckUpHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const { again } = checkUpQuerySchema.parse(req.query);
  const data = await getSocialCheckUp(doctorId, { again: again === '1' }, req.correlationId || 'unknown');
  res.status(200).json(successResponse(data, req));
});

export const getPostingPlanHandler = asyncHandler(async (req: Request, res: Response) => {
  const plan = await getPostingPlan(getUserId(req), req.correlationId || 'unknown');
  res.status(200).json(successResponse({ plan }, req));
});

export const savePostingPlanHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const fields = postingPlanSchema.parse(req.body);
  const plan = await savePostingPlan(doctorId, fields, req.correlationId || 'unknown');
  res.status(200).json(successResponse({ plan }, req));
});

export const suggestPostingPlanHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await suggestPostingPlan({
    doctorId: getUserId(req),
    correlationId: req.correlationId || 'unknown',
  });
  res.status(200).json(successResponse(data, req));
});
