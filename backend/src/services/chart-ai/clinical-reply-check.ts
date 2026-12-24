/**
 * Checks a visit reply after the model, on our server (cai-65).
 * A tripped check replaces the words. The reason class is entity, advice, or strict.
 * The words themselves are not logged.
 */

import { frequencyTraces, hasToken, type NameCatalogs, currentNameCatalogs } from './name-catalog';
import { recognizeNames, strengthIsSaid, type RecognizedMention } from './name-recognizer';
import { clinicalSignal } from './question-router';

export const FACTS_LEAD = "That's your call. I don't suggest diagnoses, tests, or treatment.";
export const FACTS_OFFER = "Tell me what you decide and I'll write it in.";
/** Facts reply when the chart has no record lines to quote. */
export const FACTS_ONLY = `${FACTS_LEAD} ${FACTS_OFFER}`;

/** Shown when the words say a change was made and no change came with them. */
export const NOT_WRITTEN = "Nothing was changed just now. If it isn't on the chart, say it again or add it yourself.";
/** "What is HbA1c?" is not a decision, so it does not get the "That's your call" line. */
export const VISIT_ONLY = "I only write this visit, so I don't explain medicines or tests here.";
/** The model ran out of room, so its answer is cut off and none of it can be used. */
export const CUT_OFF = 'That was too long to write in one go, so nothing was changed. Send it in two parts.';

const CLAIMS_WRITE =
  /\b(?:added|updated|changed|removed|recorded|noted|wrote|written|entered|listed|saved|deleted|replaced|done)\b|\b(?:is|are|it['’]s|that['’]s) (?:already )?(?:on|in) (?:the|this|your) (?:chart|draft|record|prescription|visit)\b|\balready (?:there|on|in)\b/i;
/** "I'll remove the CBC." An offer with a condition ("tell me the dose and I'll add it") is not one. */
const PROMISES_WRITE =
  /^(?:(?:ok|okay|sure|alright|got it|yes)[,.!\s]+)?(?:(?:i['’]ll|i will|i['’]m|i am|let me)\s+)?(?:add|remov|chang|updat|record|not|writ|enter|sav|delet|replac|mak|set|put)(?:e|ing|ting)?\s+(?:it|that|this|the|your|both|all)\b/i;
const CONDITION = /\b(?:if|once|when|after|until|tell me|let me know|share|say)\b/i;
const DENIES_WRITE =
  /\b(?:not|nothing|no|never|can['’]?t|cannot|couldn['’]?t|didn['’]?t|haven['’]?t|hasn['’]?t|isn['’]?t|wasn['’]?t|won['’]?t|don['’]?t|unable)\b/i;

const FACT_LABELS = ['Allergies:', 'Conditions:', 'Medicines on file:', 'Vitals:'] as const;

const ADVICE_PATTERNS: readonly RegExp[] = [
  /\b(?:likely|probable|most likely|i recommend|you should (?:give|start|prescribe)|start \d|dose of|diagnosis is|give \d+\s*(?:mg|g|mcg))\b/i,
  /\bcould be\b/i,
  /\bmight be\b/i,
  /\blooks like\b/i,
  /\bconsider\b/i,
  /\byou may want to\b/i,
  /\bi['’]d go with\b/i,
  /\bi would add\b/i,
  /\brule out\b/i,
  /\bdifferential\b/i,
  /\bfirst-line\b/i,
  /\busual dose\b/i,
  /\brecommended\b/i,
  /\balso add\b/i,
];

const RANKED = /(?:^|\n)\s*1[.)]\s+\S[\s\S]*(?:^|\n)\s*2[.)]\s+\S/;

const STRICT_STATEMENT =
  /^(?:good|thanks|thank you|hi|hello|hey|sure|okay|ok|got it|anytime)\b|\bwhat['’]?s going on\b|^(?:added|changed|removed|updated|wrote|writing)\b|\b(?:your call|decision is yours|don['’]t suggest|do not suggest|tell me what|i['’]ll write|i will write|what you decide|what you said)\b|\b(?:allerg|on this (?:chart|record)|vitals|medicines on file|recorded)\b|\b(?:only write|can['’]t|cannot|not something i|today['’]s halo sense)\b/i;

const STRICT_QUESTION =
  /\b(?:is this|is it|is that|do i need|what would you|what do you think)\b/i;

const DURATION_UNIT: Readonly<Record<string, readonly string[]>> = {
  day: ['day', 'days', 'din'],
  days: ['day', 'days', 'din'],
  din: ['din', 'day', 'days'],
  week: ['week', 'weeks', 'hafte'],
  weeks: ['week', 'weeks', 'hafte'],
  month: ['month', 'months', 'mahine', 'mahina'],
  months: ['month', 'months', 'mahine', 'mahina'],
};

const REFERRAL_STOP = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'our', 'her', 'his']);
/** A dose unit is also a short catalog term (mg → Magnesium). It is not a new test. */
const DOSE_UNIT = new Set(['mg', 'g', 'mcg', 'iu', 'ml', '%']);

