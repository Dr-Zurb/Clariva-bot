/**
 * AxoAid skill slot.
 * This file does not import a skill. The skill list does.
 * The rules here cannot be switched off by a skill.
 */

import { redactPhiForAI } from '../ai-service';
import { maskHaloSenseFields, type ClinicalShield, type MaskFieldInput } from './mask-fields';
import { emptyMaskCounts, type MaskCounts } from './mask';
import { HALO_SENSE_NOTE_LIMIT } from './notes';
import {
  CHART_RECORD_PAGE,
  isChartRecordPage,
  isOpenablePageKey,
  resolveServerPage,
  type LioraDataClass,
  type LioraPageKind,
  type LioraReplyKind,
} from './pages';

export const LIORA_TEXT_LIMIT = 1200;
export const LIORA_DRAFT_LIMIT = 2000;
export const LIORA_CANNOT_HELP = 'AxoAid cannot help with that here.';
export const LIORA_NOT_ON_PAGE = 'AxoAid is not on this page.';
/** App help and every skill that does not declare its own. */
export const LIORA_STRICT_TEMPERATURE = 0.2;
/**
 * Room for a few short paragraphs. A skill opts in. App help does not.
 * 700 tokens is the cap, not the target. 1,800 characters is what the doctor can see.
 */
export const LIORA_COACH_TEMPERATURE = 0.7;
export const LIORA_COACH_MAX_TOKENS = 700;
export const LIORA_COACH_TEXT_LIMIT = 1800;

const ADMIN_LINE =
  'You give administrative help only. You do not diagnose or prescribe. You suggest. The doctor decides.';

export interface LioraMessage {
  role: 'doctor' | 'assistant';
  text: string;
}

export interface LioraModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LioraModelCall {
  messages: readonly LioraModelMessage[];
  temperature: number;
  maxTokens: number;
  /** Visit agent only. Omitted calls use the shared AxoAid model. */
  model?: string;
  reasoningEffort?: 'none' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
  responseFormat?: {
    type: 'json_schema';
    json_schema: {
      name: string;
      strict: boolean;
      schema: Record<string, unknown>;
    };
  };
}

export interface LioraReply {
  kind: LioraReplyKind;
  text: string;
  draft?: string;
  /** One short line. Only a Reel draft carries it. */
  hook?: string;
  /** Medical facts the doctor should read. Insert does not use these. */
  checks?: string[];
  pageKey?: string;
  pageName?: string;
  /** Post titles. The panel shows these as tick boxes. */
  titles?: string[];
  /** One line the doctor may keep. Nothing is saved until they press Yes. */
  note?: string;
  /** Chart edits. The core does not read the values. The skill checks each one. */
  operations?: unknown[];
  /** Visit turn. Omitted on Today's AxoAid. */
  turnType?: string;
  /** True only when the doctor asked to undo. */
  undo?: boolean;
  /** How to rate this reply. Keys only. Omitted when the model was not called. */
  rate?: { id: string; skill: string; model: string; pageKind: string };
}

export interface LioraTurnInput {
  question: string;
  pageKey: string;
  pageKind: LioraPageKind;
  pageName: string;
  earlier: readonly LioraMessage[];
  data: Partial<Record<LioraDataClass, string>>;
  /** Titles already in Ideas. Omitted when this ask did not send them. */
  avoid?: readonly string[];
  /** Titles already shown in this chat. Omitted when this ask did not send them. */
  shown?: readonly string[];
}

export type LioraProvider = (ctx: {
  pageKey: string;
  pageKind: LioraPageKind;
  pageName: string;
}) => string | null;

export interface LioraSkill {
  key: string;
  name: string;
  pageKinds: readonly LioraPageKind[];
  /** When set, this skill runs only on these page keys, and it wins over a page-kind match. */
  pageKeys?: readonly string[];
  /**
   * Visit-page chart skill. The only skill allowed to read one patient.
   * It may not declare notes, the board, content, the profile, the app, or counts.
   */
  chart?: boolean;
  /** Reads its answer off the text it is given, so it runs on the cheaper model. */
  light?: boolean;
  /** Clinical words the mask leaves in place. Read once per ask. Omitted on Today's skills. */
  clinicalShield?: () => ClinicalShield;
  dataClasses: readonly LioraDataClass[];
  replyKinds: readonly LioraReplyKind[];
  /** How freely it writes. Omitted stays strict. */
  temperature?: number;
  /** Longest completion, in tokens. Omitted uses the AxoAid setting. */
  maxTokens?: number;
  /** Longest text the doctor sees. Omitted stays at the strict limit. */
  textLimit?: number;
  /** Longest draft. Omitted stays at the shared limit, which clips. Set, and a longer draft comes back as text. */
  draftLimit?: number;
  /** Structured model output. Omitted on Today's skills. */
  responseFormat?: LioraModelCall['responseFormat'];
  instructions: string;
  buildPrompt: (input: LioraTurnInput) => string;
  checkReply: (raw: unknown, input?: LioraTurnInput) => LioraReply | null;
  localReply?: (input: LioraTurnInput) => LioraReply | null;
}

