/**
 * One ask for this week's idea titles. It sends the AxoAid profile, words from
 * the doctor's own plan, and titles already on the board. No number and no
 * word from Instagram is sent. It counts as one question. The prompt and the
 * titles are not logged or audited.
 */

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getOpenAILioraConfig } from '../../config/openai';
import { ForbiddenError, ServiceUnavailableError } from '../../utils/errors';
import { redactPhiForAI } from '../ai-service';
import { isPayingDoctor } from '../billing/plan-service';
import { isOwnerAccount } from '../owner-account-service';
import { getDoctorTimezone } from '../doctor-settings-service';
import { questionsLeft, requireQuestionLeft, type AllowanceDeps } from './allowance';
import { HALO_SENSE_AGREE, HALO_SENSE_MODEL_FAILED, HALO_SENSE_OFF } from './ask';
import { practiceDay } from './day';
import { agreed, callLioraModel, countedFailure, writeAudit, type IdeaTitleDeps } from './idea-titles';
import { maskAuditFields, maskHaloSenseFields } from './mask-fields';
import { readDoctorPatientNames } from './patient-names';
import { profileTextForSkill } from './profile';
import { parseModelReply } from './rules';
import { readWeeklyIdeas, WEEKLY_IDEAS_SKILL, weeklyIdeasPrompt } from './skills/weekly-ideas';
import { createSupabaseLioraStore } from './store';

/** Titles sent along. The reply is checked against all of them. */
const TITLES_SENT_MAX = 60;

export type WeeklyIdeasDeps = AllowanceDeps &
  Pick<
    IdeaTitleDeps,
    'now' | 'zone' | 'profile' | 'callModel' | 'audit' | 'enabled' | 'modelName' | 'patientNames'
  >;

function defaultDeps(): WeeklyIdeasDeps {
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
    patientNames: readDoctorPatientNames,
  };
}

export async function hasAgreedToAxoAid(doctorId: string): Promise<boolean> {
  return agreed(createSupabaseLioraStore(), doctorId);
}

/** Throws the line the doctor reads when AxoAid may not or cannot answer. */
export async function writeWeeklyIdeas(
  input: {
    doctorId: string;
    correlationId: string;
    asks: readonly string[];
    /** Every title on the board and in the bin, newest first. */
    avoid: readonly string[];
    audience: string;
    language: string;
  },
  deps?: Partial<WeeklyIdeasDeps>
): Promise<(string | null)[]> {
  const full = { ...defaultDeps(), ...deps };
  if (!full.enabled) throw new ForbiddenError(HALO_SENSE_OFF);
  if (!(await agreed(full.store, input.doctorId))) throw new ForbiddenError(HALO_SENSE_AGREE);
  const now = full.now();
  const day = practiceDay(now, await full.zone(input.doctorId));
  requireQuestionLeft(await questionsLeft(full, input.doctorId, day, input.correlationId), full);

  // Without the names we could not hide one in a title, so nothing is sent.
  const book = await full.patientNames(input.doctorId, input.correlationId);
  if (!book.available) throw new ServiceUnavailableError(HALO_SENSE_MODEL_FAILED);
  const [profile, doctorCity] = await Promise.all([
    full.profile(input.doctorId).catch(() => null),
    full.store.getProfile(input.doctorId).then(
      (row) => row.city ?? null,
      () => null
    ),
  ]);
  const masked = maskHaloSenseFields({
    // In small letters: the mask reads two capitalised words, as in "Myth
    // Monday", as a name. A real patient's name is still found.
    shown: [input.audience, input.language, ...input.asks].map((text) => text.toLowerCase()),
    avoid: input.avoid.slice(0, TITLES_SENT_MAX),
    patientNames: book.names,
    cueNames: book.cueNames,
    doctorCity,
    now,
  });
  const [audience = '', language = '', ...asks] = masked.shown;
  const prompt = redactPhiForAI(
    weeklyIdeasPrompt({ asks, avoid: masked.avoid, audience, language, profile })
  );
  const baseMeta = {
    skill_key: WEEKLY_IDEAS_SKILL,
    page_kind: 'content',
    data_classes: [...(profile === null ? [] : ['profile']), 'content', 'board'],
    redacted: true,
    ...maskAuditFields(masked.counts, book.available),
  };

  let model: Awaited<ReturnType<WeeklyIdeasDeps['callModel']>>;
  try {
    model = await full.callModel(prompt);
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'AxoAid model call failed');
    await countedFailure(full, input, day, baseMeta);
    throw new ServiceUnavailableError(HALO_SENSE_MODEL_FAILED);
  }
  const titles = readWeeklyIdeas(parseModelReply(model.text), input.asks.length, [...input.avoid, ...masked.avoid]);
  if (!titles || titles.every((title) => title === null)) {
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
  return titles;
}
