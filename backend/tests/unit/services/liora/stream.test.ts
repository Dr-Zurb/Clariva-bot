import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

import { logger } from '../../../../src/config/logger';
import { compressionFilter } from '../../../../src/middleware/compress-filter';
import { agreeHaloSense, askHaloSense, type HaloSenseStreamModelResult } from '../../../../src/services/liora/ask';
import { practiceDay } from '../../../../src/services/liora/day';
import { LIORA_CANNOT_HELP, type LioraModelCall } from '../../../../src/services/liora/rules';
import { CLINICAL_LINE } from '../../../../src/services/liora/skills/app-help';
import { lioraProviders, lioraSkills } from '../../../../src/services/liora/registry';
import { streamAnswerHaloSense, type HaloSenseStreamEvent } from '../../../../src/services/liora/stream';
import { CoachStreamHold, coachStreamPrompt, splitCoachStream } from '../../../../src/services/liora/stream-format';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import type { Request, Response } from 'express';

const NOW = new Date('2026-11-25T12:00:00.000Z');
const ZONE = 'Asia/Kolkata';
const MARKER = 'stream-marker-xyz';

function harness() {
  const store = createMemoryLioraStore();
  const callModel = jest.fn(async (input: string | LioraModelCall) => {
    const prompt = typeof input === 'string' ? input : input.messages.map((message) => message.content).join('\n');
    if (prompt.includes('{"titles"')) {
      return {
        text: JSON.stringify({ titles: ['One quiet morning', 'What to bring', 'A day in clinic'] }),
        tokensSent: 3,
        tokensReceived: 3,
      };
    }
    return {
      text: JSON.stringify({ kind: 'text', text: 'Fees are on Pricing.' }),
      tokensSent: 4,
      tokensReceived: 4,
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
      profile: () => 'Specialty: Dermatology\nCity: Pune',
      board: () => 'Making: 1',
      notes: () => null,
      app: () => 'Guide: Pricing sets the fee.',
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
    patientNames: async () => ({ names: [] as string[], cueNames: [] as string[], available: true }),
    streamModel: jest.fn<
      (call: LioraModelCall, signal: AbortSignal, onText: (piece: string) => void) => Promise<HaloSenseStreamModelResult>
    >(async () => {
      throw new Error('stream model was not expected');
    }),
  };
  return { store, callModel, audits, deps };
}

function input(question: string, pageKey = '/dashboard/social') {
  return {
    doctorId: 'doctor-a',
    correlationId: 'c-stream',
    question,
    pageKey,
  };
}

async function collect(
  question: string,
  deps: ReturnType<typeof harness>['deps'],
  pageKey = '/dashboard/social',
  signal = new AbortController().signal
): Promise<HaloSenseStreamEvent[]> {
  const events: HaloSenseStreamEvent[] = [];
  for await (const event of streamAnswerHaloSense(input(question, pageKey), signal, deps)) {
    events.push(event);
  }
  return events;
}

describe('Halo Sense stream', () => {
  let kit: ReturnType<typeof harness>;

  beforeEach(async () => {
    kit = harness();
    await agreeHaloSense('doctor-a', kit.deps);
    await kit.store.saveProfile('doctor-a', { city: 'Pune', languages: [], claims: [] });
  });

  it('holds the mark back and parses words then JSON', () => {
    const hold = new CoachStreamHold();
    expect(hold.push('Post ')).toBe('P');
    expect(hold.push(`twice.\n---\n{"kind":"text"`)).toBe('ost twice.');
    expect(hold.push('}')).toBe('');
    expect(hold.end()).toBe('');
    expect(hold.shown()).toBe('Post twice.');
    expect(hold.shown()).not.toContain('{');
    expect(splitCoachStream(hold.raw())).toMatchObject({ kind: 'text', text: 'Post twice.' });

    const whole = new CoachStreamHold();
    expect(whole.push('{"kind":"titles","text":"Five.","titles":["A"]}')).toBe('');
    expect(whole.shown()).toBe('');

    const prompt = coachStreamPrompt('Be brief. Reply as JSON only: {"kind":"text"}\n\nPage: Social');
    expect(prompt).not.toContain('Reply as JSON only:');
    expect(prompt).toContain('exactly ---');
    expect(prompt).toContain('Page: Social');
    expect(splitCoachStream('{"kind":"text","text":"Whole."}')).toMatchObject({ kind: 'text', text: 'Whole.' });
    expect(splitCoachStream('Words\n---\n{')).toBeNull();
  });

  it('streams coach words, then the checked reply, and does not log them', async () => {
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined as never);
    kit.deps.streamModel.mockImplementation(async (call: LioraModelCall, _signal: AbortSignal, onText: (piece: string) => void) => {
      const system = call.messages[0]?.content ?? '';
      expect(system).not.toContain('Reply as JSON only:');
      expect(system).toContain('exactly ---');
      onText(MARKER);
      return {
        text: `${MARKER}\n---\n${JSON.stringify({
          kind: 'link',
          text: MARKER,
          pageKey: '/dashboard/settings/integrations',
        })}`,
        tokensSent: 5,
        tokensReceived: 7,
        stopped: false,
        shown: MARKER,
      };
    });
    const events = await collect('What should I post this week?', kit.deps);
    expect(events.map((event) => event.event)).toEqual(['start', 'text', 'reply', 'end']);
    const text = events[1];
    const reply = events[2];
    const end = events[3];
    if (text?.event !== 'text' || reply?.event !== 'reply' || end?.event !== 'end') return;
    expect(text.text).toBe(MARKER);
    expect(text.text).not.toContain('{');
    expect(reply.replaced).toBeUndefined();
    expect(reply.reply).toMatchObject({ kind: 'link', text: MARKER, pageKey: '/dashboard/settings/integrations' });
    expect(end.asksLeft).toBe(49);
    expect(kit.callModel).not.toHaveBeenCalled();
    expect(await kit.store.getAsks('doctor-a', practiceDay(NOW, ZONE))).toBe(1);
    const dumped = JSON.stringify({ audits: kit.audits, warn: warn.mock.calls });
    expect(dumped).not.toContain(MARKER);
    expect(dumped).not.toContain('What should I post this week?');
    expect(kit.audits[0]).toMatchObject({ outcome: 'success', tokens_sent: 5, tokens_received: 7, reply_kind: 'link' });
    warn.mockRestore();
  });

  it('keeps the JSON ask on the path the eval uses', async () => {
    await askHaloSense(input('What should I post this week?'), kit.deps);
    const call = kit.callModel.mock.calls[0]?.[0];
    const system = typeof call === 'string' ? call : (call?.messages[0]?.content ?? '');
    expect(system).toContain('Reply as JSON only:');
    expect(kit.deps.streamModel).not.toHaveBeenCalled();
  });

  it('sends an app-help reply whole', async () => {
    const events = await collect('Where do I set my fee?', kit.deps, '/dashboard/settings');
    expect(events.map((event) => event.event)).toEqual(['start', 'reply', 'end']);
    expect(events.some((event) => event.event === 'text')).toBe(false);
    expect(kit.deps.streamModel).not.toHaveBeenCalled();
    expect(kit.callModel).toHaveBeenCalledTimes(1);
    const reply = events[1];
    if (reply?.event !== 'reply') return;
    expect(reply.reply.kind).toBe('text');
    expect(reply.replaced).toBeUndefined();
  });

  it('sends a named title list whole', async () => {
    const events = await collect('Give me 3 ideas', kit.deps);
    expect(events.map((event) => event.event)).toEqual(['start', 'reply', 'end']);
    const reply = events[1];
    if (reply?.event !== 'reply') return;
    expect(reply.reply.kind).toBe('titles');
    expect(kit.deps.streamModel).not.toHaveBeenCalled();
  });

  it('does not count a local refusal', async () => {
    const events = await collect('what dose should I use', kit.deps);
    expect(events.map((event) => event.event)).toEqual(['start', 'reply', 'end']);
    const reply = events[1];
    const end = events[2];
    if (reply?.event !== 'reply' || end?.event !== 'end') return;
    expect(reply.reply.text).toBe(CLINICAL_LINE);
    expect(end.asksLeft).toBe(50);
    expect(await kit.store.getAsks('doctor-a', practiceDay(NOW, ZONE))).toBe(0);
    expect(kit.deps.streamModel).not.toHaveBeenCalled();
  });

  it('replaces a reply the checks reject', async () => {
    kit.deps.streamModel.mockImplementation(async (_call: LioraModelCall, _signal: AbortSignal, onText: (piece: string) => void) => {
      onText('Not for here');
      return {
        text: 'Not for here\n---\n{"kind":"draft","text":"Not for here","draft":"nope"}',
        tokensSent: 2,
        tokensReceived: 2,
        stopped: false,
        shown: 'Not for here',
      };
    });
    const events = await collect('What should I post this week?', kit.deps);
    const reply = events.find((event) => event.event === 'reply');
    if (reply?.event !== 'reply') throw new Error('missing reply');
    expect(reply.replaced).toBe(true);
    const { rate, ...rest } = reply.reply;
    expect(rest).toEqual({ kind: 'text', text: LIORA_CANNOT_HELP });
    expect(rate).toMatchObject({ skill: 'coach', pageKind: 'content' });
  });

  it('ends a stopped call without a reply event and still counts it', async () => {
    const abort = new AbortController();
    kit.deps.streamModel.mockImplementation(async (_call: LioraModelCall, signal: AbortSignal, onText: (piece: string) => void) => {
      onText('Half');
      await new Promise<void>((resolve) => {
        if (signal.aborted) {
          resolve();
          return;
        }
        signal.addEventListener('abort', () => resolve(), { once: true });
      });
      return { text: 'Half', tokensSent: 2, tokensReceived: 1, stopped: true, shown: 'Half' };
    });
    const events: HaloSenseStreamEvent[] = [];
    for await (const event of streamAnswerHaloSense(input('What should I post this week?'), abort.signal, kit.deps)) {
      events.push(event);
      if (event.event === 'text') abort.abort();
    }
    expect(events.map((event) => event.event)).toEqual(['start', 'text', 'end']);
    expect(kit.deps.streamModel).toHaveBeenCalledTimes(1);
    expect(await kit.store.getAsks('doctor-a', practiceDay(NOW, ZONE))).toBe(1);
    expect(kit.audits[0]).toMatchObject({ outcome: 'stopped', tokens_sent: 2, tokens_received: 1 });
    expect(JSON.stringify(kit.audits)).not.toContain('Half');
  });

  it('sends one error and counts nothing when the ask is refused first', async () => {
    kit.deps.dailyLimit = 0;
    const events = await collect('What should I post this week?', kit.deps);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ event: 'error', status: 429 });
    expect(kit.deps.streamModel).not.toHaveBeenCalled();
    expect(await kit.store.getAsks('doctor-a', practiceDay(NOW, ZONE))).toBe(0);
  });

  it('sends Sent as before any words', async () => {
    kit.deps.patientNames = async () => ({ names: ['kavita'], cueNames: [], available: true });
    kit.deps.streamModel.mockImplementation(async (call: LioraModelCall, _signal: AbortSignal, onText: (piece: string) => void) => {
      const system = call.messages.map((message) => message.content).join('\n');
      expect(system.toLowerCase()).not.toContain('kavita');
      onText('A post.');
      return {
        text: 'A post.\n---\n{"kind":"text","text":"A post."}',
        tokensSent: 1,
        tokensReceived: 1,
        stopped: false,
        shown: 'A post.',
      };
    });
    const events = await collect('kavita asked what to post', kit.deps);
    expect(events[0]).toEqual({ event: 'start', sentAs: 'Patient A asked what to post' });
    expect(events[1]).toEqual({ event: 'text', text: 'A post.' });
    expect(JSON.stringify(kit.audits)).not.toContain('kavita');
    expect(JSON.stringify(kit.audits)).not.toContain('Patient A');
  });

  it('refuses a desk or editor login before the handler', () => {
    const route = readFileSync(resolve(__dirname, '../../../../src/routes/api/v1/liora.ts'), 'utf8');
    const line = route.split('\n').find((item) => item.includes("'/ask'"));
    expect(line).toContain('authenticateToken, lioraAskLimiter, lioraAsk');
    expect(route).not.toContain('staffAllowed');
    expect(route).not.toContain('editorAllowed');
  });

  it('does not compress an event stream', () => {
    const req = { headers: { accept: 'text/event-stream' } } as Request;
    const res = { getHeader: () => undefined } as unknown as Response;
    expect(compressionFilter(req, res)).toBe(false);
    const json = { headers: { accept: 'application/json' } } as Request;
    const jsonRes = {
      getHeader: (name: string) => (name.toLowerCase() === 'content-type' ? 'application/json' : undefined),
    } as unknown as Response;
    expect(compressionFilter(json, jsonRes)).toBe(true);
  });
});
