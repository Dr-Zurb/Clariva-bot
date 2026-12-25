/**
 * One ask for a counted list of idea titles.
 * Switch, agreement, daily limit, then the model. A failed profile read is omitted.
 * The title, the steer, and the prompt are not logged or audited.
 * This does not create, edit, or delete a card.
 */

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getOpenAIClient, getOpenAILioraConfig, lioraChatRequest } from '../../config/openai';
import { getDoctorTimezone } from '../doctor-settings-service';
import { logAuditEvent } from '../../utils/audit-logger';
import { ForbiddenError, ServiceUnavailableError } from '../../utils/errors';
import { redactPhiForAI } from '../ai-service';
import { HALO_SENSE_AGREEMENT_VERSION } from './agreement';
import { nextLocalMidnight, practiceDay } from './day';
import { maskAuditFields, maskHaloSenseFields } from './mask-fields';
import { readDoctorPatientNames, type PatientNameBook } from './patient-names';
import { notesTextForSkill } from './notes';
import { boardTextForSkill } from './board';
import { profileTextForSkill } from './profile';
import { parseModelReply } from './rules';
import {
  CLINICAL_LINE,
  IDEA_TITLE_SKILL,
  ideaSteerIsClinical,
  ideaTitlePrompt,
  readIdeaTitles,
} from './skills/idea-titles';
import { createSupabaseLioraStore, type LioraStore } from './store';
import { isPayingDoctor } from '../billing/plan-service';
import { isOwnerAccount } from '../owner-account-service';
import { afterOneQuestion, questionsLeft, requireQuestionLeft, type AllowanceDeps, type QuestionsLeft } from './allowance';
import {
  HALO_SENSE_AGREE,
  HALO_SENSE_MODEL_FAILED,
  HALO_SENSE_OFF,
  HALO_SENSE_UNAVAILABLE,
} from './ask';

export interface IdeaTitleResult extends QuestionsLeft {
  titles: string[];
  resetsAt: string;
  capped: boolean;
  sentAs?: string;
}

export interface IdeaTitleDeps extends AllowanceDeps {
  now: () => Date;
  zone: (doctorId: string) => Promise<string>;
  profile: (doctorId: string) => Promise<string | null>;
  callModel: (
    prompt: string,
    signal?: AbortSignal
  ) => Promise<{ text: string; tokensSent: number; tokensReceived: number }>;
  signal?: AbortSignal;
  audit: (
    metadata: Record<string, unknown>,
    status: 'success' | 'failure',
    doctorId: string,
    correlationId: string
  ) => Promise<void>;
  enabled: boolean;
  earlierLimit: number;
  modelName: string;
  patientNames: (doctorId: string, correlationId: string) => Promise<PatientNameBook>;
  notes?: (doctorId: string, correlationId: string) => Promise<string | null>;
  board?: (doctorId: string, correlationId: string) => Promise<string | null>;
}

function defaultDeps(): IdeaTitleDeps {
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
    earlierLimit: env.LIORA_EARLIER_MESSAGES,
    modelName: getOpenAILioraConfig().model,
    patientNames: readDoctorPatientNames,
    notes: (doctorId, correlationId) => notesTextForSkill(doctorId, correlationId, { store, enabled: true }),
    board: (doctorId, correlationId) => boardTextForSkill(doctorId, correlationId),
  };
}

export async function callLioraModel(
  prompt: string,
  signal?: AbortSignal
): Promise<{ text: string; tokensSent: number; tokensReceived: number }> {
  const client = getOpenAIClient();
  if (!client) throw new ServiceUnavailableError(HALO_SENSE_UNAVAILABLE);
  const config = getOpenAILioraConfig();
  const completion = await client.chat.completions.create(
    lioraChatRequest({
      model: config.model,
      messages: [{ role: 'system', content: prompt }],
      temperature: 0.4,
      maxTokens: config.maxTokens,
      reasoningEffort: config.reasoningEffort,
    }),
    signal ? { signal } : undefined
  );
  return {
    text: completion.choices[0]?.message?.content ?? '',
    tokensSent: completion.usage?.prompt_tokens ?? 0,
    tokensReceived: completion.usage?.completion_tokens ?? 0,
  };
}

export async function writeAudit(
  metadata: Record<string, unknown>,
  status: 'success' | 'failure',
  doctorId: string,
  correlationId: string
): Promise<void> {
  await logAuditEvent({
    correlationId,
    userId: doctorId,
    action: 'liora_ask',
    resourceType: 'liora',
    status,
    metadata,
  });
}

export async function agreed(store: LioraStore, doctorId: string): Promise<boolean> {
  const row = await store.getAgreement(doctorId);
  return Boolean(row && row.agreedVersion === HALO_SENSE_AGREEMENT_VERSION && !row.withdrawnAt);
}

