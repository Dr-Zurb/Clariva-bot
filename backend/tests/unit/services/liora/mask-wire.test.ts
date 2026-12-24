import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { agreeHaloSense, askHaloSense } from '../../../../src/services/liora/ask';
import { suggestIdeaTitles } from '../../../../src/services/liora/idea-titles';
import { type LioraModelCall } from '../../../../src/services/liora/rules';
import { lioraProviders, lioraSkills } from '../../../../src/services/liora/registry';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import type { PatientNameBook } from '../../../../src/services/liora/patient-names';

const NOW = new Date('2026-11-25T12:00:00.000Z');
const ZONE = 'Asia/Kolkata';
const DUMMY = 'kavita';

function book(): PatientNameBook {
  return { names: ['kavita'], cueNames: ['asha'], available: true };
}

function harness() {
  const store = createMemoryLioraStore();
  const callModel = jest.fn(async (input: string | LioraModelCall) => {
    const prompt = typeof input === 'string' ? input : input.messages.map((message) => message.content).join('\n');
    if (prompt.includes('{"titles"')) {
      return { text: JSON.stringify({ titles: ['A day in clinic', 'What to bring'] }), tokensSent: 3, tokensReceived: 3 };
    }
    if (prompt.includes('draft')) {
      return {
        text: JSON.stringify({ kind: 'draft', text: 'A draft of the note.', draft: 'Who it is for, and what to say.' }),
        tokensSent: 4,
        tokensReceived: 6,
      };
    }
    return {
      text: JSON.stringify({ kind: 'text', text: 'Here is a suggestion.' }),
      tokensSent: 4,
      tokensReceived: 4,
    };
  });
  const audits: Record<string, unknown>[] = [];
  const patientNames = jest.fn(async () => book());
  const deps = {
    store,
    now: () => NOW,
    zone: async () => ZONE,
    skills: lioraSkills,
    providers: {
      ...lioraProviders(),
      profile: () => 'City: Pune',
      board: () => 'Making: 1',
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
    patientNames,
  };
  return { store, callModel, audits, deps, patientNames };
}

function payload(input: string | LioraModelCall | undefined): string {
  if (!input) return '';
  if (typeof input === 'string') return input;
  return input.messages.map((message) => message.content).join('\n');
}

describe('Halo Sense mask on every ask', () => {
  let kit: ReturnType<typeof harness>;

  beforeEach(async () => {
    kit = harness();
    await agreeHaloSense('doctor-a', kit.deps);
    await kit.store.saveProfile('doctor-a', { city: 'Pune', languages: [], claims: [] });
  });

  it('keeps a dummy name off the model on an ask, and shows what was sent', async () => {
    const result = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c1',
        question: 'kavita asked about PCOS',
        pageKey: '/dashboard/settings',
        pageSummary: 'kavita is on this screen',
        earlier: [{ role: 'doctor', text: 'kavita came yesterday' }],
      },
      kit.deps
    );
    const sent = payload(kit.callModel.mock.calls[0]?.[0]);
    expect(sent.toLowerCase()).not.toContain(DUMMY);
    expect(sent).toContain('Patient A');
    expect(sent).toContain('PCOS');
    expect(result.sentAs).toBe('Patient A asked about PCOS');
    expect(JSON.stringify(kit.audits)).not.toContain(DUMMY);
    expect(JSON.stringify(kit.audits)).not.toContain('Patient A');
    expect(kit.audits[0]).toMatchObject({ mask_person: expect.any(Number), mask_list_ready: true });
    expect(Number(kit.audits[0]?.mask_person)).toBeGreaterThan(0);
  });

  it('does not mask a local refusal, and does not read names for it', async () => {
    const result = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c2',
        question: 'What medicine should I give kavita?',
        pageKey: '/dashboard/settings',
      },
      kit.deps
    );
    expect(result.reply.text).toMatch(/patient care/);
    expect(result.sentAs).toBeUndefined();
    expect(kit.callModel).not.toHaveBeenCalled();
    expect(kit.patientNames).not.toHaveBeenCalled();
  });

  it('keeps a dummy name off the title prompt', async () => {
    const result = await suggestIdeaTitles(
      {
        doctorId: 'doctor-a',
        correlationId: 'c3',
        count: 2,
        steer: 'kavita',
        avoid: ['kavita tips'],
        question: 'titles about kavita and sugar',
        earlier: [{ role: 'doctor', text: 'kavita came in' }],
      },
      {
        ...kit.deps,
        profile: async () => 'City: Pune',
        callModel: async (prompt: string) => kit.callModel(prompt),
      }
    );
    const sent = payload(kit.callModel.mock.calls[0]?.[0]);
    expect(sent.toLowerCase()).not.toContain(DUMMY);
    expect(sent).toContain('City: Pune');
    expect(result.sentAs?.toLowerCase()).not.toContain(DUMMY);
    expect(JSON.stringify(kit.audits)).not.toContain(DUMMY);
  });

  it('keeps a dummy name off the idea note', async () => {
    await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c4',
        question: 'Write a note about kavita and the visit',
        pageKey: '/dashboard/social/idea',
        pageSummary: 'Title: Fees',
      },
      kit.deps
    );
    const sent = payload(kit.callModel.mock.calls[0]?.[0]);
    expect(sent.toLowerCase()).not.toContain(DUMMY);
    expect(sent).toContain('Patient A');
  });

  it('still asks when the name list is missing', async () => {
    const result = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c5',
        question: 'Riya Sharma came in with PCOS',
        pageKey: '/dashboard/settings',
      },
      {
        ...kit.deps,
        patientNames: async () => {
          throw new Error('down');
        },
      }
    );
    const sent = payload(kit.callModel.mock.calls[0]?.[0]);
    expect(sent).not.toContain('Riya');
    expect(sent).not.toContain('Sharma');
    expect(sent).toContain('PCOS');
    expect(result.sentAs).toContain('Patient A');
    expect(kit.audits[0]).toMatchObject({ mask_list_ready: false });
  });
});
