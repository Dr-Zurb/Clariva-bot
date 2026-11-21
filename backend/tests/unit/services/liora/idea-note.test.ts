import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { agreeHaloSense } from '../../../../src/services/liora/ask';
import { askHaloSense } from '../../../../src/services/liora/ask';
import { CLINICAL_LINE } from '../../../../src/services/liora/skills/app-help';
import { lioraProviders, lioraSkills } from '../../../../src/services/liora/registry';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';

const NOW = new Date('2026-11-20T12:00:00.000Z');
const ZONE = 'Asia/Kolkata';
const NOTE = 'note-body-xyz for parents';

function harness() {
  const store = createMemoryLioraStore();
  const callModel = jest.fn(async (_prompt: string) => ({
    text: JSON.stringify({
      kind: 'draft',
      text: 'A draft of the note.',
      draft: 'Who it is for, the point, and what to say.',
    }),
    tokensSent: 4,
    tokensReceived: 6,
  }));
  const audits: Record<string, unknown>[] = [];
  const deps = {
    store,
    now: () => NOW,
    zone: async () => ZONE,
    skills: lioraSkills,
    providers: {
      ...lioraProviders(),
      profile: () => 'City: Pune',
    },
    callModel: async (prompt: string) => callModel(prompt),
    audit: async (metadata: Record<string, unknown>) => {
      audits.push(metadata);
    },
    enabled: true,
    dailyLimit: 50,
    earlierLimit: 6,
    modelName: 'gpt-4o-mini',
  };
  return { store, callModel, audits, deps };
}

describe('idea note skill', () => {
  let kit: ReturnType<typeof harness>;

  beforeEach(async () => {
    kit = harness();
    await agreeHaloSense('doctor-a', { store: kit.store, enabled: true, now: () => NOW });
  });

  it('drafts on the idea page and leaves the Social board on app help', async () => {
    const drafted = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'n1',
        question: 'Write this idea out',
        pageKey: '/dashboard/social/idea',
        pageSummary: `Title: Fees\nNote: ${NOTE}`,
      },
      kit.deps
    );
    expect(drafted.reply.kind).toBe('draft');
    const draftAudit = JSON.stringify(kit.audits[0]);
    expect(draftAudit).toContain('idea-note');
    expect(draftAudit).toContain('profile');
    expect(draftAudit).not.toContain(NOTE);
    expect(kit.callModel.mock.calls[0]?.[0] ?? '').toContain(NOTE);

    kit.callModel.mockResolvedValueOnce({
      text: JSON.stringify({ kind: 'text', text: 'Columns are on the Social board.' }),
      tokensSent: 3,
      tokensReceived: 3,
    });
    await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'n2',
        question: 'What are the columns on Social?',
        pageKey: '/dashboard/social',
      },
      kit.deps
    );
    const boardAudit = JSON.stringify(kit.audits[1]);
    expect(boardAudit).toContain('app-help');
    expect(boardAudit).not.toContain('profile');
    expect(boardAudit).not.toContain(NOTE);
  });

  it('answers a care question locally and does not count it', async () => {
    const result = await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'n3',
        question: 'what medicine should this idea name',
        pageKey: '/dashboard/social/idea',
        pageSummary: 'Title: Fees',
      },
      kit.deps
    );
    expect(result.reply).toEqual({ kind: 'text', text: CLINICAL_LINE });
    expect(kit.callModel).not.toHaveBeenCalled();
    expect(await kit.store.getAsks('doctor-a', '2026-11-20')).toBe(0);
  });

  it('omits the profile class when that read returns nothing', async () => {
    await askHaloSense(
      {
        doctorId: 'doctor-a',
        correlationId: 'n4',
        question: 'Write this idea out',
        pageKey: '/dashboard/social/idea',
        pageSummary: 'Title: Fees',
      },
      {
        ...kit.deps,
        providers: { ...kit.deps.providers, profile: () => null },
      }
    );
    expect(JSON.stringify(kit.audits[0])).not.toContain('profile');
  });
});