const CHART_FORBIDDEN: ReadonlySet<LioraDataClass> = new Set([
  'notes',
  'board',
  'content',
  'profile',
  'app',
  'counts',
]);

export function loadLioraSkills(skills: readonly LioraSkill[]): readonly LioraSkill[] {
  for (const skill of skills) {
    if (!skill.dataClasses.includes('one-patient')) continue;
    const keys = skill.pageKeys ?? [];
    const visitOnly = keys.length === 1 && keys[0] === CHART_RECORD_PAGE;
    const forbidden = skill.dataClasses.some((item) => CHART_FORBIDDEN.has(item));
    if (skill.chart !== true || !visitOnly || forbidden) {
      throw new Error(`refusing skill ${skill.key}: patient class`);
    }
  }
  return skills;
}

export interface PreparedAsk {
  ok: true;
  skill: LioraSkill;
  pageKind: LioraPageKind;
  dataClasses: LioraDataClass[];
  prompt: string;
  turns: readonly LioraModelMessage[];
  temperature: number;
  maxTokens: number | null;
  local: LioraReply | null;
  /** The turn the skill saw. The model path uses it when checking the reply. */
  turn: LioraTurnInput;
  sentAs?: string;
  maskCounts: MaskCounts;
  namesAvailable: boolean;
}

export interface RefusedAsk {
  ok: false;
  message: string;
}

function clip(value: string | undefined, limit: number): string {
  const text = (value ?? '').trim();
  if (text.length <= limit) return text;
  return text.slice(0, limit);
}

function pageClass(kind: LioraPageKind): LioraDataClass | null {
  if (kind === 'app') return 'app';
  if (kind === 'content') return 'content';
  if (kind === 'counts') return 'counts';
  if (kind === 'one-patient') return 'one-patient';
  return null;
}

/** Copies a proposed note off the model JSON. The ask path still screens it. */
export function withOfferedNote(reply: LioraReply, raw: unknown): LioraReply {
  if (!raw || typeof raw !== 'object') return reply;
  const line = (raw as { note?: unknown }).note;
  if (typeof line !== 'string') return reply;
  const text = line.trim();
  if (!text || text.length > HALO_SENSE_NOTE_LIMIT) return reply;
  return { ...reply, note: text };
}

function carriedNote(reply: LioraReply): { note?: string } {
  const line = reply.note?.trim();
  if (!line) return {};
  return { note: line };
}

function carriedVisit(reply: LioraReply): { turnType?: string; undo?: boolean } {
  const turnType = reply.turnType?.trim();
  return {
    ...(turnType ? { turnType } : {}),
    ...(reply.undo === true ? { undo: true } : {}),
  };
}

const PAGE_LINK = /\s*\[([^\]]+)\]\(\s*(\/dashboard[^\s)]*)\s*\)/g;

/**
 * A page written as "[Billing](/dashboard/...)" is never shown as code.
 * Inside a sentence the page's name stays. On its own at the end it goes, and the button replaces it.
 */
function linkOutOfText(skill: LioraSkill, reply: LioraReply): LioraReply {
  if ((reply.kind !== 'text' && reply.kind !== 'link') || !reply.text.includes('](')) return reply;
  const found = [...reply.text.matchAll(PAGE_LINK)].map((match) => match[2]);
  if (found.length === 0) return reply;
  const pageKey = reply.kind === 'link' ? reply.pageKey : found.find((key) => key && isOpenablePageKey(key));
  const asLink = pageKey !== undefined && skill.replyKinds.includes('link');
  const closed = asLink ? reply.text.replace(/([.!?])(?:\s*\[[^\]]+\]\(\s*\/dashboard[^\s)]*\s*\))+\s*$/, '$1') : reply.text;
  const text = closed.replace(PAGE_LINK, ' $1').trim();
  return asLink ? { ...reply, kind: 'link', text, pageKey } : { ...reply, text };
}