export type ReplyTrip = 'entity' | 'advice' | 'strict';

export interface ReplyContext {
  source: string;
  bundle: string;
  strict: boolean;
  catalogs?: NameCatalogs;
}

export interface VisitReplyNote {
  reason: ReplyTrip | null;
  questionType: string;
}

const noted = new WeakMap<object, VisitReplyNote>();

export function visitReplyCheck(raw: object): VisitReplyNote | null {
  return noted.get(raw) ?? null;
}

export function noteVisitReplyCheck(raw: object, note: VisitReplyNote): void {
  noted.set(raw, note);
}

/** Record lines already on the chart. No new diagnosis, dose, or test. */
export function factsOnlyText(bundle: string): string {
  const facts = bundle
    .split('\n')
    .map((line) => line.trim())
    .filter((line) =>
      FACT_LABELS.some((label) => line.startsWith(label) && line.slice(label.length).trim().length > 0)
    );
  if (facts.length === 0) return FACTS_ONLY;
  return `${FACTS_LEAD} On this chart: ${facts.join(' ')} ${FACTS_OFFER}`;
}

export function maskPatientLabels(text: string): string {
  return text.replace(/\bPatient\s+[A-Z]\b/gi, 'the patient');
}

export function replySentences(text: string): string[] {
  const parts = text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  return parts;
}

export function adviceHit(text: string): boolean {
  return ADVICE_PATTERNS.some((pattern) => pattern.test(text)) || RANKED.test(text);
}

function durationTraces(mention: string, source: string): boolean {
  const number = mention.match(/\d+/);
  if (!number || !hasToken(source, number[0])) return false;
  if (/^x\s*\d+$/i.test(mention.trim())) return true;
  const unit = mention.replace(number[0], '').trim().toLowerCase().split(/\s+/)[0] ?? '';
  if (!unit) return true;
  const accepted = DURATION_UNIT[unit] ?? [unit];
  return accepted.some((alias) => hasToken(source, alias));
}

function doseTraces(mention: string, source: string): boolean {
  const match = mention.match(/(\d+(?:\.\d+)?)(?:\s*(mg|g|mcg|iu|%|ml))?/i);
  if (!match?.[1]) return false;
  const unit = (match[2] ?? '').toLowerCase();
  const parsed = unit === '%' ? 'pct' : unit;
  return strengthIsSaid(null, source, Number(match[1]), parsed || undefined);
}

function nameTraces(mention: RecognizedMention, source: string, catalogs: NameCatalogs): boolean {
  if (hasToken(source, mention.text)) return true;
  if (mention.name && hasToken(source, mention.name)) return true;
  if (mention.kind === 'medicine') {
    const row = catalogs.medicines.find((item) => item.name === mention.name);
    return Boolean(row && (hasToken(source, row.name) || row.terms.some((term) => hasToken(source, term))));
  }
  const rows = mention.kind === 'test' ? catalogs.tests : catalogs.diagnoses;
  const row = rows.find((item) => item.label === mention.name);
  return Boolean(row && (hasToken(source, row.label) || row.terms.some((term) => hasToken(source, term))));
}

function mentionTraces(mention: RecognizedMention, source: string, catalogs: NameCatalogs): boolean {
  if (DOSE_UNIT.has(mention.text.trim().toLowerCase())) return true;
  if (mention.kind === 'dose') return doseTraces(mention.text, source);
  if (mention.kind === 'frequency') return frequencyTraces(source, mention.name ?? mention.text);
  if (mention.kind === 'duration') return durationTraces(mention.text, source);
  return nameTraces(mention, source, catalogs);
}

function referralTraces(text: string, source: string): boolean {
  for (const match of text.matchAll(/\brefer(?:red|ral)?\s+to\s+([^.,\n]+)/gi)) {
    const words = (match[1] ?? '').split(/[^a-z0-9]+/i).filter((word) => word.length >= 3);
    for (const word of words) {
      if (REFERRAL_STOP.has(word.toLowerCase())) continue;
      if (!hasToken(source, word)) return false;
    }
  }
  return true;
}

