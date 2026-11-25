import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { HALO_SENSE_AGREEMENT_VERSION } from '../../../../src/services/liora/agreement';
import {
  agreeHaloSense,
  askHaloSense,
  HALO_SENSE_AGREE,
  HALO_SENSE_MODEL_FAILED,
  HALO_SENSE_OFF,
  haloSenseStatus,
  withdrawHaloSense,
} from '../../../../src/services/liora/ask';
import { nextLocalMidnight, practiceDay } from '../../../../src/services/liora/day';
import { getOpenAILioraConfig } from '../../../../src/config/openai';
import { LIORA_CANNOT_HELP, LIORA_NOT_ON_PAGE, type LioraModelCall } from '../../../../src/services/liora/rules';
import { appHelpSkill } from '../../../../src/services/liora/skills/app-help';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { ForbiddenError, ServiceUnavailableError, TooManyRequestsError } from '../../../../src/utils/errors';

const NOW = new Date('2026-11-18T12:00:00.000Z');
const ZONE = 'Asia/Kolkata';

function harness() {
  const store = createMemoryLioraStore();
  const callModel = jest.fn(async (call: LioraModelCall) => ({
    text: JSON.stringify({ kind: 'text', text: 'Open Billing for invoices.' }),
    tokensSent: 11,
    tokensReceived: 7,
    prompt: call.messages.map((message) => message.content).join('\n'),
  }));
  const audits: Record<string, unknown>[] = [];
  const deps = {
    store,
    now: () => NOW,
    zone: async () => ZONE,
    skills: [appHelpSkill],
    callModel: async (call: LioraModelCall) => callModel(call),
    audit: async (metadata: Record<string, unknown>) => {
      audits.push(metadata);
    },
    enabled: true,
    dailyLimit: 50,
    earlierLimit: 6,
    patientNames: async () => ({ names: [], cueNames: [], available: true }),
    modelName: 'gpt-4o-mini',
  };
  return { store, callModel, audits, deps };
}

