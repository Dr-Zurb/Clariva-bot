/**
 * AxoAid ask, status, and agreement.
 * Order: one-patient page, switch, agreement, daily limit, skill, redaction,
 * model, reply check, count, audit. The count moves only after the model is called.
 * No question or answer is logged or stored.
 */

import { randomUUID } from 'crypto';

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import {
  getOpenAIClient,
  getOpenAIClinicalAiConfig,
  getOpenAILioraConfig,
  getOpenAILioraHelpConfig,
  lioraChatRequest,
  lioraChatStreamRequest,
} from '../../config/openai';
import { getDoctorTimezone } from '../doctor-settings-service';
import { logAuditEvent } from '../../utils/audit-logger';
import { ForbiddenError, ServiceUnavailableError, ValidationError } from '../../utils/errors';
import { HALO_SENSE_AGREEMENT_VERSION } from './agreement';
import { maskAuditFields } from './mask-fields';
import { readDoctorPatientNames, type PatientNameBook } from './patient-names';
import { nextLocalMidnight, practiceDay } from './day';
import {
  LIORA_NOT_ON_PAGE,
  parseModelReply,
  prepareLioraAsk,
  finalizeReply,
  type LioraModelCall,
} from './rules';
import type { LioraMessage, LioraReply, LioraSkill, LioraProvider } from './rules';
import { lioraAskProviders, lioraProviders, lioraSkills } from './registry';
import { createSupabaseLioraStore, type LioraStore } from './store';
import { isPayingDoctor } from '../billing/plan-service';
import { isOwnerAccount } from '../owner-account-service';
import { afterOneQuestion, questionsLeft, requireQuestionLeft, type AllowanceDeps, type QuestionsLeft } from './allowance';
import { screenProposedNote } from './notes';
import { resolveServerPage, isChartRecordPage } from './pages';
import { clinicalAgentEntry, readChartConsent } from '../chart-ai/clinical-ai-service';
import { buildChartFacts } from '../chart-ai/chart-facts';
import { visitReplyCheck, visitReplyContext, type ReplyContext, type ReplyTrip } from '../chart-ai/clinical-reply-check';
import { routeChartQuestion } from '../chart-ai/question-router';
import { defaultNameCatalogs, nameCatalogsActive, runWithNameCatalogs } from '../chart-ai/name-catalog';
import { loadVisitCatalogs } from '../chart-ai/visit-catalog';
import { rateTicket } from './ratings';
import { coachStreamPrompt, CoachStreamHold, splitCoachStream } from './stream-format';
import { streamVisitModel } from './visit-stream';

export const HALO_SENSE_OFF = 'AxoAid is off.';
export const HALO_SENSE_AGREE = 'Agree before asking AxoAid.';
export const HALO_SENSE_UNAVAILABLE = 'AxoAid is not available right now.';
export const HALO_SENSE_MODEL_FAILED = 'AxoAid could not answer just now.';
export const CHART_AI_OFF = 'Clinical AI is off.';
export const CHART_AI_AGREE = 'Agree to clinical AI before asking on a visit.';
export const CHART_AI_PAUSED = 'Clinical AI is paused for this patient.';
export const CHART_AI_UNAVAILABLE = 'Clinical AI is not available right now.';
export const CHART_AI_OPEN_VISIT = 'Open a visit before asking.';

async function defaultChartAllowed(input: {
  doctorId: string;
  patientId?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const entry = await clinicalAgentEntry(input.doctorId);
    if (entry.entry === 'switch_off') return { ok: false, message: CHART_AI_OFF };
    if (entry.entry !== 'open') return { ok: false, message: CHART_AI_AGREE };
    if (input.patientId) {
      const consent = await readChartConsent(input.doctorId, input.patientId);
      if (consent?.withdrawnAt) return { ok: false, message: CHART_AI_PAUSED };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: CHART_AI_UNAVAILABLE };
  }
}

