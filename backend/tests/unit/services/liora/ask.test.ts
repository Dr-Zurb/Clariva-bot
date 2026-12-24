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
import {
  getOpenAIClinicalAiConfig,
  getOpenAILioraConfig,
  getOpenAILioraHelpConfig,
} from '../../../../src/config/openai';
import { LIORA_CANNOT_HELP, LIORA_NOT_ON_PAGE, type LioraModelCall, type LioraSkill } from '../../../../src/services/liora/rules';
import { CHART_RECORD_PAGE } from '../../../../src/services/liora/pages';
import { appHelpSkill } from '../../../../src/services/liora/skills/app-help';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { ForbiddenError, ServiceUnavailableError, TooManyRequestsError } from '../../../../src/utils/errors';
import * as auditLogger from '../../../../src/utils/audit-logger';
import { FACTS_ONLY } from '../../../../src/services/chart-ai/clinical-reply-check';
import { chartAgentSkill } from '../../../../src/services/liora/skills/chart-agent';
import { streamAnswerHaloSense } from '../../../../src/services/liora/stream';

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
    isPaying: async () => true,
    earlierLimit: 6,
    patientNames: async () => ({ names: [], cueNames: [], available: true }),
    modelName: 'gpt-4o-mini',
  };
  return { store, callModel, audits, deps };
}