export function finalizeReply(skill: LioraSkill, raw: unknown, input?: LioraTurnInput): LioraReply {
  const answered = skill.checkReply(raw, input);
  const checked = answered ? linkOutOfText(skill, answered) : null;
  if (!checked || !skill.replyKinds.includes(checked.kind)) {
    return { kind: 'text', text: LIORA_CANNOT_HELP };
  }
  const textLimit = skill.textLimit ?? LIORA_TEXT_LIMIT;
  if (checked.kind === 'draft') {
    const rawDraft = (checked.draft ?? '').trim();
    if (!rawDraft) return { kind: 'text', text: LIORA_CANNOT_HELP };
    if (skill.draftLimit && rawDraft.length > skill.draftLimit) {
      const why = clip(checked.text, textLimit);
      return { kind: 'text', text: why || 'That draft is too long to insert.', ...carriedNote(checked) };
    }
    const draft = skill.draftLimit ? rawDraft : clip(rawDraft, LIORA_DRAFT_LIMIT);
    const text = clip(checked.text, textLimit);
    if (!draft) return { kind: 'text', text: LIORA_CANNOT_HELP };
    const hook = checked.hook?.trim();
    const checks = checked.checks?.map((line) => line.trim()).filter((line) => line.length > 0);
    return {
      kind: 'draft',
      text,
      draft,
      ...(hook ? { hook } : {}),
      ...(checks && checks.length > 0 ? { checks } : {}),
      ...carriedNote(checked),
    };
  }
  if (checked.kind === 'titles') {
    const titles = checked.titles ?? [];
    const text = clip(checked.text, textLimit);
    if (!text || titles.length === 0) return { kind: 'text', text: LIORA_CANNOT_HELP };
    return { kind: 'titles', text, titles };
  }
  if (checked.kind === 'changes') {
    const text = clip(checked.text, textLimit);
    const operations = Array.isArray(checked.operations) ? checked.operations.slice(0, 40) : [];
    if (!text) return { kind: 'text', text: LIORA_CANNOT_HELP };
    if (operations.length === 0) return { kind: 'text', text, ...carriedVisit(checked) };
    return { kind: 'changes', text, operations, ...carriedVisit(checked) };
  }
  if (checked.kind === 'link') {
    const pageKey = checked.pageKey ?? '';
    if (!isOpenablePageKey(pageKey)) {
      return { kind: 'text', text: LIORA_CANNOT_HELP };
    }
    const text = clip(checked.text, textLimit);
    if (!text) return { kind: 'text', text: LIORA_CANNOT_HELP };
    const page = resolveServerPage(pageKey);
    return { kind: 'link', text, pageKey, pageName: page.name, ...carriedNote(checked) };
  }
  const text = clip(checked.text, textLimit);
  if (!text) return { kind: 'text', text: LIORA_CANNOT_HELP };
  return { kind: 'text', text, ...carriedNote(checked), ...carriedVisit(checked) };
}

/** The reply object when the model wrote words first and the JSON after them. */
function trailingReply(text: string): unknown | null {
  const at = text.search(/\{\s*"kind"\s*:/);
  if (at < 0) return null;
  try {
    const parsed = JSON.parse(text.slice(at)) as { text?: unknown } | null;
    if (parsed && typeof parsed.text === 'string' && parsed.text.trim()) return parsed;
  } catch {
    // Cut off, or more words after it. The words in front are still the answer.
  }
  return { kind: 'text', text: text.slice(0, at).trim() };
}

export function parseModelReply(text: string): unknown {
  const trimmed = text
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return trailingReply(trimmed) ?? { kind: 'text', text: trimmed };
  }
}

const OPTIONAL_CLASS: ReadonlySet<LioraDataClass> = new Set(['profile', 'board', 'notes']);

export function selectLioraSkill(skills: readonly LioraSkill[], pageKey: string): LioraSkill | null {
  const page = resolveServerPage(pageKey);
  if (page.kind === 'one-patient') {
    if (!isChartRecordPage(page.pageKey)) return null;
    return (
      skills.find((item) => item.chart === true && item.pageKeys?.includes(page.pageKey)) ?? null
    );
  }
  const named = skills.find((item) => item.chart !== true && item.pageKeys?.includes(page.pageKey));
  if (named) return named;
  return (
    skills.find(
      (item) => item.chart !== true && (item.pageKeys?.length ?? 0) === 0 && item.pageKinds.includes(page.kind)
    ) ?? null
  );
}

function voiceOf(skill: LioraSkill): { temperature: number; maxTokens: number | null } {
  return {
    temperature: skill.temperature ?? LIORA_STRICT_TEMPERATURE,
    maxTokens: skill.maxTokens ?? null,
  };
}

/** Each earlier line, then the question. Every line is masked, then redacted, on its own. */
export function lioraTurns(
  earlier: readonly LioraMessage[],
  question: string
): readonly LioraModelMessage[] {
  const turns: LioraModelMessage[] = [];
  for (const message of earlier) {
    const content = redactPhiForAI(message.text);
    if (!content.trim()) continue;
    turns.push({
      role: message.role === 'assistant' ? 'assistant' : 'user',
      content,
    });
  }
  turns.push({ role: 'user', content: redactPhiForAI(question) });
  return turns;
}

