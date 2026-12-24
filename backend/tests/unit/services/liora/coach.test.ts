import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

import { answerHaloSense } from '../../../../src/services/liora/answer';
import { agreeHaloSense } from '../../../../src/services/liora/ask';
import { lioraProviders, lioraSkills } from '../../../../src/services/liora/registry';
import {
  LIORA_CANNOT_HELP,
  LIORA_COACH_MAX_TOKENS,
  LIORA_COACH_TEMPERATURE,
  prepareLioraAsk,
  type LioraModelCall,
} from '../../../../src/services/liora/rules';
import { CLINICAL_LINE } from '../../../../src/services/liora/skills/app-help';
import { coachSkill, PRACTICE_ASK, PRACTICE_PAGE } from '../../../../src/services/liora/skills/coach';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';

const NOW = new Date('2026-11-24T12:00:00.000Z');
const ZONE = 'Asia/Kolkata';

function titles(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Title ${index + 1}`);
}

function harness() {
  const store = createMemoryLioraStore();
  const callModel = jest.fn(async (input: string | LioraModelCall) => {
    const prompt = typeof input === 'string' ? input : input.messages.map((message) => message.content).join('\n');
    const asked = prompt.match(/exactly (\d+) titles/);
    if (prompt.includes('{"titles"')) {
      const count = asked ? Number(asked[1]) : 2;
      return { text: JSON.stringify({ titles: titles(count) }), tokensSent: 3, tokensReceived: 3 };
    }
    const last = typeof input === 'string' ? '' : (input.messages[input.messages.length - 1]?.content ?? '');
    if (
      last === 'i m out of ideas suggest something' ||
      last === 'i need more' ||
      last === '5 more in Hindi'
    ) {
      return {
        text: JSON.stringify({
          kind: 'titles',
          text: 'A few for this clinic.',
          titles: titles(5),
        }),
        tokensSent: 4,
        tokensReceived: 4,
      };
    }
    return {
      text: JSON.stringify({ kind: 'text', text: 'Hello. Two cards are waiting in Making.' }),
      tokensSent: 4,
      tokensReceived: 8,
    };
  });
  const audits: Record<string, unknown>[] = [];
  const deps = {
    store,
    now: () => NOW,
    zone: async () => ZONE,
    skills: lioraSkills,
    providers: {
      ...lioraProviders(),
      profile: () => 'Specialty: Dermatology\nCity: Pune\nLanguages: Hindi',
      board: () => 'Making: 2\nOldest Making card: 9 days',
      notes: () => null,
    },
    callModel: async (call: LioraModelCall) => callModel(call),
    audit: async (metadata: Record<string, unknown>) => {
      audits.push(metadata);
    },
    enabled: true,
    dailyLimit: 50,
    isPaying: async () => true,
    earlierLimit: 6,
    modelName: 'gpt-4o-mini',
    patientNames: async () => ({ names: [], cueNames: [], available: true }),
  };
  return { store, callModel, audits, deps };
}

describe('social coach', () => {
  const registry = readFileSync(resolve(__dirname, '../../../../src/services/liora/registry.ts'), 'utf8');
  const core = readFileSync(resolve(__dirname, '../../../../src/services/liora/rules.ts'), 'utf8');

  it('is one skill file and one registry line', () => {
    expect(coachSkill.key).toBe('coach');
    expect(coachSkill.pageKeys).toEqual(['/dashboard/social']);
    expect(coachSkill.dataClasses).toEqual(['app', 'profile', 'board', 'notes']);
    expect(coachSkill.instructions).toContain('When earlier turns are present, a short reply continues that talk. Do not greet again.');
    expect(coachSkill.temperature).toBe(LIORA_COACH_TEMPERATURE);
    expect(coachSkill.maxTokens).toBe(LIORA_COACH_MAX_TOKENS);
    expect(registry).toContain('coachSkill');
    expect(core).not.toContain('coachSkill');
    expect(core).not.toContain("skills/coach");
  });

  it('keeps ok on the last question instead of greeting again', () => {
    const input = {
      question: 'ok',
      pageKey: '/dashboard/social',
      pageKind: 'content' as const,
      pageName: 'Social board',
      earlier: [
        { role: 'doctor' as const, text: 'Help me finish a card in Making' },
        {
          role: 'assistant' as const,
          text: 'Which card do you want to finish, and what is left on it?',
        },
      ],
      data: {},
    };
    expect(coachSkill.buildPrompt(input)).toContain('Do not greet and do not introduce yourself.');
    const reply = coachSkill.checkReply(
      { kind: 'text', text: "Hi, Doctor! I'm here with you on the Social board." },
      input
    );
    expect(reply?.kind).toBe('text');
    expect(reply?.text).toBe('Which card do you want to finish, and what is left on it?');
  });

  let kit: ReturnType<typeof harness>;

  beforeEach(async () => {
    kit = harness();
    await agreeHaloSense('doctor-a', kit.deps);
  });

  it('picks the coach for a greeting and keeps settings on app help', async () => {
    const greeted = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c1',
        question: 'hi',
        pageKey: '/dashboard/social',
      },
      kit.deps
    );
    expect(greeted.reply.kind).toBe('text');
    expect(kit.audits[0]).toMatchObject({ skill_key: 'coach', data_classes: ['app', 'profile', 'board'] });
    const call = kit.callModel.mock.calls[0]?.[0] as LioraModelCall;
    expect(call.temperature).toBe(LIORA_COACH_TEMPERATURE);
    expect(call.maxTokens).toBe(LIORA_COACH_MAX_TOKENS);
    expect(call.messages[0]?.content).toContain('/dashboard/settings/integrations');
    expect(call.messages[0]?.content).toContain('Oldest Making card: 9 days');
    expect(call.messages[0]?.content).toContain('Languages: Hindi');
    expect(call.messages[call.messages.length - 1]?.content).toBe('hi');

    await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c2',
        question: 'hi',
        pageKey: '/dashboard/settings',
      },
      kit.deps
    );
    expect(kit.audits[1]).toMatchObject({ skill_key: 'app-help', data_classes: ['app'] });
    const settings = kit.callModel.mock.calls[1]?.[0] as LioraModelCall;
    expect(settings.temperature).toBe(0.2);
    expect(settings.messages.map((message) => message.content).join('\n')).not.toContain('Languages: Hindi');
  });

  it('still returns a title list from the social board', async () => {
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c3',
        question: 'Give me 10 ideas',
        pageKey: '/dashboard/social',
      },
      kit.deps
    );
    expect(result.reply.kind).toBe('titles');
    expect(kit.audits[0]).toMatchObject({ skill_key: 'idea-titles' });
  });

  it('lets the coach list titles when the question does not name a count', async () => {
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c5',
        question: 'i m out of ideas suggest something',
        pageKey: '/dashboard/social',
        avoid: ['Winter skin'],
      },
      kit.deps
    );
    expect(result.reply.kind).toBe('titles');
    if (result.reply.kind !== 'titles') return;
    expect(result.reply.titles).toHaveLength(5);
    expect(result.reply.text).toBe('A few for this clinic.');
    expect(kit.callModel).toHaveBeenCalledTimes(1);
    const call = kit.callModel.mock.calls[0]?.[0] as LioraModelCall;
    expect(call.messages[0]?.content).toContain('Winter skin');
    expect(call.messages[0]?.content).toContain('Specialty: Dermatology');
    const audit = JSON.stringify(kit.audits);
    expect(audit).toContain('coach');
    expect(audit).not.toContain('idea-titles');
    expect(audit).not.toContain('Winter skin');
    expect(audit).not.toContain('Title 1');
    expect(await kit.store.getAsks('doctor-a', '2026-11-24')).toBe(1);
  });

  it('continues a list without repeating a title already shown', async () => {
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c6',
        question: 'i need more',
        pageKey: '/dashboard/social',
        shown: ['Kept title'],
      },
      kit.deps
    );
    expect(result.reply.kind).toBe('titles');
    if (result.reply.kind !== 'titles') return;
    expect(result.reply.titles).not.toContain('Kept title');
    const call = kit.callModel.mock.calls[0]?.[0] as LioraModelCall;
    expect(call.messages[0]?.content).toContain('Kept title');
    expect(await kit.store.getAsks('doctor-a', '2026-11-24')).toBe(1);
  });

  it('asks for five Hindi titles and refuses a short list', async () => {
    kit.callModel.mockResolvedValueOnce({
      text: JSON.stringify({ kind: 'titles', text: 'Short.', titles: titles(4) }),
      tokensSent: 1,
      tokensReceived: 1,
    });
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c7',
        question: '5 more in Hindi',
        pageKey: '/dashboard/social',
      },
      kit.deps
    );
    expect(result.reply).toMatchObject({ kind: 'text', text: LIORA_CANNOT_HELP });
    expect((result.reply as { rate?: { skill: string; pageKind: string } }).rate).toMatchObject({
      skill: 'coach',
      pageKind: 'content',
    });
    const call = kit.callModel.mock.calls[0]?.[0] as LioraModelCall;
    expect(call.messages[0]?.content).toContain('in Hindi');
  });

  it('asks once when no specialty is saved, and uses the answer after that', async () => {
    const noSpecialty = {
      ...kit.deps,
      providers: { ...kit.deps.providers, profile: () => 'Languages: English' },
    };
    const asked = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c8',
        question: 'i m out of ideas suggest something',
        pageKey: '/dashboard/social',
      },
      noSpecialty
    );
    expect(asked.reply).toEqual({ kind: 'link', text: PRACTICE_ASK, pageKey: PRACTICE_PAGE, pageName: 'Practice setup → Practice info' });
    expect(kit.callModel).not.toHaveBeenCalled();
    expect(await kit.store.getAsks('doctor-a', '2026-11-24')).toBe(0);

    const next = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c9',
        question: 'i m out of ideas suggest something',
        pageKey: '/dashboard/social',
        earlier: [
          { role: 'assistant', text: PRACTICE_ASK },
          { role: 'doctor', text: 'Dermatology' },
        ],
      },
      noSpecialty
    );
    expect(next.reply.kind).toBe('titles');
    expect(kit.callModel).toHaveBeenCalledTimes(1);
  });

  it('refuses a dose question before the model and does not count it', async () => {
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c4',
        question: 'what dose should I use',
        pageKey: '/dashboard/social',
      },
      kit.deps
    );
    expect(result.reply).toEqual({ kind: 'text', text: CLINICAL_LINE });
    expect(kit.callModel).not.toHaveBeenCalled();
    expect(await kit.store.getAsks('doctor-a', '2026-11-24')).toBe(0);
  });

  it('still answers when the profile and the board cannot be read', () => {
    const prepared = prepareLioraAsk({
      skills: lioraSkills,
      pageKey: '/dashboard/social',
      question: 'hi',
      earlier: [],
      providers: { ...lioraProviders(), profile: () => null, board: () => null, notes: () => null },
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.skill.key).toBe('coach');
    expect(prepared.dataClasses).toEqual(['app']);
    expect(prepared.prompt).toContain('/dashboard/settings/integrations');
  });
});
