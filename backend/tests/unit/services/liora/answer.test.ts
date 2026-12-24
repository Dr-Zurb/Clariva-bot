import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { answerHaloSense } from '../../../../src/services/liora/answer';
import { agreeHaloSense } from '../../../../src/services/liora/ask';
import type { LioraModelCall } from '../../../../src/services/liora/rules';
import { appHelpSkill } from '../../../../src/services/liora/skills/app-help';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';

const NOW = new Date('2026-11-21T12:00:00.000Z');
const ZONE = 'Asia/Kolkata';

function titles(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Title ${index + 1}`);
}

function harness() {
  const store = createMemoryLioraStore();
  const callModel = jest.fn(async (input: string | LioraModelCall) => {
    const prompt = typeof input === 'string' ? input : input.messages.map((message) => message.content).join('\n');
    const asked = prompt.match(/exactly (\d+) titles/);
    const count = asked ? Number(asked[1]) : 2;
    if (prompt.includes('{"titles"')) {
      return {
        text: JSON.stringify({ titles: titles(count) }),
        tokensSent: 4,
        tokensReceived: 4,
      };
    }
    return {
      text: JSON.stringify({ kind: 'text', text: 'Ideas is the first column.' }),
      tokensSent: 4,
      tokensReceived: 4,
    };
  });
  const audits: Record<string, unknown>[] = [];
  const deps = {
    store,
    now: () => NOW,
    zone: async () => ZONE,
    skills: [appHelpSkill],
    providers: {
      app: () => 'guide',
      profile: () => 'Specialty: Dermatology\nWill not claim: claim-marker-xyz',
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

describe('Halo Sense title list on the Social board', () => {
  let kit: ReturnType<typeof harness>;

  beforeEach(async () => {
    kit = harness();
    await agreeHaloSense('doctor-a', kit.deps);
  });

  it('returns the named titles and does not put them in the audit', async () => {
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c1',
        question: 'Give me 10 ideas about fees-marker-xyz',
        pageKey: '/dashboard/social',
        earlier: [{ role: 'doctor', text: 'chat-line-xyz' }],
        avoid: ['Already here'],
      },
      kit.deps
    );
    expect(result.reply.kind).toBe('titles');
    if (result.reply.kind !== 'titles') return;
    expect(result.reply.titles).toHaveLength(10);
    expect(kit.callModel).toHaveBeenCalledTimes(1);
    const prompt = kit.callModel.mock.calls[0]?.[0] ?? '';
    expect(prompt).toContain('fees-marker-xyz');
    expect(prompt).toContain('chat-line-xyz');
    expect(prompt).toContain('Already here');
    const audit = JSON.stringify(kit.audits);
    expect(audit).toContain('idea-titles');
    expect(audit).toContain('profile');
    expect(audit).not.toContain('fees-marker-xyz');
    expect(audit).not.toContain('chat-line-xyz');
    expect(audit).not.toContain('Title 1');
    expect(await kit.store.getAsks('doctor-a', '2026-11-21')).toBe(1);
  });

  it('stops at 20 when the doctor asks for more', async () => {
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c2',
        question: 'Give me 30 ideas',
        pageKey: '/dashboard/social',
      },
      kit.deps
    );
    expect(result.reply.kind).toBe('titles');
    if (result.reply.kind !== 'titles') return;
    expect(result.reply.titles).toHaveLength(20);
    expect(result.reply.text).toContain('Ask again for the rest');
  });

  it('keeps an app question on app help', async () => {
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c3',
        question: 'What are the columns on Social?',
        pageKey: '/dashboard/social',
      },
      kit.deps
    );
    expect(result.reply.kind).toBe('text');
    const audit = JSON.stringify(kit.audits);
    expect(audit).toContain('app-help');
    expect(audit).not.toContain('profile');
  });

  it('does not list titles on an open idea', async () => {
    const result = await answerHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c4',
        question: 'Give me 10 ideas about fees',
        pageKey: '/dashboard/social/idea',
      },
      kit.deps
    );
    expect(result.reply.kind).not.toBe('titles');
  });
});