export interface HaloSenseStatus {
  enabled: boolean;
  agreed: boolean;
  agreementVersion: string;
  asksLeft: number;
  asksLimit: number;
  /** A free doctor's questions left in total. Null for a paying doctor. */
  freeLeft: number | null;
  freeLimit: number;
  resetsAt: string | null;
  earlierLimit: number;
}

export interface HaloSenseAskResult extends QuestionsLeft {
  reply: LioraReply;
  resetsAt: string;
  sentAs?: string;
}

export interface HaloSenseStreamModelResult {
  text: string;
  tokensSent: number;
  tokensReceived: number;
  stopped: boolean;
  shown: string;
}

/** Set only on the event-stream path. The JSON ask leaves this unset. */
export interface HaloSenseStreamHooks {
  signal: AbortSignal;
  onStart: (sentAs?: string) => void;
  onText: (piece: string) => void;
  onReply: (reply: LioraReply, replaced: boolean) => void;
  onEnd: (left: QuestionsLeft, resetsAt: string) => void;
  onError: (error: { message: string; status: number; resetsAt?: string } & Partial<QuestionsLeft>) => void;
}

export interface HaloSenseDeps extends AllowanceDeps {
  now: () => Date;
  zone: (doctorId: string) => Promise<string>;
  skills: readonly LioraSkill[];
  providers: Partial<Record<string, LioraProvider>>;
  callModel: (
    call: LioraModelCall,
    signal?: AbortSignal
  ) => Promise<{ text: string; tokensSent: number; tokensReceived: number }>;
  streamModel?: (
    call: LioraModelCall,
    signal: AbortSignal,
    onText: (piece: string) => void
  ) => Promise<HaloSenseStreamModelResult>;
  /** Visit sentence stream. Tests pass a fake. Production uses streamVisitModel. */
  visitStreamModel?: (
    call: LioraModelCall,
    signal: AbortSignal,
    context: ReplyContext,
    onText: (piece: string) => void
  ) => Promise<HaloSenseStreamModelResult>;
  audit: (metadata: Record<string, unknown>, status: 'success' | 'failure', doctorId: string, correlationId: string) => Promise<void>;
  enabled: boolean;
  earlierLimit: number;
  modelName: string;
  patientNames: (doctorId: string, correlationId: string) => Promise<PatientNameBook>;
  chartAllowed?: (input: {
    doctorId: string;
    patientId?: string;
  }) => Promise<{ ok: true } | { ok: false; message: string }>;
  chartFacts?: (input: {
    doctorId: string;
    patientId: string;
    appointmentId: string;
    correlationId: string;
    zone: string;
  }) => Promise<string>;
}

function defaultDeps(): HaloSenseDeps {
  return {
    store: createSupabaseLioraStore(),
    now: () => new Date(),
    zone: (doctorId) => getDoctorTimezone(doctorId),
    skills: lioraSkills,
    providers: lioraProviders(),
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
  };
}

async function callLioraModel(
  call: LioraModelCall,
  signal?: AbortSignal
): Promise<{ text: string; tokensSent: number; tokensReceived: number }> {
  const client = getOpenAIClient();
  if (!client) throw new ServiceUnavailableError(HALO_SENSE_UNAVAILABLE);
  const config = getOpenAILioraConfig();
  const completion = await client.chat.completions.create(
    lioraChatRequest({
      model: call.model ?? config.model,
      messages: call.messages,
      temperature: call.temperature,
      maxTokens: call.maxTokens,
      reasoningEffort: call.reasoningEffort ?? config.reasoningEffort,
      responseFormat: call.responseFormat,
    }),
    signal ? { signal } : undefined
  );
  return {
    text: completion.choices[0]?.message?.content ?? '',
    tokensSent: completion.usage?.prompt_tokens ?? 0,
    tokensReceived: completion.usage?.completion_tokens ?? 0,
  };
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: string }).name;
  return name === 'AbortError' || name === 'APIUserAbortError';
}