export async function suggestIdeaTitles(
  input: {
    doctorId: string;
    correlationId: string;
    count: number;
    steer: string;
    avoid: readonly string[];
    question?: string;
    earlier?: readonly { role: string; text: string }[];
    shown?: readonly string[];
    capped?: boolean;
  },
  deps?: Partial<IdeaTitleDeps>
): Promise<IdeaTitleResult> {
  const full = { ...defaultDeps(), ...deps };
  if (!deps?.profile) {
    full.profile = (doctorId: string): Promise<string | null> =>
      profileTextForSkill(doctorId, { store: full.store, enabled: true });
  }
  if (!full.enabled) throw new ForbiddenError(HALO_SENSE_OFF);
  if (!(await agreed(full.store, input.doctorId))) {
    throw new ForbiddenError(HALO_SENSE_AGREE);
  }

  const zone = await full.zone(input.doctorId);
  const now = full.now();
  const day = practiceDay(now, zone);
  const reset = nextLocalMidnight(now, zone).toISOString();
  const left = await questionsLeft(full, input.doctorId, day, input.correlationId);
  requireQuestionLeft(left, full);
  if (ideaSteerIsClinical(input.steer) || ideaSteerIsClinical(input.question ?? '')) {
    throw new ForbiddenError(CLINICAL_LINE);
  }

  let profileText: string | null = null;
  try {
    profileText = await full.profile(input.doctorId);
  } catch {
    profileText = null;
  }
  let notesText: string | null = null;
  try {
    notesText = full.notes
      ? await full.notes(input.doctorId, input.correlationId)
      : await notesTextForSkill(input.doctorId, input.correlationId, { store: full.store, enabled: true });
  } catch {
    notesText = null;
  }
  let boardText: string | null = null;
  if (full.board) {
    try {
      boardText = await full.board(input.doctorId, input.correlationId);
    } catch {
      boardText = null;
    }
  }
  let book: PatientNameBook = { names: [], cueNames: [], available: false };
  try {
    book = await full.patientNames(input.doctorId, input.correlationId);
  } catch {
    book = { names: [], cueNames: [], available: false };
  }
  let doctorCity: string | null = null;
  try {
    doctorCity = (await full.store.getProfile(input.doctorId)).city ?? null;
  } catch {
    doctorCity = null;
  }
  const earlier = (input.earlier ?? []).slice(-full.earlierLimit);
  const masked = maskHaloSenseFields({
    question: input.question,
    earlier,
    steer: input.steer,
    avoid: input.avoid,
    shown: input.shown,
    patientNames: book.names,
    cueNames: book.cueNames,
    doctorCity,
    now,
  });
  const dataClasses = ['content'];
  if (profileText !== null) dataClasses.unshift('profile');
  if (notesText) dataClasses.push('notes');
  if (boardText) dataClasses.push('board');
  const prompt = redactPhiForAI(
    ideaTitlePrompt({
      count: input.count,
      steer: masked.steer,
      avoid: masked.avoid,
      profile: profileText,
      notes: notesText,
      board: boardText,
      question: input.question === undefined ? undefined : masked.question,
      earlier: masked.earlier,
      shown: masked.shown,
    })
  );
  const maskMeta = maskAuditFields(masked.counts, book.available);
  const baseMeta = {
    skill_key: IDEA_TITLE_SKILL,
    page_kind: 'content',
    data_classes: dataClasses,
    redacted: true,
    ...maskMeta,
  };

  let model: { text: string; tokensSent: number; tokensReceived: number };
  try {
    model = await full.callModel(prompt, full.signal);
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'AxoAid model call failed');
    await countedFailure(full, input, day, baseMeta);
    throw new ServiceUnavailableError(HALO_SENSE_MODEL_FAILED);
  }

  const blocked = [...input.avoid, ...(input.shown ?? []), ...masked.avoid, ...masked.shown];
  const titles = readIdeaTitles(parseModelReply(model.text), input.count, blocked);
  if (!titles) {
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
  return {
    titles,
    ...afterOneQuestion(left),
    resetsAt: reset,
    capped: input.capped === true,
    ...(masked.sentAs ? { sentAs: masked.sentAs } : {}),
  };
}

export async function countedFailure(
  full: Pick<IdeaTitleDeps, 'store' | 'audit' | 'modelName'>,
  input: { doctorId: string; correlationId: string },
  day: string,
  baseMeta: Record<string, unknown>
): Promise<void> {
  try {
    await full.store.countAsk(input.doctorId, day, 0, 0);
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'AxoAid count failed');
  }
  await full.audit(
    {
      ...baseMeta,
      model: full.modelName,
      tokens_sent: 0,
      tokens_received: 0,
      reply_kind: 'text',
      outcome: 'failure',
    },
    'failure',
    input.doctorId,
    input.correlationId
  );
}
