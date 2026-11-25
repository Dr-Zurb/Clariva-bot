/**
 * Halo Sense ask, status, and agreement.
 * Order: one-patient page, switch, agreement, daily limit, skill, redaction,
 * model, reply check, count, audit. The count moves only after the model is called.
 * No question or answer is logged or stored.
 */

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getOpenAIClient, getOpenAILioraConfig, lioraChatRequest } from '../../config/openai';
import { getDoctorTimezone } from '../doctor-settings-service';
import { logAuditEvent } from '../../utils/audit-logger';
import { ForbiddenError, ServiceUnavailableError, TooManyRequestsError } from '../../utils/errors';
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
import { screenProposedNote } from './notes';
import { resolveServerPage } from './pages';

export const HALO_SENSE_OFF = 'Halo Sense is off.';
export const HALO_SENSE_AGREE = 'Agree before asking Halo Sense.';
export const HALO_SENSE_UNAVAILABLE = 'Halo Sense is not available right now.';
export const HALO_SENSE_MODEL_FAILED = 'Halo Sense could not answer just now.';

export interface HaloSenseStatus {
  enabled: boolean;
  agreed: boolean;
  agreementVersion: string;
  asksLeft: number;
  asksLimit: number;
  resetsAt: string | null;
  earlierLimit: number;
}

export interface HaloSenseAskResult {
  reply: LioraReply;
  asksLeft: number;
  resetsAt: string;
  sentAs?: string;
}

export interface HaloSenseDeps {
  store: LioraStore;
  now: () => Date;
  zone: (doctorId: string) => Promise<string>;
  skills: readonly LioraSkill[];
  providers: Partial<Record<string, LioraProvider>>;
  callModel: (call: LioraModelCall) => Promise<{ text: string; tokensSent: number; tokensReceived: number }>;
  audit: (metadata: Record<string, unknown>, status: 'success' | 'failure', doctorId: string, correlationId: string) => Promise<void>;
  enabled: boolean;
  dailyLimit: number;
  earlierLimit: number;
  modelName: string;
  patientNames: (doctorId: string, correlationId: string) => Promise<PatientNameBook>;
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
    earlierLimit: env.LIORA_EARLIER_MESSAGES,
    modelName: getOpenAILioraConfig().model,
    patientNames: readDoctorPatientNames,
  };
}

async function callLioraModel(
  call: LioraModelCall
): Promise<{ text: string; tokensSent: number; tokensReceived: number }> {
  const client = getOpenAIClient();
  if (!client) throw new ServiceUnavailableError(HALO_SENSE_UNAVAILABLE);
  const config = getOpenAILioraConfig();
  const completion = await client.chat.completions.create(
    lioraChatRequest({
      model: config.model,
      messages: call.messages,
      temperature: call.temperature,
      maxTokens: call.maxTokens,
      reasoningEffort: config.reasoningEffort,
    })
  );
  return {
    text: completion.choices[0]?.message?.content ?? '',
    tokensSent: completion.usage?.prompt_tokens ?? 0,
    tokensReceived: completion.usage?.completion_tokens ?? 0,
  };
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

export async function haloSenseStatus(doctorId: string, deps?: Partial<HaloSenseDeps>): Promise<HaloSenseStatus> {
  const full = { ...defaultDeps(), ...deps };
  const limit = full.dailyLimit;
  if (!full.enabled) {
    return {
      enabled: false,
      agreed: false,
      agreementVersion: HALO_SENSE_AGREEMENT_VERSION,
      asksLeft: 0,
      asksLimit: limit,
      resetsAt: null,
      earlierLimit: full.earlierLimit,
    };
  }
  const zone = await full.zone(doctorId);
  const now = full.now();
  const day = practiceDay(now, zone);
  const [hasAgreed, asks] = await Promise.all([
    agreed(full.store, doctorId),
    full.store.getAsks(doctorId, day),
  ]);
  return {
    enabled: true,
    agreed: hasAgreed,
    agreementVersion: HALO_SENSE_AGREEMENT_VERSION,
    asksLeft: Math.max(0, limit - asks),
    asksLimit: limit,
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
  },
  deps?: Partial<HaloSenseDeps>
): Promise<HaloSenseAskResult> {
  const full = { ...defaultDeps(), ...deps };
  const page = resolveServerPage(input.pageKey);
  if (page.kind === 'one-patient') {
    throw new ForbiddenError(LIORA_NOT_ON_PAGE);
  }
  if (!full.enabled) throw new ForbiddenError(HALO_SENSE_OFF);
  if (!(await agreed(full.store, input.doctorId))) {
    throw new ForbiddenError(HALO_SENSE_AGREE);
  }

  const zone = await full.zone(input.doctorId);
  const now = full.now();
  const day = practiceDay(now, zone);
  const reset = resetsAt(now, zone);
  const used = await full.store.getAsks(input.doctorId, day);
  if (used >= full.dailyLimit) {
    throw new TooManyRequestsError(`Halo Sense is done for today. Asks reset at ${reset}.`);
  }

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
  const prepared = prepareLioraAsk({
    skills: full.skills,
    pageKey: input.pageKey,
    question: input.question,
    earlier,
    pageSummary: input.pageSummary,
    providers,
  });
  if (!prepared.ok) throw new ForbiddenError(prepared.message);

  const baseMeta = {
    skill_key: prepared.skill.key,
    page_kind: prepared.pageKind,
    data_classes: prepared.dataClasses,
    redacted: true,
  };

  if (prepared.local) {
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
    return {
      reply: prepared.local,
      asksLeft: Math.max(0, full.dailyLimit - used),
      resetsAt: reset,
    };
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
    pageSummary: input.pageSummary,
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
    return {
      reply: masked.local,
      asksLeft: Math.max(0, full.dailyLimit - used),
      resetsAt: reset,
    };
  }

  const maskMeta = maskAuditFields(masked.maskCounts, masked.namesAvailable);
  let model: { text: string; tokensSent: number; tokensReceived: number };
  try {
    const cap = masked.maxTokens ?? getOpenAILioraConfig().maxTokens;
    model = await full.callModel({
      messages: [{ role: 'system', content: masked.prompt }, ...masked.turns],
      temperature: masked.temperature,
      maxTokens: cap,
    });
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'Halo Sense model call failed');
    try {
      await full.store.countAsk(input.doctorId, day, 0, 0);
    } catch {
      logger.warn({ correlationId: input.correlationId }, 'Halo Sense count failed');
    }
    await full.audit(
      {
        ...baseMeta,
        ...maskMeta,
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
    throw new ServiceUnavailableError(HALO_SENSE_MODEL_FAILED);
  }

  const checked = finalizeReply(masked.skill, parseModelReply(model.text), masked.turn);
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
  try {
    await full.store.countAsk(input.doctorId, day, model.tokensSent, model.tokensReceived);
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'Halo Sense count failed');
  }
  await full.audit(
    {
      ...baseMeta,
      ...maskMeta,
      model: full.modelName,
      tokens_sent: model.tokensSent,
      tokens_received: model.tokensReceived,
      reply_kind: reply.kind,
      outcome: 'success',
    },
    'success',
    input.doctorId,
    input.correlationId
  );
  const asksLeft = Math.max(0, full.dailyLimit - (used + 1));
  return {
    reply,
    asksLeft,
    resetsAt: reset,
    ...(masked.sentAs ? { sentAs: masked.sentAs } : {}),
  };
}