/** Coach words only. The JSON ask still uses callLioraModel. */
export async function streamLioraModel(
  call: LioraModelCall,
  signal: AbortSignal,
  onText: (piece: string) => void
): Promise<HaloSenseStreamModelResult> {
  const client = getOpenAIClient();
  if (!client) throw new ServiceUnavailableError(HALO_SENSE_UNAVAILABLE);
  const config = getOpenAILioraConfig();
  const hold = new CoachStreamHold();
  let tokensSent = 0;
  let tokensReceived = 0;
  const emit = (piece: string): void => {
    if (piece) onText(piece);
  };
  const stopped = (): HaloSenseStreamModelResult => {
    emit(hold.abortTail());
    return { text: hold.raw(), tokensSent, tokensReceived, stopped: true, shown: hold.shown() };
  };
  try {
    const stream = await client.chat.completions.create(
      lioraChatStreamRequest({
        model: config.model,
        messages: call.messages,
        temperature: call.temperature,
        maxTokens: call.maxTokens,
        reasoningEffort: config.reasoningEffort,
      }),
      { signal }
    );
    for await (const chunk of stream) {
      if (signal.aborted) return stopped();
      const piece = chunk.choices[0]?.delta?.content ?? '';
      if (piece) emit(hold.push(piece));
      if (chunk.usage) {
        tokensSent = chunk.usage.prompt_tokens ?? tokensSent;
        tokensReceived = chunk.usage.completion_tokens ?? tokensReceived;
      }
    }
  } catch (error) {
    if (signal.aborted || isAbortError(error)) return stopped();
    throw error;
  }
  emit(hold.end());
  return { text: hold.raw(), tokensSent, tokensReceived, stopped: false, shown: hold.shown() };
}

