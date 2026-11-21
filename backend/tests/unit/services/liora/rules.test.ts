/**
 * Halo Sense skill slot. The fake skill lives in this file.
 * The core files do not name it.
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

import {
  finalizeReply,
  LIORA_CANNOT_HELP,
  LIORA_NOT_ON_PAGE,
  LIORA_TEXT_LIMIT,
  loadLioraSkills,
  prepareLioraAsk,
  type LioraReply,
  type LioraSkill,
} from '../../../../src/services/liora/rules';

const core = readFileSync(resolve(__dirname, '../../../../src/services/liora/rules.ts'), 'utf8');

function skill(overrides: Partial<LioraSkill> = {}): LioraSkill {
  return {
    key: 'fake',
    name: 'Fake',
    pageKinds: ['app'],
    dataClasses: ['app'],
    replyKinds: ['text'],
    instructions: 'Answer shortly.',
    buildPrompt: (input) => [input.question, ...Object.values(input.data)].filter(Boolean).join('\n'),
    checkReply: (raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const row = raw as LioraReply;
      if (row.kind !== 'text' && row.kind !== 'draft' && row.kind !== 'link') return null;
      return row;
    },
    ...overrides,
  };
}

describe('Halo Sense skill slot', () => {
  it('does not name a skill in the core', () => {
    expect(core).not.toContain('app-help');
    expect(core).not.toContain('appHelp');
    expect(core).not.toContain('fake');
  });

  it('refuses a skill that declares the patient class', () => {
    expect(() => loadLioraSkills([skill({ dataClasses: ['one-patient'] })])).toThrow(/patient class/);
  });

  it('prefers a skill that names the page, and keeps it off other pages of that kind', () => {
    const broad = skill({ key: 'broad', pageKinds: ['content'] });
    const named = skill({
      key: 'named',
      pageKinds: ['content'],
      pageKeys: ['/dashboard/social/idea'],
      dataClasses: ['content'],
    });
    const onBoard = prepareLioraAsk({
      skills: [named, broad],
      pageKey: '/dashboard/social',
      question: 'where are the columns',
      earlier: [],
      providers: { app: () => 'guide' },
    });
    const onIdea = prepareLioraAsk({
      skills: [broad, named],
      pageKey: '/dashboard/social/idea',
      question: 'write the note',
      earlier: [],
      providers: { content: () => 'the idea' },
    });
    expect(onBoard.ok && onBoard.skill.key).toBe('broad');
    expect(onIdea.ok && onIdea.skill.key).toBe('named');
  });

  it('offers a skill only on a page kind it declared', () => {
    const prepared = prepareLioraAsk({
      skills: [skill({ pageKinds: ['content'] })],
      pageKey: '/dashboard/settings',
      question: 'where is billing',
      earlier: [],
      providers: { app: () => 'guide' },
    });
    expect(prepared.ok).toBe(false);
    if (!prepared.ok) expect(prepared.message).toBe(LIORA_CANNOT_HELP);
  });

  it('offers nothing on a one-patient page', () => {
    const prepared = prepareLioraAsk({
      skills: [skill({ pageKinds: ['one-patient', 'app'] })],
      pageKey: '/dashboard/appointments/:id',
      question: 'what is this',
      earlier: [],
      providers: { app: () => 'guide' },
    });
    expect(prepared.ok).toBe(false);
    if (!prepared.ok) expect(prepared.message).toBe(LIORA_NOT_ON_PAGE);
  });

  it('treats an unknown page key as one patient', () => {
    const prepared = prepareLioraAsk({
      skills: [skill()],
      pageKey: '/dashboard/not-a-page',
      question: 'hello',
      earlier: [],
      providers: { app: () => 'guide' },
    });
    expect(prepared.ok).toBe(false);
    if (!prepared.ok) expect(prepared.message).toBe(LIORA_NOT_ON_PAGE);
  });

  it('refuses a declared class that has no provider and no summary', () => {
    const prepared = prepareLioraAsk({
      skills: [skill({ dataClasses: ['counts'], pageKinds: ['counts'] })],
      pageKey: '/dashboard/insights',
      question: 'how many',
      earlier: [],
      providers: {},
    });
    expect(prepared.ok).toBe(false);
  });

  it('hands a page summary only to a skill that declared that class', () => {
    const content = prepareLioraAsk({
      skills: [skill({ pageKinds: ['content'], dataClasses: ['content'], replyKinds: ['text'] })],
      pageKey: '/dashboard/social',
      question: 'what is on screen',
      earlier: [],
      pageSummary: 'card title Fees',
      providers: { content: () => 'content-guide' },
    });
    expect(content.ok).toBe(true);
    if (content.ok) expect(content.prompt).toContain('card title Fees');

    const appOnly = prepareLioraAsk({
      skills: [skill({ pageKinds: ['content'] })],
      pageKey: '/dashboard/social',
      question: 'what is on screen',
      earlier: [],
      pageSummary: 'card title Fees',
      providers: { app: () => 'app-guide' },
    });
    expect(appOnly.ok).toBe(true);
    if (appOnly.ok) {
      expect(appOnly.prompt).toContain('app-guide');
      expect(appOnly.prompt).not.toContain('card title Fees');
    }
  });

  it('drops a reply kind the skill did not declare', () => {
    const fake = skill({
      replyKinds: ['text'],
      checkReply: () => ({ kind: 'draft', text: 'here', draft: 'a caption' }),
    });
    expect(finalizeReply(fake, {}).text).toBe(LIORA_CANNOT_HELP);
  });

  it('drops a link that is not an openable page and clips long text', () => {
    const fake = skill({
      replyKinds: ['text', 'link', 'draft'],
      checkReply: (raw) => raw as LioraReply,
    });
    expect(finalizeReply(fake, { kind: 'link', text: 'Go', pageKey: '/dashboard/nope' }).text).toBe(
      LIORA_CANNOT_HELP
    );
    expect(
      finalizeReply(fake, { kind: 'link', text: 'Go', pageKey: '/dashboard/appointments/:id' }).text
    ).toBe(LIORA_CANNOT_HELP);
    const long = 'a'.repeat(LIORA_TEXT_LIMIT + 50);
    const clipped = finalizeReply(fake, { kind: 'text', text: long });
    expect(clipped.text).toHaveLength(LIORA_TEXT_LIMIT);
  });

  it('puts the administrative line on every prompt and redacts before the model', () => {
    const prepared = prepareLioraAsk({
      skills: [skill()],
      pageKey: '/dashboard/settings',
      question: 'email ada@clinic.test or call 9876543210',
      earlier: [{ role: 'doctor', text: 'also ada@clinic.test' }],
      providers: { app: () => 'the guide' },
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.prompt).toContain('do not diagnose or prescribe');
    expect(prepared.prompt).toContain('[REDACTED_EMAIL]');
    expect(prepared.prompt).toContain('[REDACTED_PHONE]');
    expect(prepared.prompt).not.toContain('ada@clinic.test');
    expect(prepared.prompt).not.toContain('9876543210');
  });

  it('runs a fake skill passed in from this file', () => {
    const prepared = prepareLioraAsk({
      skills: [skill({ instructions: 'Fake skill only.' })],
      pageKey: '/dashboard/settings/billing',
      question: 'where are invoices',
      earlier: [],
      providers: { app: () => 'billing page' },
    });
    expect(prepared.ok).toBe(true);
    if (prepared.ok) {
      expect(prepared.skill.key).toBe('fake');
      expect(prepared.prompt).toContain('where are invoices');
    }
  });

  it('hands the profile only to a skill that declares it, and skips a failed read', () => {
    const withProfile = prepareLioraAsk({
      skills: [skill({ dataClasses: ['app', 'profile'] })],
      pageKey: '/dashboard/settings',
      question: 'who am I',
      earlier: [],
      providers: { app: () => 'the guide', profile: () => 'City: Pune' },
    });
    expect(withProfile.ok).toBe(true);
    if (withProfile.ok) {
      expect(withProfile.dataClasses).toEqual(['app', 'profile']);
      expect(withProfile.prompt).toContain('City: Pune');
    }

    const failed = prepareLioraAsk({
      skills: [skill({ dataClasses: ['app', 'profile'] })],
      pageKey: '/dashboard/settings',
      question: 'who am I',
      earlier: [],
      providers: { app: () => 'the guide', profile: () => null },
    });
    expect(failed.ok).toBe(true);
    if (failed.ok) {
      expect(failed.dataClasses).toEqual(['app']);
      expect(failed.prompt).not.toContain('Pune');
    }

    const appOnly = prepareLioraAsk({
      skills: [skill()],
      pageKey: '/dashboard/settings',
      question: 'where is billing',
      earlier: [],
      providers: { app: () => 'the guide', profile: () => 'City: Pune' },
    });
    expect(appOnly.ok).toBe(true);
    if (appOnly.ok) {
      expect(appOnly.prompt).not.toContain('Pune');
    }
  });
});