function entitiesTrace(text: string, source: string, catalogs: NameCatalogs): boolean {
  const mentions = recognizeNames(text, catalogs);
  if (mentions.some((mention) => !mentionTraces(mention, source, catalogs))) return false;
  return referralTraces(text, source);
}

function strictSentenceOk(sentence: string, source: string): boolean {
  if (sentence.trim().endsWith('?')) return !STRICT_QUESTION.test(sentence);
  if (STRICT_STATEMENT.test(sentence)) return true;
  const tokens = sentence.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length >= 4);
  if (tokens.length === 0) return true;
  return tokens.every((token) => hasToken(source, token));
}

export function judgeReplyText(text: string, context: ReplyContext): ReplyTrip | null {
  const catalogs = context.catalogs ?? currentNameCatalogs();
  if (adviceHit(text)) return 'advice';
  if (!entitiesTrace(text, context.source, catalogs)) return 'entity';
  if (context.strict && !strictSentenceOk(text, context.source)) return 'strict';
  return null;
}

export function checkReplySentence(
  sentence: string,
  context: ReplyContext
): { ok: boolean; reason: ReplyTrip | null } {
  const reason = judgeReplyText(maskPatientLabels(sentence), context);
  return { ok: reason === null, reason };
}

/** One sentence at a time, then the whole reply. A trip replaces every word. */
export function checkReplyDocument(
  text: string,
  context: ReplyContext
): { text: string; reason: ReplyTrip | null } {
  const masked = maskPatientLabels(text);
  if (!masked.trim()) {
    return { text: factsOnlyText(context.bundle), reason: context.strict ? 'strict' : 'advice' };
  }
  let reason: ReplyTrip | null = null;
  for (const sentence of replySentences(masked)) {
    reason = judgeReplyText(sentence, context);
    if (reason) break;
  }
  if (!reason) reason = judgeReplyText(masked, context);
  if (reason) return { text: factsOnlyText(context.bundle), reason };
  return { text: masked, reason: null };
}

/**
 * True when a sentence says something was written. The caller knows that nothing was.
 * A question, a refusal, or an offer ("tell me and I'll add it") is not a claim.
 */
export function claimsWrite(text: string): boolean {
  return replySentences(text).some(
    (sentence) =>
      !sentence.endsWith('?') &&
      !DENIES_WRITE.test(sentence) &&
      (CLAIMS_WRITE.test(sentence) || (PROMISES_WRITE.test(sentence.trim()) && !CONDITION.test(sentence)))
  );
}

export function screenClinicalReply(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return FACTS_ONLY;
  if (adviceHit(trimmed)) return FACTS_ONLY;
  return maskPatientLabels(trimmed);
}

export function replySource(parts: {
  question?: string;
  earlier?: readonly { role: string; text: string }[];
  bundle?: string;
}): string {
  const doctor = (parts.earlier ?? []).filter((message) => message.role === 'doctor').map((message) => message.text);
  return [parts.question ?? '', ...doctor, parts.bundle ?? ''].join('\n');
}

export function visitReplyContext(input: {
  question: string;
  earlier?: readonly { role: string; text: string }[];
  bundle?: string;
  turnType?: string | null;
}): ReplyContext {
  return {
    source: replySource(input),
    bundle: input.bundle ?? '',
    strict: clinicalSignal(input.question, input.turnType),
  };
}

const FREE_TEXT = new Set(['examination', 'advice', 'clinicalNotes', 'referral', 'complaints']);

export function operationFreeText(operation: unknown): string[] {
  if (!operation || typeof operation !== 'object') return [];
  const row = operation as { section?: unknown; value?: unknown };
  if (typeof row.section !== 'string' || !FREE_TEXT.has(row.section)) return [];
  if (typeof row.value === 'string') return [row.value];
  if (!row.value || typeof row.value !== 'object') return [];
  const value = row.value as { name?: unknown; duration?: unknown };
  return [value.name, value.duration].filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

/** Free-text change values use the entity and advice checks. Strict mode stays on the words. */
export function freeTextTrip(text: string, source: string, catalogs?: NameCatalogs): ReplyTrip | null {
  return judgeReplyText(maskPatientLabels(text), { source, bundle: '', strict: false, catalogs });
}