export function prepareLioraAsk(args: {
  skills: readonly LioraSkill[];
  pageKey: string;
  question: string;
  earlier: readonly LioraMessage[];
  pageSummary?: string;
  avoid?: readonly string[];
  shown?: readonly string[];
  providers: Partial<Record<LioraDataClass, LioraProvider>>;
  mask?: MaskFieldInput & { namesAvailable?: boolean };
}): PreparedAsk | RefusedAsk {
  const page = resolveServerPage(args.pageKey);
  const skill = selectLioraSkill(args.skills, args.pageKey);
  if (page.kind === 'one-patient' && (!skill || skill.chart !== true)) {
    return { ok: false, message: LIORA_NOT_ON_PAGE };
  }
  if (!skill) return { ok: false, message: LIORA_CANNOT_HELP };

  const originalSummary = (args.pageSummary ?? '').trim();
  const built = collectSkillData(skill, page, originalSummary, args.providers);
  if (!built.ok) return built;

  const voice = voiceOf(skill);
  const localInput: LioraTurnInput = {
    question: args.question,
    pageKey: page.pageKey,
    pageKind: page.kind,
    pageName: page.name,
    earlier: args.earlier,
    data: built.data,
    ...(args.avoid ? { avoid: args.avoid } : {}),
    ...(args.shown ? { shown: args.shown } : {}),
  };
  const localRaw = skill.localReply?.(localInput) ?? null;
  if (localRaw) {
    return {
      ok: true,
      skill,
      pageKind: page.kind,
      dataClasses: built.handed,
      prompt: '',
      turns: lioraTurns(args.earlier, args.question),
      temperature: voice.temperature,
      maxTokens: voice.maxTokens,
      local: finalizeReply(skill, localRaw, localInput),
      turn: localInput,
      maskCounts: emptyMaskCounts(),
      namesAvailable: false,
    };
  }

  const masked = args.mask
    ? maskHaloSenseFields({
        question: args.question,
        earlier: args.earlier,
        pageSummary: originalSummary,
        avoid: args.avoid,
        shown: args.shown,
        patientNames: args.mask.patientNames,
        cueNames: args.mask.cueNames,
        doctorCity: args.mask.doctorCity,
        now: args.mask.now,
        ...(skill.clinicalShield ? { clinical: skill.clinicalShield() } : {}),
      })
    : null;
  const question = masked?.question ?? args.question;
  const earlier = masked?.earlier ?? args.earlier;
  const summary = masked?.pageSummary ?? originalSummary;
  const modelData =
    summary === originalSummary ? built : collectSkillData(skill, page, summary, args.providers);
  if (!modelData.ok) return modelData;

  const input: LioraTurnInput = {
    question,
    pageKey: page.pageKey,
    pageKind: page.kind,
    pageName: page.name,
    earlier,
    data: modelData.data,
    ...(args.avoid ? { avoid: masked?.avoid ?? [...args.avoid] } : {}),
    ...(args.shown ? { shown: masked?.shown ?? [...args.shown] } : {}),
  };
  const prompt = redactPhiForAI(
    [ADMIN_LINE, skill.instructions, skill.buildPrompt(input)].filter(Boolean).join('\n\n')
  );
  return {
    ok: true,
    skill,
    pageKind: page.kind,
    dataClasses: modelData.handed,
    prompt,
    turns: lioraTurns(earlier, question),
    temperature: voice.temperature,
    maxTokens: voice.maxTokens,
    local: null,
    turn: input,
    ...(masked?.sentAs ? { sentAs: masked.sentAs } : {}),
    maskCounts: masked?.counts ?? emptyMaskCounts(),
    namesAvailable: args.mask?.namesAvailable === true,
  };
}

function collectSkillData(
  skill: LioraSkill,
  page: { pageKey: string; kind: LioraPageKind; name: string },
  summary: string,
  providers: Partial<Record<LioraDataClass, LioraProvider>>
): { ok: true; data: Partial<Record<LioraDataClass, string>>; handed: LioraDataClass[] } | RefusedAsk {
  const summaryClass = pageClass(page.kind);
  const data: Partial<Record<LioraDataClass, string>> = {};
  const handed: LioraDataClass[] = [];
  for (const dataClass of skill.dataClasses) {
    const provider = providers[dataClass];
    const summaryForClass = summary && summaryClass === dataClass ? `On screen:\n${summary}` : '';
    if (!provider && !summaryForClass) {
      return { ok: false, message: LIORA_CANNOT_HELP };
    }
    const provided = provider
      ? provider({ pageKey: page.pageKey, pageKind: page.kind, pageName: page.name })
      : '';
    if (provided === null) {
      if (OPTIONAL_CLASS.has(dataClass)) continue;
      if (!summaryForClass) return { ok: false, message: LIORA_CANNOT_HELP };
    }
    data[dataClass] = [provided ?? '', summaryForClass].filter((part) => part.length > 0).join('\n');
    handed.push(dataClass);
  }
  return { ok: true, data, handed };
}