describe('AxoAid ask', () => {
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
          pageKey: '/dashboard/inbox',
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
      expect((error as Error).message).toContain('They start again at midnight.');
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
      model: getOpenAILioraHelpConfig().model,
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
    expect(plainRate).toMatchObject({ skill: 'app-help', model: getOpenAILioraHelpConfig().model, pageKind: 'app' });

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

const visitSkill: LioraSkill = {
  key: 'chart-agent',
  name: 'Visit',
  pageKinds: ['one-patient'],
  pageKeys: [CHART_RECORD_PAGE],
  chart: true,
  dataClasses: ['one-patient'],
  replyKinds: ['text'],
  instructions: 'Write the visit.',
  buildPrompt: () => 'Write the visit.',
  checkReply: (raw) => {
    if (!raw || typeof raw !== 'object' || !('text' in raw)) return null;
    const text = (raw as { text?: unknown }).text;
    return typeof text === 'string' && text.trim() ? { kind: 'text', text } : null;
  },
};

describe('visit allowance', () => {
  const visit = {
    doctorId: 'doctor-a',
    correlationId: 'c-visit',
    question: 'sore throat 2 days',
    pageKey: CHART_RECORD_PAGE,
    appointmentId: '11111111-1111-4111-8111-111111111111',
    patientId: '22222222-2222-4222-8222-222222222222',
    draft: '{}',
  };

  function kit() {
    const store = createMemoryLioraStore();
    const callModel = jest.fn(async () => ({
      text: JSON.stringify({ kind: 'text', text: 'Noted.' }),
      tokensSent: 3,
      tokensReceived: 2,
    }));
    const deps = {
      store,
      now: () => NOW,
      zone: async () => ZONE,
      skills: [visitSkill, appHelpSkill],
      callModel,
      audit: async () => undefined,
      enabled: true,
      dailyLimit: 2,
      freeTotal: 300,
      isPaying: async () => true,
      earlierLimit: 6,
      patientNames: async () => ({ names: [], cueNames: [], available: true }),
      modelName: 'gpt-4o-mini',
      chartAllowed: async () => ({ ok: true as const }),
      chartFacts: async () => 'Template: none',
    };
    return { store, callModel, deps };
  }

  const TODAY = { doctorId: 'doctor-a', correlationId: 'c-today', question: 'where is billing', pageKey: '/dashboard/settings' };

  it('counts a visit and an app question in one daily count', async () => {
    const { store, deps } = kit();
    await agreeHaloSense('doctor-a', deps);
    expect((await askHaloSense(visit, deps)).asksLeft).toBe(1);
    expect((await haloSenseStatus('doctor-a', deps)).asksLeft).toBe(1);
    const second = await askHaloSense(TODAY, deps);
    expect(second.asksLeft).toBe(0);
    expect(second.resetsAt).toBe('2026-11-18T18:30:00.000Z');
    // Kept apart in the records, so visit use can be measured.
    expect(await store.getVisitAsks('doctor-a', '2026-11-18')).toBe(1);
    expect(await store.getAsks('doctor-a', '2026-11-18')).toBe(1);
  });

  it.each([
    ['two on visits', 2, 0],
    ['two on other pages', 0, 2],
    ['one of each', 1, 1],
  ])('refuses everywhere when the day is used up: %s', async (_name, visits, others) => {
    const { store, callModel, deps } = kit();
    await agreeHaloSense('doctor-a', deps);
    for (let i = 0; i < visits; i += 1) await store.countVisitAsk('doctor-a', '2026-11-18', 1, 1);
    for (let i = 0; i < others; i += 1) await store.countAsk('doctor-a', '2026-11-18', 1, 1);
    for (const ask of [visit, TODAY]) {
      const refused = askHaloSense(ask, deps);
      await expect(refused).rejects.toBeInstanceOf(TooManyRequestsError);
      await expect(refused).rejects.toThrow("You have used today's 2 AxoAid questions. They start again at midnight.");
    }
    expect(callModel).not.toHaveBeenCalled();
    expect(await store.getVisitAsks('doctor-a', '2026-11-18')).toBe(visits);
    expect(await store.getAsks('doctor-a', '2026-11-18')).toBe(others);
  });

  it('starts again the next day', async () => {
    const { store, deps } = kit();
    await store.countVisitAsk('doctor-a', '2026-11-18', 1, 1);
    await store.countAsk('doctor-a', '2026-11-18', 1, 1);
    const tomorrow = { ...deps, now: () => new Date('2026-11-18T18:31:00.000Z') };
    expect((await askHaloSense(visit, tomorrow)).asksLeft).toBe(1);
  });

  const FREE_USED_UP =
    'You have used your 3 free AxoAid questions. The rest of the app works as before. To keep using AxoAid, write to founder@axolem.com.';

  it('gives a free doctor a total that does not refill at midnight', async () => {
    const { store, callModel, deps } = kit();
    const free = { ...deps, dailyLimit: 2, freeTotal: 3, isPaying: async () => false };
    await agreeHaloSense('doctor-a', free);
    // Someone else's questions never count against this doctor.
    await store.countAsk('doctor-b', '2026-11-18', 1, 1);
    expect(await haloSenseStatus('doctor-a', free)).toMatchObject({ asksLeft: 2, asksLimit: 2, freeLeft: 3, freeLimit: 3 });
    expect(await askHaloSense(visit, free)).toMatchObject({ asksLeft: 1, freeLeft: 2 });
    expect(await askHaloSense(TODAY, free)).toMatchObject({ asksLeft: 0, freeLeft: 1 });
    // The day ends first, so the line is about today.
    await expect(askHaloSense(visit, free)).rejects.toThrow("You have used today's 2 AxoAid questions.");

    const tomorrow = { ...free, now: () => new Date('2026-11-18T18:31:00.000Z') };
    expect(await askHaloSense(TODAY, tomorrow)).toMatchObject({ asksLeft: 0, freeLeft: 0 });
    const nextMonth = { ...free, now: () => new Date('2026-12-20T06:00:00.000Z') };
    callModel.mockClear();
    for (const ask of [visit, TODAY]) await expect(askHaloSense(ask, nextMonth)).rejects.toThrow(FREE_USED_UP);
    expect(callModel).not.toHaveBeenCalled();
    expect(await store.getAsksEver('doctor-a')).toBe(3);
  });

  it('gives the day back once the doctor is marked as paying', async () => {
    const { store, deps } = kit();
    for (let i = 0; i < 3; i += 1) await store.countVisitAsk('doctor-a', '2026-11-10', 1, 1);
    const free = { ...deps, freeTotal: 3, isPaying: async () => false };
    await expect(askHaloSense(visit, free)).rejects.toThrow(FREE_USED_UP);
    const paid = await askHaloSense(visit, { ...free, isPaying: async () => true });
    expect(paid.asksLeft).toBe(1);
    expect(paid.freeLeft).toBeUndefined();
    expect((await haloSenseStatus('doctor-a', deps)).freeLeft).toBeNull();
  });

  it('tells a visit how many free questions are left, and why it stopped', async () => {
    const { deps } = kit();
    const free = { ...deps, freeTotal: 1, isPaying: async () => false, visitStreamModel: undefined };
    const read = async (): Promise<unknown[]> => {
      const events: unknown[] = [];
      for await (const event of streamAnswerHaloSense(TODAY, new AbortController().signal, free)) events.push(event);
      return events;
    };
    await agreeHaloSense('doctor-a', free);
    expect((await read()).pop()).toMatchObject({ event: 'end', asksLeft: 0, freeLeft: 0 });
    expect(await read()).toEqual([
      { event: 'error', status: 429, message: FREE_USED_UP.replace('3 free', '1 free') },
    ]);
  });

  it('uses the visit AI on a visit and the help AI for the app', async () => {
    const { callModel, deps } = kit();
    await agreeHaloSense('doctor-a', deps);
    await askHaloSense(visit, deps);
    await askHaloSense(TODAY, deps);
    const models = (callModel.mock.calls as unknown as [{ model?: string }][]).map(([call]) => call.model);
    expect(models).toEqual([getOpenAIClinicalAiConfig().model, getOpenAILioraHelpConfig().model]);
    // Settled by the live tests of 23 and 24 Dec 2026. A new visit model, effort, or token cap reruns them (cai-69).
    expect(getOpenAIClinicalAiConfig()).toMatchObject({ model: 'gpt-6.1-terra', maxTokens: 1200 });
    expect(getOpenAILioraHelpConfig()).toEqual({ ...getOpenAILioraConfig(), model: 'gpt-6-luna' });
  });

  it('audits the reason class only, and clinical wins when the turn types disagree', async () => {
    const spy = jest.spyOn(auditLogger, 'logAuditEvent').mockResolvedValue(undefined);
    const store = createMemoryLioraStore();
    const result = await askHaloSense(
      { ...visit, question: 'knee pain 2 days' },
      {
        store,
        now: () => NOW,
        zone: async () => ZONE,
        skills: [chartAgentSkill],
        callModel: async () => ({
          text: JSON.stringify({ kind: 'text', text: 'Rest and fluids.', turnType: 'clinical question' }),
          tokensSent: 2,
          tokensReceived: 2,
        }),
        audit: async () => undefined,
        enabled: true,
        dailyLimit: 50,
        isPaying: async () => true,
        earlierLimit: 6,
        patientNames: async () => ({ names: [], cueNames: [], available: true }),
        modelName: 'gpt-4o-mini',
        chartAllowed: async () => ({ ok: true as const }),
        chartFacts: async () => 'Writable: yes',
      }
    );
    expect(result.reply.text).toBe(FACTS_ONLY);
    const chartAudits = spy.mock.calls
      .map((call) => call[0])
      .filter((event) => event?.action === 'clinical_ai_question');
    expect(chartAudits).toHaveLength(1);
    expect(chartAudits[0]?.metadata).toEqual({
      question_type: 'clinical',
      day: '2026-11-18',
      reason_class: 'strict',
    });
    expect(JSON.stringify(chartAudits[0]?.metadata)).not.toContain('Rest and fluids');
    spy.mockRestore();
  });

  it('streams checked sentences, then replaces the words when the final check trips', async () => {
    const store = createMemoryLioraStore();
    const events: { event: string; text?: string; replaced?: boolean }[] = [];
    const ac = new AbortController();
    for await (const event of streamAnswerHaloSense(
      { ...visit, question: 'What should I give?' },
      ac.signal,
      {
        store,
        now: () => NOW,
        zone: async () => ZONE,
        skills: [chartAgentSkill],
        callModel: async () => ({ text: '', tokensSent: 0, tokensReceived: 0 }),
        visitStreamModel: async (_call, _signal, _context, onText) => {
          onText('Good, thanks. ');
          return {
            text: JSON.stringify({
              text: 'This could be viral.',
              turnType: 'clinical question',
              operations: '[]',
              undo: false,
            }),
            tokensSent: 4,
            tokensReceived: 3,
            stopped: false,
            shown: 'Good, thanks. ',
          };
        },
        audit: async () => undefined,
        enabled: true,
        dailyLimit: 50,
        isPaying: async () => true,
        earlierLimit: 6,
        patientNames: async () => ({ names: [], cueNames: [], available: true }),
        modelName: 'gpt-4o-mini',
        chartAllowed: async () => ({ ok: true as const }),
        chartFacts: async () => 'Writable: yes',
      }
    )) {
      if (event.event === 'text') events.push({ event: event.event, text: event.text });
      else if (event.event === 'reply') events.push({ event: event.event, replaced: event.replaced, text: event.reply.text });
      else events.push({ event: event.event });
    }
    expect(events.map((event) => event.event)).toEqual(['start', 'text', 'reply', 'end']);
    expect(events[1]?.text).toBe('Good, thanks. ');
    expect(events[1]?.text).not.toContain('viral');
    expect(events[2]?.replaced).toBe(true);
    expect(events[2]?.text).toBe(FACTS_ONLY);
    expect(await store.getVisitAsks('doctor-a', '2026-11-18')).toBe(1);
  });

  it('counts a stopped visit ask and sends no changes', async () => {
    const store = createMemoryLioraStore();
    const events: string[] = [];
    const ac = new AbortController();
    for await (const event of streamAnswerHaloSense(visit, ac.signal, {
      store,
      now: () => NOW,
      zone: async () => ZONE,
      skills: [chartAgentSkill],
      callModel: async () => ({ text: '', tokensSent: 0, tokensReceived: 0 }),
      visitStreamModel: async (_call, _signal, _context, onText) => {
        onText('Fever for 3 days. ');
        return {
          text: '{"text":"Fever for 3 days.","operations":"[{\\"op\\":\\"add\\"}]"',
          tokensSent: 2,
          tokensReceived: 1,
          stopped: true,
          shown: 'Fever for 3 days. ',
        };
      },
      audit: async () => undefined,
      enabled: true,
      dailyLimit: 50,
      isPaying: async () => true,
      earlierLimit: 6,
      patientNames: async () => ({ names: [], cueNames: [], available: true }),
      modelName: 'gpt-4o-mini',
      chartAllowed: async () => ({ ok: true as const }),
      chartFacts: async () => 'Writable: yes',
    })) {
      events.push(event.event);
      if (event.event === 'reply') throw new Error('a stopped ask has no reply');
    }
    expect(events).toEqual(['start', 'text', 'end']);
    expect(await store.getVisitAsks('doctor-a', '2026-11-18')).toBe(1);
    expect(await store.getAsks('doctor-a', '2026-11-18')).toBe(0);
  });
});