async function writeAudit(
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

function resetsAt(now: Date, zone: string): string {
  return nextLocalMidnight(now, zone).toISOString();
}

async function agreed(store: LioraStore, doctorId: string): Promise<boolean> {
  const row = await store.getAgreement(doctorId);
  return Boolean(row && row.agreedVersion === HALO_SENSE_AGREEMENT_VERSION && !row.withdrawnAt);
}

export async function haloSenseStatus(
  doctorId: string,
  deps?: Partial<HaloSenseDeps>,
  correlationId = 'unknown'
): Promise<HaloSenseStatus> {
  const full = { ...defaultDeps(), ...deps };
  if (!full.enabled) {
    return {
      enabled: false,
      agreed: false,
      agreementVersion: HALO_SENSE_AGREEMENT_VERSION,
      asksLeft: 0,
      asksLimit: full.dailyLimit,
      freeLeft: null,
      freeLimit: full.freeTotal,
      resetsAt: null,
      earlierLimit: full.earlierLimit,
    };
  }
  const zone = await full.zone(doctorId);
  const now = full.now();
  const day = practiceDay(now, zone);
  const [hasAgreed, left] = await Promise.all([
    agreed(full.store, doctorId),
    questionsLeft(full, doctorId, day, correlationId),
  ]);
  return {
    enabled: true,
    agreed: hasAgreed,
    agreementVersion: HALO_SENSE_AGREEMENT_VERSION,
    asksLeft: left.asksLeft,
    asksLimit: full.dailyLimit,
    freeLeft: left.freeLeft ?? null,
    freeLimit: full.freeTotal,
    resetsAt: resetsAt(now, zone),
    earlierLimit: full.earlierLimit,
  };
}

export async function agreeHaloSense(doctorId: string, deps?: Partial<HaloSenseDeps>): Promise<{ agreed: true; agreementVersion: string }> {
  const full = { ...defaultDeps(), ...deps };
  if (!full.enabled) throw new ForbiddenError(HALO_SENSE_OFF);
  await full.store.saveAgreement(doctorId, HALO_SENSE_AGREEMENT_VERSION, full.now().toISOString());
  return { agreed: true, agreementVersion: HALO_SENSE_AGREEMENT_VERSION };
}

export async function withdrawHaloSense(doctorId: string, deps?: Partial<HaloSenseDeps>): Promise<{ agreed: false }> {
  const full = { ...defaultDeps(), ...deps };
  if (!full.enabled) throw new ForbiddenError(HALO_SENSE_OFF);
  await full.store.clearNotes(doctorId);
  await full.store.withdrawAgreement(doctorId, full.now().toISOString());
  return { agreed: false };
}

export async function askHaloSense(
  input: {
    doctorId: string;
    correlationId: string;
    question: string;
    pageKey: string;
    pageSummary?: string;
    earlier?: readonly LioraMessage[];
    avoid?: readonly string[];
    shown?: readonly string[];
    appointmentId?: string;
    patientId?: string;
    draft?: string;
  },
  deps?: Partial<HaloSenseDeps>,
  hooks?: HaloSenseStreamHooks
): Promise<HaloSenseAskResult> {
  const full = { ...defaultDeps(), ...deps };
  const gone = (): HaloSenseAskResult => ({
    reply: { kind: 'text', text: '' },
    asksLeft: 0,
    resetsAt: new Date(0).toISOString(),
  });
  if (hooks?.signal.aborted) return gone();
  const page = resolveServerPage(input.pageKey);
  const chartPage = isChartRecordPage(input.pageKey);
  if (page.kind === 'one-patient' && !chartPage) {
    throw new ForbiddenError(LIORA_NOT_ON_PAGE);
  }
  if (chartPage) {
    if (!input.appointmentId || !input.patientId) throw new ValidationError(CHART_AI_OPEN_VISIT);
    const gate = await (full.chartAllowed ?? defaultChartAllowed)({
      doctorId: input.doctorId,
      patientId: input.patientId,
    });
    if (!gate.ok) throw new ForbiddenError(gate.message);
    if (!nameCatalogsActive()) {
      const catalogs =
        env.NODE_ENV === 'test'
          ? defaultNameCatalogs()
          : await loadVisitCatalogs(input.doctorId, input.correlationId);
      return runWithNameCatalogs(catalogs, () => askHaloSense(input, deps, hooks));
    }
  } else {
    if (!full.enabled) throw new ForbiddenError(HALO_SENSE_OFF);
    if (!(await agreed(full.store, input.doctorId))) {
      throw new ForbiddenError(HALO_SENSE_AGREE);
    }
  }

  const zone = await full.zone(input.doctorId);
  const now = full.now();
  const day = practiceDay(now, zone);
  const reset = resetsAt(now, zone);
  const left = await questionsLeft(full, input.doctorId, day, input.correlationId);
  requireQuestionLeft(left, full);
  const countThisAsk = (tokensSent: number, tokensReceived: number): Promise<void> =>
    chartPage
      ? full.store.countVisitAsk(input.doctorId, day, tokensSent, tokensReceived)
      : full.store.countAsk(input.doctorId, day, tokensSent, tokensReceived);

  const earlier = (input.earlier ?? []).slice(-full.earlierLimit);
  const providers: HaloSenseDeps['providers'] = { ...full.providers };
  if (!deps?.providers) {
    const loaded = await lioraAskProviders({
      doctorId: input.doctorId,
      correlationId: input.correlationId,
      store: full.store,
      skills: full.skills,
      pageKey: input.pageKey,
    });
    Object.assign(providers, loaded);
  }
  let pageSummary = input.pageSummary;
  if (chartPage && input.patientId && input.appointmentId) {
    const facts = await (full.chartFacts ?? buildChartFacts)({
      doctorId: input.doctorId,
      patientId: input.patientId,
      appointmentId: input.appointmentId,
      correlationId: input.correlationId,
      zone,
    });
    providers['one-patient'] = (): string => facts;
    pageSummary = input.draft ?? input.pageSummary;
  }
  const prepared = prepareLioraAsk({
    skills: full.skills,
    pageKey: input.pageKey,
    question: input.question,
    earlier,
    pageSummary,
    avoid: input.avoid,
    shown: input.shown,
    providers,
  });
  if (!prepared.ok) throw new ForbiddenError(prepared.message);
  const auditChartQuestion = async (questionType: string, reason: ReplyTrip | null): Promise<void> => {
    if (!chartPage) return;
    try {
      await logAuditEvent({
        correlationId: input.correlationId,
        userId: input.doctorId,
        action: 'clinical_ai_question',
        resourceType: 'clinical_ai',
        status: 'success',
        metadata: {
          question_type: questionType,
          day,
          ...(reason ? { reason_class: reason } : {}),
        },
      });
    } catch {
      logger.warn({ correlationId: input.correlationId }, 'Chart question count failed');
    }
  };

  const baseMeta = {
    skill_key: prepared.skill.key,
    page_kind: prepared.pageKind,
    data_classes: prepared.dataClasses,
    redacted: true,
  };

  if (prepared.local) {
    await auditChartQuestion(routeChartQuestion(input.question), null);
    await full.audit(
      {
        ...baseMeta,
        redacted: false,
        model: 'none',
        tokens_sent: 0,
        tokens_received: 0,
        reply_kind: prepared.local.kind,
        outcome: 'success',
      },
      'success',
      input.doctorId,
      input.correlationId
    );
    const result = {
      reply: prepared.local,
      ...left,
      resetsAt: reset,
    };
    hooks?.onStart();
    hooks?.onReply(result.reply, false);
    hooks?.onEnd(left, reset);
    return result;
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
  const masked = prepareLioraAsk({
    skills: full.skills,
    pageKey: input.pageKey,
    question: input.question,
    earlier,
    pageSummary,
    avoid: input.avoid,
    shown: input.shown,
    providers,
    mask: {
      patientNames: book.names,
      cueNames: book.cueNames,
      doctorCity,
      now,
      namesAvailable: book.available,
    },
  });
  if (!masked.ok) throw new ForbiddenError(masked.message);
  if (masked.local) {
    await auditChartQuestion(routeChartQuestion(input.question), null);
    const result = {
      reply: masked.local,
      ...left,
      resetsAt: reset,
    };
    hooks?.onStart();
    hooks?.onReply(result.reply, false);
    hooks?.onEnd(left, reset);
    return result;
  }

  if (hooks?.signal.aborted) return gone();
  const coachStream = Boolean(hooks && masked.skill.key === 'coach' && full.streamModel);
  const visitStream = Boolean(hooks && masked.skill.chart);
  hooks?.onStart(masked.sentAs);

  const maskMeta = maskAuditFields(masked.maskCounts, masked.namesAvailable);
  const visit = masked.skill.chart ? getOpenAIClinicalAiConfig() : null;
  const own = visit ?? (masked.skill.light ? getOpenAILioraHelpConfig() : null);
  const spokenModel = own?.model ?? full.modelName;
  const cap = visit?.maxTokens ?? masked.maxTokens ?? getOpenAILioraConfig().maxTokens;
  const modelCall: LioraModelCall = {
    messages: [
      { role: 'system', content: coachStream ? coachStreamPrompt(masked.prompt) : masked.prompt },
      ...masked.turns,
    ],
    temperature: masked.temperature,
    maxTokens: cap,
    ...(own ? { model: own.model, reasoningEffort: own.reasoningEffort } : {}),
    ...(masked.skill.responseFormat ? { responseFormat: masked.skill.responseFormat } : {}),
  };
  let model: { text: string; tokensSent: number; tokensReceived: number };
  let streamed: HaloSenseStreamModelResult | null = null;
  const leftAfter = afterOneQuestion(left);
  const failModel = async (
    tokensSent: number,
    tokensReceived: number,
    outcome: 'failure' | 'stopped'
  ): Promise<void> => {
    try {
      await countThisAsk(tokensSent, tokensReceived);
    } catch {
      logger.warn({ correlationId: input.correlationId }, 'AxoAid count failed');
    }
    await auditChartQuestion(routeChartQuestion(input.question), null);
    await full.audit(
      {
        ...baseMeta,
        ...maskMeta,
        model: spokenModel,
        tokens_sent: tokensSent,
        tokens_received: tokensReceived,
        reply_kind: 'text',
        outcome,
      },
      'failure',
      input.doctorId,
      input.correlationId
    );
  };
  try {
    if (visitStream && hooks) {
      const context = visitReplyContext({
        question: masked.turn.question,
        earlier: masked.turn.earlier,
        bundle: masked.turn.data['one-patient'] ?? '',
      });
      const streamVisit = full.visitStreamModel ?? streamVisitModel;
      streamed = await streamVisit(modelCall, hooks.signal, context, (piece) => hooks.onText(piece));
      model = streamed;
    } else if (coachStream && full.streamModel && hooks) {
      streamed = await full.streamModel(modelCall, hooks.signal, (piece) => hooks.onText(piece));
      model = streamed;
    } else {
      model = await full.callModel(modelCall, hooks?.signal);
    }
  } catch (error) {
    if (hooks?.signal.aborted || isAbortError(error)) {
      await failModel(0, 0, 'stopped');
      hooks?.onEnd(leftAfter, reset);
      return { reply: { kind: 'text', text: '' }, ...leftAfter, resetsAt: reset };
    }
    logger.warn({ correlationId: input.correlationId }, 'AxoAid model call failed');
    await failModel(0, 0, 'failure');
    if (hooks) {
      hooks.onError({ message: HALO_SENSE_MODEL_FAILED, status: 503, ...leftAfter, resetsAt: reset });
      return { reply: { kind: 'text', text: '' }, ...leftAfter, resetsAt: reset };
    }
    throw new ServiceUnavailableError(HALO_SENSE_MODEL_FAILED);
  }

  if (streamed?.stopped) {
    await failModel(streamed.tokensSent, streamed.tokensReceived, 'stopped');
    hooks?.onEnd(leftAfter, reset);
    return { reply: { kind: 'text', text: '' }, ...leftAfter, resetsAt: reset };
  }

  const raw = streamed ? splitCoachStream(streamed.text) : parseModelReply(model.text);
  const checked = finalizeReply(masked.skill, raw, masked.turn);
  const noted = raw && typeof raw === 'object' ? visitReplyCheck(raw) : null;
  await auditChartQuestion(noted?.questionType ?? routeChartQuestion(input.question), noted?.reason ?? null);
  const offered = await screenProposedNote(
    {
      skillKey: masked.skill.key,
      doctorId: input.doctorId,
      correlationId: input.correlationId,
      note: checked.note,
      earlier,
    },
    { store: full.store, names: full.patientNames }
  );
  const reply: LioraReply = { ...checked };
  delete reply.note;
  if (offered) reply.note = offered;
  const ticket = rateTicket({
    id: randomUUID(),
    skill: masked.skill.key,
    model: spokenModel,
    pageKind: masked.pageKind,
  });
  if (ticket) reply.rate = ticket;
  try {
    await countThisAsk(model.tokensSent, model.tokensReceived);
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'AxoAid count failed');
  }
  await full.audit(
    {
      ...baseMeta,
      ...maskMeta,
      model: spokenModel,
      tokens_sent: model.tokensSent,
      tokens_received: model.tokensReceived,
      reply_kind: reply.kind,
      outcome: 'success',
    },
    'success',
    input.doctorId,
    input.correlationId
  );
  const replaced = streamed !== null && streamed.shown.trim() !== reply.text.trim();
  hooks?.onReply(reply, replaced);
  hooks?.onEnd(leftAfter, reset);
  return {
    reply,
    ...leftAfter,
    resetsAt: reset,
    ...(masked.sentAs ? { sentAs: masked.sentAs } : {}),
  };
}
