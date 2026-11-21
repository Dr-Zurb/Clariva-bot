/**
 * Halo Sense skill slot.
 * This file does not import a skill. The skill list does.
 * The rules here cannot be switched off by a skill.
 */

import { redactPhiForAI } from '../ai-service';
import {
  isOpenablePageKey,
  resolveServerPage,
  type LioraDataClass,
  type LioraPageKind,
  type LioraReplyKind,
} from './pages';

export const LIORA_TEXT_LIMIT = 1200;
export const LIORA_DRAFT_LIMIT = 2000;
export const LIORA_CANNOT_HELP = 'Halo Sense cannot help with that here.';
export const LIORA_NOT_ON_PAGE = 'Halo Sense is not on this page.';

const ADMIN_LINE =
  'You give administrative help only. You do not diagnose or prescribe. You suggest. The doctor decides.';

export interface LioraMessage {
  role: 'doctor' | 'assistant';
  text: string;
}

export interface LioraReply {
  kind: LioraReplyKind;
  text: string;
  draft?: string;
  pageKey?: string;
  pageName?: string;
}

export interface LioraTurnInput {
  question: string;
  pageKey: string;
  pageKind: LioraPageKind;
  pageName: string;
  earlier: readonly LioraMessage[];
  data: Partial<Record<LioraDataClass, string>>;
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
  dataClasses: readonly LioraDataClass[];
  replyKinds: readonly LioraReplyKind[];
  instructions: string;
  buildPrompt: (input: LioraTurnInput) => string;
  checkReply: (raw: unknown) => LioraReply | null;
  localReply?: (input: LioraTurnInput) => LioraReply | null;
}

export function loadLioraSkills(skills: readonly LioraSkill[]): readonly LioraSkill[] {
  for (const skill of skills) {
    if (skill.dataClasses.includes('one-patient')) {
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
  local: LioraReply | null;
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
  return null;
}

export function finalizeReply(skill: LioraSkill, raw: unknown): LioraReply {
  const checked = skill.checkReply(raw);
  if (!checked || !skill.replyKinds.includes(checked.kind)) {
    return { kind: 'text', text: LIORA_CANNOT_HELP };
  }
  if (checked.kind === 'draft') {
    const draft = clip(checked.draft, LIORA_DRAFT_LIMIT);
    const text = clip(checked.text, LIORA_TEXT_LIMIT);
    if (!draft) return { kind: 'text', text: LIORA_CANNOT_HELP };
    return { kind: 'draft', text, draft };
  }
  if (checked.kind === 'link') {
    const pageKey = checked.pageKey ?? '';
    if (!isOpenablePageKey(pageKey)) {
      return { kind: 'text', text: LIORA_CANNOT_HELP };
    }
    const text = clip(checked.text, LIORA_TEXT_LIMIT);
    if (!text) return { kind: 'text', text: LIORA_CANNOT_HELP };
    const page = resolveServerPage(pageKey);
    return { kind: 'link', text, pageKey, pageName: page.name };
  }
  const text = clip(checked.text, LIORA_TEXT_LIMIT);
  if (!text) return { kind: 'text', text: LIORA_CANNOT_HELP };
  return { kind: 'text', text };
}

export function parseModelReply(text: string): unknown {
  const trimmed = text
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return null;
  }
}

export function prepareLioraAsk(args: {
  skills: readonly LioraSkill[];
  pageKey: string;
  question: string;
  earlier: readonly LioraMessage[];
  pageSummary?: string;
  providers: Partial<Record<LioraDataClass, LioraProvider>>;
}): PreparedAsk | RefusedAsk {
  const page = resolveServerPage(args.pageKey);
  if (page.kind === 'one-patient') {
    return { ok: false, message: LIORA_NOT_ON_PAGE };
  }
  const named = args.skills.find((item) => item.pageKeys?.includes(page.pageKey));
  const skill =
    named ??
    args.skills.find(
      (item) => (item.pageKeys?.length ?? 0) === 0 && item.pageKinds.includes(page.kind)
    );
  if (!skill) return { ok: false, message: LIORA_CANNOT_HELP };

  const summaryClass = pageClass(page.kind);
  const summary = (args.pageSummary ?? '').trim();
  const data: Partial<Record<LioraDataClass, string>> = {};
  const handed: LioraDataClass[] = [];
  for (const dataClass of skill.dataClasses) {
    const provider = args.providers[dataClass];
    const summaryForClass =
      summary && summaryClass === dataClass ? `On screen:\n${summary}` : '';
    if (!provider && !summaryForClass) {
      return { ok: false, message: LIORA_CANNOT_HELP };
    }
    const provided = provider
      ? provider({ pageKey: page.pageKey, pageKind: page.kind, pageName: page.name })
      : '';
    if (provided === null) {
      if (dataClass === 'profile') continue;
      if (!summaryForClass) return { ok: false, message: LIORA_CANNOT_HELP };
    }
    data[dataClass] = [provided ?? '', summaryForClass].filter((part) => part.length > 0).join('\n');
    handed.push(dataClass);
  }

  const input: LioraTurnInput = {
    question: args.question,
    pageKey: page.pageKey,
    pageKind: page.kind,
    pageName: page.name,
    earlier: args.earlier,
    data,
  };
  const localRaw = skill.localReply?.(input) ?? null;
  if (localRaw) {
    return {
      ok: true,
      skill,
      pageKind: page.kind,
      dataClasses: handed,
      prompt: '',
      local: finalizeReply(skill, localRaw),
    };
  }

  const prompt = redactPhiForAI(
    [ADMIN_LINE, skill.instructions, skill.buildPrompt(input)].filter(Boolean).join('\n\n')
  );
  return {
    ok: true,
    skill,
    pageKind: page.kind,
    dataClasses: handed,
    prompt,
    local: null,
  };
}
