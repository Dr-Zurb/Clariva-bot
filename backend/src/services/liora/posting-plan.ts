/**
 * One ask for a posting plan. It sends the AxoAid profile and the month.
 * Nothing read from Instagram is sent. It counts as one question.
 * The prompt and the suggestion are not logged or audited, and nothing is saved.
 */

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getOpenAILioraConfig } from '../../config/openai';
import type { PostingPlanFields } from '../../types/social-check-up';
import { ForbiddenError, ServiceUnavailableError } from '../../utils/errors';
import { redactPhiForAI } from '../ai-service';
import { isPayingDoctor } from '../billing/plan-service';
import { isOwnerAccount } from '../owner-account-service';
import { getDoctorTimezone } from '../doctor-settings-service';
import { afterOneQuestion, questionsLeft, requireQuestionLeft, type AllowanceDeps, type QuestionsLeft } from './allowance';
import { HALO_SENSE_AGREE, HALO_SENSE_MODEL_FAILED, HALO_SENSE_OFF } from './ask';
import { practiceDay } from './day';
import { agreed, callLioraModel, countedFailure, writeAudit, type IdeaTitleDeps } from './idea-titles';
import { profileTextForSkill } from './profile';
import { parseModelReply } from './rules';
import { POSTING_PLAN_SKILL, postingPlanPrompt, readPostingPlan } from './skills/posting-plan';
import { createSupabaseLioraStore } from './store';

export interface PostingPlanSuggestion extends QuestionsLeft {
  plan: PostingPlanFields;
}

export type PostingPlanDeps = AllowanceDeps &
  Pick<IdeaTitleDeps, 'now' | 'zone' | 'profile' | 'callModel' | 'audit' | 'enabled' | 'modelName'>;

function defaultDeps(): PostingPlanDeps {
  const store = createSupabaseLioraStore();
  return {
    store,
    now: () => new Date(),
    zone: (doctorId) => getDoctorTimezone(doctorId),
    profile: (doctorId) => profileTextForSkill(doctorId, { store, enabled: true }),
    callModel: callLioraModel,
    audit: writeAudit,
    enabled: env.LIORA_ENABLED,
    dailyLimit: env.LIORA_DAILY_ASKS,
    freeTotal: env.LIORA_FREE_QUESTIONS,
    isPaying: isPayingDoctor,
    isOwner: isOwnerAccount,
    modelName: getOpenAILioraConfig().model,
  };
}

export async function suggestPostingPlan(
  input: { doctorId: string; correlationId: string },
  deps?: Partial<PostingPlanDeps>
): Promise<PostingPlanSuggestion> {
  const full = { ...defaultDeps(), ...deps };
  if (!full.enabled) throw new ForbiddenError(HALO_SENSE_OFF);
  if (!(await agreed(full.store, input.doctorId))) throw new ForbiddenError(HALO_SENSE_AGREE);

  const zone = await full.zone(input.doctorId);
  const now = full.now();
  const day = practiceDay(now, zone);
  const left = await questionsLeft(full, input.doctorId, day, input.correlationId);
  requireQuestionLeft(left, full);

  let profile: string | null = null;
  try {
    profile = await full.profile(input.doctorId);
  } catch {
    profile = null;
  }
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long', timeZone: zone }).format(now);
  const prompt = redactPhiForAI(postingPlanPrompt({ profile, month }));
  const baseMeta = {
    skill_key: POSTING_PLAN_SKILL,
    page_kind: 'content',
    data_classes: profile === null ? ['content'] : ['profile', 'content'],
    redacted: true,
  };

  let model: Awaited<ReturnType<PostingPlanDeps['callModel']>>;
  try {
    model = await full.callModel(prompt);
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'AxoAid model call failed');
    await countedFailure(full, input, day, baseMeta);
    throw new ServiceUnavailableError(HALO_SENSE_MODEL_FAILED);
  }
  const plan = readPostingPlan(parseModelReply(model.text));
  if (!plan) {
    await countedFailure(full, input, day, baseMeta);
    throw new ServiceUnavailableError(HALO_SENSE_MODEL_FAILED);
  }

  try {
    await full.store.countAsk(input.doctorId, day, model.tokensSent, model.tokensReceived);
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'AxoAid count failed');
  }
  await full.audit(
    {
      ...baseMeta,
      model: full.modelName,
      tokens_sent: model.tokensSent,
      tokens_received: model.tokensReceived,
      reply_kind: 'text',
      outcome: 'success',
    },
    'success',
    input.doctorId,
    input.correlationId
  );
  return { plan, ...afterOneQuestion(left) };
}