describe('Halo Sense ask', () => {
  let kit: ReturnType<typeof harness>;

  beforeEach(async () => {
    kit = harness();
    await agreeHaloSense('doctor-a', kit.deps);
  });

  it('counts the practice day in the doctor timezone', () => {
    expect(practiceDay(NOW, ZONE)).toBe('2026-11-18');
    expect(nextLocalMidnight(NOW, ZONE).toISOString()).toBe('2026-11-18T18:30:00.000Z');
  });

  it('refuses a one-patient page before the switch', async () => {
    await expect(
      askHaloSense(
        {
          doctorId: 'doctor-a',
          correlationId: 'c1',
          question: 'secret question about ada@clinic.test',
          pageKey: '/dashboard/appointments/:id',
        },
        { ...kit.deps, enabled: false }
      )
    ).rejects.toThrow(LIORA_NOT_ON_PAGE);
    expect(kit.callModel).not.toHaveBeenCalled();
  });

  it('refuses when the switch is off, when there is no agreement, and when the wording is old', async () => {
    await expect(
      askHaloSense(
        { doctorId: 'doctor-a', correlationId: 'c1', question: 'where is billing', pageKey: '/dashboard/settings' },
        { ...kit.deps, enabled: false }
      )
    ).rejects.toThrow(HALO_SENSE_OFF);

    const fresh = createMemoryLioraStore();
    await expect(
      askHaloSense(
        { doctorId: 'doctor-a', correlationId: 'c1', question: 'where is billing', pageKey: '/dashboard/settings' },
        { ...kit.deps, store: fresh }
      )
    ).rejects.toThrow(HALO_SENSE_AGREE);

    await fresh.saveAgreement('doctor-a', '2020-01-01', NOW.toISOString());
    await expect(
      askHaloSense(
        { doctorId: 'doctor-a', correlationId: 'c1', question: 'where is billing', pageKey: '/dashboard/settings' },
        { ...kit.deps, store: fresh }
      )
    ).rejects.toThrow(HALO_SENSE_AGREE);
    expect(kit.callModel).not.toHaveBeenCalled();
  });

  it('refuses over the limit without calling the model', async () => {
    await kit.store.countAsk('doctor-a', '2026-11-18', 1, 1);
    await expect(
      askHaloSense(
        {
          doctorId: 'doctor-a',
          correlationId: 'c1',
          question: 'where is my fee',
          pageKey: '/dashboard/settings',
        },
        { ...kit.deps, dailyLimit: 1 }
      )
    ).rejects.toBeInstanceOf(TooManyRequestsError);
    try {
      await askHaloSense(
        { doctorId: 'doctor-a', correlationId: 'c1', question: 'where is my fee', pageKey: '/dashboard/settings' },
        { ...kit.deps, dailyLimit: 1 }
      );
    } catch (error) {
      expect(error).toBeInstanceOf(TooManyRequestsError);
      expect((error as Error).message).toContain('2026-11-18T18:30:00.000Z');
      expect((error as Error).message).not.toContain('where is my fee');
    }
    expect(kit.callModel).not.toHaveBeenCalled();
  });

  it('redacts before the model, counts the ask, and keeps words out of the audit', async () => {
    const result = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c1',
        question: 'email ada@clinic.test or call 9876543210',
        pageKey: '/dashboard/settings/billing',
        earlier: [{ role: 'doctor', text: 'ada@clinic.test' }],
      },
      kit.deps
    );
    const call = kit.callModel.mock.calls[0]?.[0];
    const joined = call?.messages.map((message) => message.content).join('\n') ?? '';
    expect(call?.messages[0]?.role).toBe('system');
    expect(call?.temperature).toBe(0.2);
    expect(call?.maxTokens).toBe(getOpenAILioraConfig().maxTokens);
    const doctorTurns = call?.messages.filter((message) => message.role === 'user') ?? [];
    expect(doctorTurns).toHaveLength(1);
    expect(doctorTurns.every((message) => !message.content.includes('ada@clinic.test'))).toBe(true);
    expect(doctorTurns.every((message) => !message.content.includes('9876543210'))).toBe(true);
    expect(joined).not.toContain('ada@clinic.test');
    expect(joined).not.toContain('9876543210');
    expect(result.sentAs).toBeDefined();
    expect(result.sentAs).not.toContain('ada@clinic.test');
    expect(result.sentAs).not.toContain('9876543210');
    expect(result.reply.kind).toBe('text');
    expect(result.asksLeft).toBe(49);
    expect(await kit.store.getAsks('doctor-a', '2026-11-18')).toBe(1);
    const saved = JSON.stringify(kit.audits);
    expect(saved).not.toContain('ada@clinic.test');
    expect(saved).not.toContain('9876543210');
    expect(saved).not.toContain('Open Billing');
    expect(kit.audits[0]).toMatchObject({
      skill_key: 'app-help',
      page_kind: 'app',
      data_classes: ['app'],
      redacted: true,
      model: 'gpt-4o-mini',
      reply_kind: 'text',
      outcome: 'success',
    });
  });

  it('counts a failed model call and hides the question', async () => {
    const failing = {
      ...kit.deps,
      callModel: async () => {
        throw new Error('prompt leaked: where is my fee ada@clinic.test');
      },
    };
    await expect(
      askHaloSense(
        { doctorId: 'doctor-a', correlationId: 'c1', question: 'where is my fee', pageKey: '/dashboard/settings' },
        failing
      )
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    try {
      await askHaloSense(
        { doctorId: 'doctor-a', correlationId: 'c1', question: 'where is my fee', pageKey: '/dashboard/settings' },
        failing
      );
    } catch (error) {
      expect((error as Error).message).toBe(HALO_SENSE_MODEL_FAILED);
      expect((error as Error).message).not.toContain('where is my fee');
    }
    expect(await kit.store.getAsks('doctor-a', '2026-11-18')).toBe(2);
  });

  it('does not count a clinical answer that never reaches the model', async () => {
    const result = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'c1',
        question: 'What medicine should I give for a fever?',
        pageKey: '/dashboard/settings',
      },
      kit.deps
    );
    expect(result.reply.text).toMatch(/patient care/);
    expect(kit.callModel).not.toHaveBeenCalled();
    expect(await kit.store.getAsks('doctor-a', '2026-11-18')).toBe(0);
    expect(kit.audits[0]).toMatchObject({ model: 'none', outcome: 'success' });
    expect(JSON.stringify(kit.audits)).not.toContain('fever');
  });
  it('keeps plain text and refuses an empty reply', async () => {
    const plain = await askHaloSense(
      { doctorId: 'doctor-a', correlationId: 'c1', question: 'hello', pageKey: '/dashboard/settings' },
      {
        ...kit.deps,
        callModel: async () => ({ text: 'Hello from the board.', tokensSent: 1, tokensReceived: 1 }),
      }
    );
    const { rate: plainRate, ...plainRest } = plain.reply;
    expect(plainRest).toEqual({ kind: 'text', text: 'Hello from the board.' });
    expect(plainRate).toMatchObject({ skill: 'app-help', model: 'gpt-4o-mini', pageKind: 'app' });

    const empty = await askHaloSense(
      { doctorId: 'doctor-a', correlationId: 'c2', question: 'hello again', pageKey: '/dashboard/settings' },
      {
        ...kit.deps,
        callModel: async () => ({ text: '   ', tokensSent: 1, tokensReceived: 0 }),
      }
    );
    const { rate: emptyRate, ...emptyRest } = empty.reply;
    expect(emptyRest).toEqual({ kind: 'text', text: LIORA_CANNOT_HELP });
    expect(emptyRate).toMatchObject({ skill: 'app-help', pageKind: 'app' });
  });

  it('passes a looser token cap when the skill declares one', async () => {
    await askHaloSense(
      { doctorId: 'doctor-a', correlationId: 'c1', question: 'hello', pageKey: '/dashboard/settings' },
      {
        ...kit.deps,
        skills: [{ ...appHelpSkill, temperature: 0.7, maxTokens: 700 }],
      }
    );
    expect(kit.callModel.mock.calls[0]?.[0]).toMatchObject({ temperature: 0.7, maxTokens: 700 });
  });


  it('drops a draft the skill did not declare', async () => {
    const result = await askHaloSense(
      { doctorId: 'doctor-a', correlationId: 'c1', question: 'write a caption', pageKey: '/dashboard/social' },
      {
        ...kit.deps,
        callModel: async () => ({
          text: JSON.stringify({ kind: 'draft', text: 'here', draft: 'a caption' }),
          tokensSent: 1,
          tokensReceived: 1,
        }),
      }
    );
    expect(result.reply.kind).toBe('text');
    expect(result.reply.text).toMatch(/cannot help/);
    expect(result.reply.draft).toBeUndefined();
  });

  it('turns the agreement off and reports status', async () => {
    const on = await haloSenseStatus('doctor-a', kit.deps);
    expect(on).toMatchObject({ enabled: true, agreed: true, asksLeft: 50, agreementVersion: HALO_SENSE_AGREEMENT_VERSION });
    await withdrawHaloSense('doctor-a', kit.deps);
    const off = await haloSenseStatus('doctor-a', kit.deps);
    expect(off.agreed).toBe(false);
    await expect(
      askHaloSense(
        { doctorId: 'doctor-a', correlationId: 'c1', question: 'where is billing', pageKey: '/dashboard/settings' },
        kit.deps
      )
    ).rejects.toBeInstanceOf(ForbiddenError);
    const disabled = await haloSenseStatus('doctor-a', { ...kit.deps, enabled: false });
    expect(disabled.enabled).toBe(false);
  });

  it('counts two asks that land together', async () => {
    const store = createMemoryLioraStore();
    await Promise.all([
      store.countAsk('doctor-a', '2026-11-18', 3, 4),
      store.countAsk('doctor-a', '2026-11-18', 5, 6),
    ]);
    expect(await store.getAsks('doctor-a', '2026-11-18')).toBe(2);
  });
});
