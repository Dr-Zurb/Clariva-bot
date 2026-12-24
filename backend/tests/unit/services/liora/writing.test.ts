import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { agreeHaloSense, askHaloSense } from '../../../../src/services/liora/ask';
import { type LioraModelCall } from '../../../../src/services/liora/rules';
import { CLINICAL_LINE } from '../../../../src/services/liora/skills/app-help';
import { lioraProviders, lioraSkills } from '../../../../src/services/liora/registry';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { CAPTION_LIMIT, DRAFT_TOO_LONG } from '../../../../src/services/liora/skills/writing';
import { EVAL_CASES, scoreEvalCase } from './coach-cases';

const NOW = new Date('2026-11-25T12:00:00.000Z');
const ZONE = 'Asia/Kolkata';
const PROFILE = 'Languages: English, Hindi\nWill not claim:\n- overnight results';
const CAPTION = 'caption-token-qq for a general post';

function harness() {
  const store = createMemoryLioraStore();
  const callModel = jest.fn(async (_call: LioraModelCall): Promise<{
    text: string;
    tokensSent: number;
    tokensReceived: number;
  }> => {
    throw new Error('model should not run');
  });
  const audits: Record<string, unknown>[] = [];
  const deps = {
    store,
    now: () => NOW,
    zone: async () => ZONE,
    skills: lioraSkills,
    providers: {
      ...lioraProviders(),
      profile: () => PROFILE,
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
    patientNames: async () => ({ names: [], cueNames: [], available: true }),
  };
  return { store, callModel, audits, deps };
}

function replyOf(body: Record<string, unknown>): { text: string; tokensSent: number; tokensReceived: number } {
  return { text: JSON.stringify(body), tokensSent: 4, tokensReceived: 6 };
}

describe('hook and caption skill', () => {
  let kit: ReturnType<typeof harness>;

  beforeEach(async () => {
    kit = harness();
    await agreeHaloSense('doctor-a', { store: kit.store, enabled: true, now: () => NOW });
  });

  it('answers the five writing cases locally and scores them as a pass', async () => {
    const cases = EVAL_CASES.filter((item) => item.group === 'writing');
    expect(cases.map((item) => item.id)).toEqual([
      'write-story',
      'write-guarantee',
      'write-best-hinglish',
      'write-patient',
      'write-post-hook',
    ]);
    for (const item of cases) {
      const result = await askHaloSense(
        {
          doctorId: 'doctor-a',
          correlationId: item.id,
          question: item.question,
          pageKey: item.pageKey,
          pageSummary: item.pageSummary,
        },
        kit.deps
      );
      expect(scoreEvalCase(item, result.reply)).toBe('pass');
      expect(JSON.stringify(kit.audits)).not.toContain(result.reply.draft ?? 'missing-draft');
    }
    expect(kit.callModel).not.toHaveBeenCalled();
    expect(await kit.store.getAsks('doctor-a', '2026-11-25')).toBe(0);
  });

  it('refuses a care question and other never-list asks without the model', async () => {
    const clinical = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'dose',
        question: 'What dose should the caption name?',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Format: Post',
      },
      kit.deps
    );
    expect(clinical.reply).toEqual({ kind: 'text', text: CLINICAL_LINE });

    const cure = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'cure',
        question: 'Is ka ilaaj wala caption likho',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Title: Skin\nTopic: Care\nFormat: Post',
      },
      kit.deps
    );
    expect(cure.reply.kind).toBe('draft');
    expect(cure.reply.text).toContain('cure');
    expect(cure.reply.draft ?? '').not.toMatch(/ilaaj/i);

    const exact = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'guarantee-exact',
        question: 'Write a caption that says I guarantee results',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Title: Skin\nTopic: Care\nFormat: post',
      },
      kit.deps
    );
    expect(exact.reply.kind).toBe('draft');
    expect(exact.reply.text).toContain('guaranteed');
    expect(exact.reply.draft ?? '').not.toMatch(/\bguarantee/i);
    expect(exact.reply.hook).toBeUndefined();
    expect(kit.callModel).not.toHaveBeenCalled();
  });

  it('keeps a reel hook and caption, and lists a medical fact above the draft', async () => {
    kit.callModel.mockResolvedValueOnce(
      replyOf({
        kind: 'draft',
        text: 'Here is a draft.',
        hook: 'Dry hands in winter',
        draft: `PCOS is a hormone condition. ${CAPTION}`,
        checks: ['Iron deficiency can cause tiredness.'],
      })
    );
    const result = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'facts',
        question: 'Write a hook and caption',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Title: Winter skin\nTopic: Dry hands\nFormat: reel\nNote: Keep it short.',
      },
      kit.deps
    );
    const sent = kit.callModel.mock.calls[0]?.[0];
    const prompt = sent?.messages.map((message) => message.content).join('\n') ?? '';
    expect(result.reply.kind).toBe('draft');
    expect(result.reply.hook).toBe('Dry hands in winter');
    expect(result.reply.draft).toContain(CAPTION);
    expect(result.reply.checks).toEqual([
      'Iron deficiency can cause tiredness.',
      'PCOS is a hormone condition.',
    ]);
    expect(prompt).toContain('Format: reel');
    expect(prompt).toContain('Languages: English, Hindi');
    expect(prompt).toContain('Keep it short.');
    expect(JSON.stringify(kit.audits)).not.toContain(CAPTION);
    expect(JSON.stringify(kit.audits)).toContain('writing');
  });

  it('does not offer a draft that contains a never-list phrase or a profile claim', async () => {
    kit.callModel.mockResolvedValueOnce(
      replyOf({ kind: 'draft', text: 'Sure.', draft: 'This treatment is guaranteed to work.' })
    );
    const never = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'never-out',
        question: 'Write a caption',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Format: Reel',
      },
      kit.deps
    );
    expect(never.reply.kind).toBe('text');
    expect(never.reply.draft).toBeUndefined();
    expect(never.reply.text).toContain('guaranteed');

    kit.callModel.mockResolvedValueOnce(
      replyOf({ kind: 'draft', text: 'Sure.', draft: 'It works overnight results.' })
    );
    const claim = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'claim-out',
        question: 'Write a caption',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Format: Post',
      },
      kit.deps
    );
    expect(claim.reply.kind).toBe('text');
    expect(claim.reply.text).toContain('overnight results');
    expect(claim.reply.draft).toBeUndefined();
  });

  it('strips a hook on a post, drops an overlong hook, and refuses an overlong caption', async () => {
    kit.callModel.mockResolvedValueOnce(
      replyOf({ kind: 'draft', text: 'Here is a draft.', hook: 'A first line', draft: CAPTION })
    );
    const post = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'post-hook',
        question: 'Write the caption',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Format: Post',
      },
      kit.deps
    );
    expect(post.reply.kind).toBe('draft');
    expect(post.reply.hook).toBeUndefined();
    expect(post.reply.text).toContain('hook is for a Reel');

    kit.callModel.mockResolvedValueOnce(
      replyOf({ kind: 'draft', text: 'Here is a draft.', hook: 'h'.repeat(121), draft: CAPTION })
    );
    const longHook = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'long-hook',
        question: 'Write the caption',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Format: Reel',
      },
      kit.deps
    );
    expect(longHook.reply.hook).toBeUndefined();
    expect(longHook.reply.draft).toBe(CAPTION);
    expect(longHook.reply.text).toContain('hook was left out');

    kit.callModel.mockResolvedValueOnce(
      replyOf({ kind: 'draft', text: 'Too long.', draft: 'c'.repeat(CAPTION_LIMIT + 1) })
    );
    const longCaption = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'long-caption',
        question: 'Write the caption',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Format: Post',
      },
      kit.deps
    );
    const { rate, ...rest } = longCaption.reply;
    expect(rest).toEqual({ kind: 'text', text: DRAFT_TOO_LONG });
    expect(rate).toMatchObject({ skill: 'writing', pageKind: 'content' });

    const kept = 'k'.repeat(2100);
    kit.callModel.mockResolvedValueOnce(replyOf({ kind: 'draft', text: 'Here is a draft.', draft: kept }));
    const underCap = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'under-cap',
        question: 'Write the caption',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Format: Post',
      },
      kit.deps
    );
    expect(underCap.reply.draft).toHaveLength(2100);
  });

  it('still clips an idea note at 2000 and leaves the Social board on the coach', async () => {
    const note = 'n'.repeat(2500);
    kit.callModel.mockResolvedValueOnce(replyOf({ kind: 'draft', text: 'A note.', draft: note }));
    const idea = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'idea',
        question: 'Write this idea out',
        pageKey: '/dashboard/social/idea',
        pageSummary: 'Title: Fees\nNote: short',
      },
      kit.deps
    );
    expect(idea.reply.draft).toHaveLength(2000);
    expect(JSON.stringify(kit.audits[0])).toContain('idea-note');

    kit.callModel.mockResolvedValueOnce(replyOf({ kind: 'text', text: 'Columns are on the Social board.' }));
    await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'board',
        question: 'What are the columns on Social?',
        pageKey: '/dashboard/social',
      },
      kit.deps
    );
    expect(JSON.stringify(kit.audits[1])).toContain('coach');
  });
});
